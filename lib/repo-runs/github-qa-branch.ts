import "server-only";

import type { ParsedRepoUrl } from "./git";

export const QA_TEST_BRANCH = "qa/tests";
export const QA_TEST_ASSIGNMENT_BRANCH_PREFIX = "qa/assignment-";
export const QA_WORK_MODULE_BRANCH_PREFIX = "qa/work-module-";
export const QA_WORK_PROJECT_BRANCH_PREFIX = "qa/work-project-";

export function testingAssignmentBranchName(assignmentId: number): string {
  return `${QA_TEST_ASSIGNMENT_BRANCH_PREFIX}${assignmentId}`;
}

export function workAssignmentBranchName(assignmentId: number, kind: "PROJECT" | "MODULE"): string {
  return `${kind === "PROJECT" ? QA_WORK_PROJECT_BRANCH_PREFIX : QA_WORK_MODULE_BRANCH_PREFIX}${assignmentId}`;
}

type GitHubBranchInfo = { branch: typeof QA_TEST_BRANCH; defaultBranch: string; created: boolean };
type GitHubRef = { ref?: string };

async function githubRequest<T>(path: string, options: { method?: "GET" | "POST"; body?: unknown; token?: string } = {}): Promise<{ response: Response; data: T | null }> {
  const response = await fetch(`https://api.github.com${path}`, {
    method: options.method ?? "GET",
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const data = await response.json().catch(() => null) as T | null;
  return { response, data };
}

function apiMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object" && "message" in data && typeof data.message === "string") return data.message;
  return fallback;
}

export async function ensureGithubQaTestsBranch(repo: ParsedRepoUrl): Promise<GitHubBranchInfo> {
  if (repo.provider !== "github") throw new Error("Automatic QA branch creation is currently available for GitHub repositories.");

  const writeToken = process.env.TESTHUB_GITHUB_WRITE_TOKEN?.trim();
  const readToken = writeToken || process.env.TESTHUB_GIT_HTTP_TOKEN?.trim();
  const basePath = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`;
  const repository = await githubRequest<{ default_branch?: string }>(basePath, { token: readToken });
  if (!repository.response.ok || !repository.data?.default_branch) {
    if (repository.response.status === 404 && !readToken) throw new Error("GitHub could not read this repository. Configure a GitHub token with repository read access.");
    throw new Error(`Could not read GitHub repository settings (${repository.response.status}): ${apiMessage(repository.data, "Repository metadata request failed.")}`);
  }
  const defaultBranch = repository.data.default_branch;

  const matchingRefs = await githubRequest<GitHubRef[]>(`${basePath}/git/matching-refs/heads/${QA_TEST_BRANCH}`, { token: readToken });
  if (!matchingRefs.response.ok || !Array.isArray(matchingRefs.data)) {
    throw new Error(`Could not check the QA branch (${matchingRefs.response.status}): ${apiMessage(matchingRefs.data, "Branch lookup failed.")}`);
  }
  const exactRef = matchingRefs.data.find((entry) => entry.ref === `refs/heads/${QA_TEST_BRANCH}`);
  if (exactRef) return { branch: QA_TEST_BRANCH, defaultBranch, created: false };

  if (!writeToken) {
    throw new Error("Branch qa/tests is missing. Configure TESTHUB_GITHUB_WRITE_TOKEN with Contents: read and write access, or create qa/tests manually from the repository’s default branch.");
  }

  const defaultRef = await githubRequest<{ object?: { sha?: string } }>(`${basePath}/git/ref/heads/${encodeURIComponent(defaultBranch)}`, { token: readToken });
  if (!defaultRef.response.ok || !defaultRef.data?.object?.sha) {
    throw new Error(`Could not read default branch ${defaultBranch} (${defaultRef.response.status}).`);
  }

  const created = await githubRequest<{ ref?: string }>(`${basePath}/git/refs`, {
    method: "POST",
    token: writeToken,
    body: { ref: `refs/heads/${QA_TEST_BRANCH}`, sha: defaultRef.data.object.sha },
  });
  if (created.response.ok && created.data?.ref === `refs/heads/${QA_TEST_BRANCH}`) {
    return { branch: QA_TEST_BRANCH, defaultBranch, created: true };
  }

  // Another request may have created the shared branch after our lookup.
  const racedRefs = await githubRequest<GitHubRef[]>(`${basePath}/git/matching-refs/heads/${QA_TEST_BRANCH}`, { token: readToken });
  if (racedRefs.response.ok && Array.isArray(racedRefs.data) && racedRefs.data.some((entry) => entry.ref === `refs/heads/${QA_TEST_BRANCH}`)) {
    return { branch: QA_TEST_BRANCH, defaultBranch, created: false };
  }
  throw new Error(`GitHub could not create qa/tests (${created.response.status}): ${apiMessage(created.data, "Check the token’s repository write permission.")}`);
}

export async function ensureGithubTestingAssignmentBranch(repo: ParsedRepoUrl, assignmentId: number): Promise<string> {
  if (repo.provider !== "github") throw new Error("Automatic assignment branch creation is currently available for GitHub repositories.");
  const qaBranch = await ensureGithubQaTestsBranch(repo);
  const writeToken = process.env.TESTHUB_GITHUB_WRITE_TOKEN?.trim();
  if (!writeToken) throw new Error("Configure TESTHUB_GITHUB_WRITE_TOKEN with repository Contents write permission to create assignment branches.");

  const branch = testingAssignmentBranchName(assignmentId);
  const basePath = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`;
  const refsPath = `${basePath}/git/matching-refs/heads/${branch}`;
  const current = await githubRequest<GitHubRef[]>(refsPath, { token: writeToken });
  if (!current.response.ok || !Array.isArray(current.data)) {
    throw new Error(`Could not check assignment branch ${branch} (${current.response.status}): ${apiMessage(current.data, "Branch lookup failed.")}`);
  }
  if (current.data.some((entry) => entry.ref === `refs/heads/${branch}`)) return branch;

  const baseRef = await githubRequest<{ object?: { sha?: string } }>(
    `${basePath}/git/ref/heads/${encodeURIComponent(QA_TEST_BRANCH)}`,
    { token: writeToken },
  );
  if (!baseRef.response.ok || !baseRef.data?.object?.sha) {
    throw new Error(`Could not read ${QA_TEST_BRANCH} to create ${branch} (${baseRef.response.status}).`);
  }
  const created = await githubRequest<{ ref?: string }>(`${basePath}/git/refs`, {
    method: "POST",
    token: writeToken,
    body: { ref: `refs/heads/${branch}`, sha: baseRef.data.object.sha },
  });
  if (created.response.ok && created.data?.ref === `refs/heads/${branch}`) return branch;

  const raced = await githubRequest<GitHubRef[]>(refsPath, { token: writeToken });
  if (raced.response.ok && Array.isArray(raced.data) && raced.data.some((entry) => entry.ref === `refs/heads/${branch}`)) return branch;
  throw new Error(`GitHub could not create ${branch} (${created.response.status}): ${apiMessage(created.data, `Check the token's permission to write repository contents. Base branch: ${qaBranch.defaultBranch}.`)}`);
}

export async function ensureGithubWorkAssignmentBranch(repo: ParsedRepoUrl, assignmentId: number, kind: "PROJECT" | "MODULE"): Promise<string> {
  if (repo.provider !== "github" || repo.host !== "github.com") throw new Error("GitHub Actions assignment setup currently supports GitHub.com repositories.");
  await ensureGithubQaTestsBranch(repo);
  const writeToken = process.env.TESTHUB_GITHUB_WRITE_TOKEN?.trim();
  if (!writeToken) throw new Error("Configure TESTHUB_GITHUB_WRITE_TOKEN with repository Contents write permission to create an assignment branch.");
  const branch = workAssignmentBranchName(assignmentId, kind);
  const basePath = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`;
  const refsPath = `${basePath}/git/matching-refs/heads/${branch}`;
  const current = await githubRequest<GitHubRef[]>(refsPath, { token: writeToken });
  if (!current.response.ok || !Array.isArray(current.data)) {
    throw new Error(`Could not check assignment branch ${branch} (${current.response.status}): ${apiMessage(current.data, "Branch lookup failed.")}`);
  }
  if (current.data.some((entry) => entry.ref === `refs/heads/${branch}`)) return branch;
  const baseRef = await githubRequest<{ object?: { sha?: string } }>(`${basePath}/git/ref/heads/${encodeURIComponent(QA_TEST_BRANCH)}`, { token: writeToken });
  if (!baseRef.response.ok || !baseRef.data?.object?.sha) throw new Error(`Could not read ${QA_TEST_BRANCH} to create ${branch} (${baseRef.response.status}).`);
  const created = await githubRequest<{ ref?: string }>(`${basePath}/git/refs`, {
    method: "POST", token: writeToken,
    body: { ref: `refs/heads/${branch}`, sha: baseRef.data.object.sha },
  });
  if (created.response.ok && created.data?.ref === `refs/heads/${branch}`) return branch;
  const raced = await githubRequest<GitHubRef[]>(refsPath, { token: writeToken });
  if (raced.response.ok && Array.isArray(raced.data) && raced.data.some((entry) => entry.ref === `refs/heads/${branch}`)) return branch;
  throw new Error(`GitHub could not create ${branch} (${created.response.status}): ${apiMessage(created.data, "Check the token's repository Contents permission.")}`);
}
