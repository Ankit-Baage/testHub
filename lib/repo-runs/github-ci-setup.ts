import "server-only";

import sodium from "libsodium-wrappers";
import type { ParsedRepoUrl } from "./git";
import { ensureGithubQaTestsBranch } from "./github-qa-branch";
import { TESTHUB_CI_SCRIPT_PATH, TESTHUB_CI_WORKFLOW_PATH, testHubCiScript, testHubCiWorkflow } from "./github-ci-template";

type GithubResponse<T> = { response: Response; data: T | null };
type GithubError = { message?: string };
type RepoData = { default_branch?: string };
type FileData = { sha?: string; content?: string; encoding?: string };
type PublicKeyData = { key?: string; key_id?: string };

function githubToken(): string {
  const token = process.env.TESTHUB_GITHUB_WRITE_TOKEN?.trim();
  if (!token) {
    throw new Error("Configure TESTHUB_GITHUB_WRITE_TOKEN once on the TestHub server with repository Contents, Workflows, Actions secrets, and Actions variables write access.");
  }
  return token;
}

function publicTestHubUrl(): string {
  const raw = (process.env.TESTHUB_PUBLIC_URL || process.env.AUTH_URL || process.env.NEXTAUTH_URL || "").trim();
  if (!raw) throw new Error("Configure TESTHUB_PUBLIC_URL (or AUTH_URL) on the TestHub server before setting up GitHub Actions.");
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("TESTHUB_PUBLIC_URL must be a valid HTTPS URL."); }
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("TESTHUB_PUBLIC_URL must use HTTPS outside localhost.");
  }
  return url.origin;
}

async function githubRequest<T>(
  token: string,
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH"; body?: unknown } = {},
): Promise<GithubResponse<T>> {
  const response = await fetch(`https://api.github.com${path}`, {
    method: options.method ?? "GET",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const data = await response.json().catch(() => null) as T | null;
  return { response, data };
}

function repoPath(repo: ParsedRepoUrl): string {
  return `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`;
}

function apiMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "message" in data && typeof data.message === "string") return data.message;
  return fallback;
}

async function writeRepositoryVariable(token: string, repo: ParsedRepoUrl, name: string, value: string): Promise<void> {
  const base = `${repoPath(repo)}/actions/variables`;
  const created = await githubRequest<GithubError>(token, base, { method: "POST", body: { name, value } });
  if (created.response.status === 201) return;
  if (created.response.status === 409) {
    const updated = await githubRequest<GithubError>(token, `${base}/${encodeURIComponent(name)}`, { method: "PATCH", body: { name, value } });
    if (updated.response.ok) return;
    throw new Error(`Could not update GitHub Actions variable ${name} (${updated.response.status}): ${apiMessage(updated.data, "Check the token's Actions variables permission.")}`);
  }
  throw new Error(`Could not create GitHub Actions variable ${name} (${created.response.status}): ${apiMessage(created.data, "Check the token's Actions variables permission.")}`);
}

async function writeRepositorySecret(token: string, repo: ParsedRepoUrl, name: string, value: string): Promise<void> {
  const keyResult = await githubRequest<PublicKeyData & GithubError>(token, `${repoPath(repo)}/actions/secrets/public-key`);
  const key = keyResult.data?.key;
  const keyId = keyResult.data?.key_id;
  if (!keyResult.response.ok || !key || !keyId) {
    throw new Error(`Could not get the GitHub Actions secret public key (${keyResult.response.status}): ${apiMessage(keyResult.data, "Check the token's Actions secrets permission.")}`);
  }

  await sodium.ready;
  const encryptedValue = sodium.crypto_box_seal(Buffer.from(value, "utf8"), Buffer.from(key, "base64"));
  const encrypted = Buffer.from(encryptedValue).toString("base64");
  const saved = await githubRequest<GithubError>(token, `${repoPath(repo)}/actions/secrets/${encodeURIComponent(name)}`, {
    method: "PUT",
    body: { encrypted_value: encrypted, key_id: keyId },
  });
  if (!saved.response.ok) {
    throw new Error(`Could not save GitHub Actions secret ${name} (${saved.response.status}): ${apiMessage(saved.data, "Check the token's Actions secrets permission.")}`);
  }
}

async function writeManagedFile(token: string, repo: ParsedRepoUrl, branch: string, filePath: string, contents: string, marker: string): Promise<void> {
  const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
  const path = `${repoPath(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`;
  const existing = await githubRequest<FileData & GithubError>(token, path);
  let sha: string | undefined;
  if (existing.response.ok) {
    if (!existing.data?.sha) throw new Error(`GitHub returned no file SHA for ${filePath} on ${branch}.`);
    const current = existing.data.content && existing.data.encoding === "base64"
      ? Buffer.from(existing.data.content.replace(/\s/g, ""), "base64").toString("utf8")
      : "";
    if (!current.includes(marker)) {
      throw new Error(`${filePath} already exists on ${branch} and is not managed by TestHub; it was left untouched.`);
    }
    if (current === contents) return;
    sha = existing.data.sha;
  } else if (existing.response.status !== 404) {
    throw new Error(`Could not inspect ${filePath} on ${branch} (${existing.response.status}): ${apiMessage(existing.data, "GitHub file lookup failed.")}`);
  }

  const saved = await githubRequest<GithubError>(token, `${repoPath(repo)}/contents/${encodedPath}`, {
    method: "PUT",
    body: {
      message: sha ? `Update TestHub CI setup on ${branch}` : `Add TestHub CI setup on ${branch}`,
      content: Buffer.from(contents, "utf8").toString("base64"),
      branch,
      ...(sha ? { sha } : {}),
    },
  });
  if (!saved.response.ok) {
    throw new Error(`Could not install ${filePath} on ${branch} (${saved.response.status}): ${apiMessage(saved.data, "Check the token's Contents and Workflows permissions, and branch rules.")}`);
  }
}

export async function provisionGithubRepoForTestHub(repo: ParsedRepoUrl, projectId: number): Promise<{ defaultBranch: string }> {
  if (repo.provider !== "github" || repo.host !== "github.com") {
    throw new Error("Automatic TestHub setup currently supports GitHub.com repositories.");
  }
  const token = githubToken();
  const secret = process.env.TESTHUB_WEBHOOK_SECRET?.trim();
  if (!secret) throw new Error("Configure TESTHUB_WEBHOOK_SECRET on the TestHub server before setting up GitHub Actions.");
  const publicUrl = publicTestHubUrl();
  const basePath = repoPath(repo);

  const repository = await githubRequest<RepoData & GithubError>(token, basePath);
  const defaultBranch = repository.data?.default_branch;
  if (!repository.response.ok || !defaultBranch) {
    throw new Error(`Could not access the GitHub repository (${repository.response.status}): ${apiMessage(repository.data, "Check repository access for TESTHUB_GITHUB_WRITE_TOKEN.")}`);
  }

  const qaBranch = await ensureGithubQaTestsBranch(repo);
  await writeRepositoryVariable(token, repo, "TESTHUB_URL", publicUrl);
  await writeRepositoryVariable(token, repo, "TESTHUB_PROJECT_ID", String(projectId));
  await writeRepositorySecret(token, repo, "TESTHUB_WEBHOOK_SECRET", secret);

  const files = [
    { path: TESTHUB_CI_WORKFLOW_PATH, content: testHubCiWorkflow, marker: "Managed by TestHub" },
    { path: TESTHUB_CI_SCRIPT_PATH, content: testHubCiScript, marker: "Managed by TestHub" },
  ];
  const branches = [...new Set([defaultBranch, qaBranch.branch])];
  for (const branch of branches) {
    for (const file of files) await writeManagedFile(token, repo, branch, file.path, file.content, file.marker);
  }
  return { defaultBranch };
}
