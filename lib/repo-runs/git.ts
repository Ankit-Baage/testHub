import { spawn } from "node:child_process";

export type RepoProvider = "github" | "gitlab" | "bitbucket" | "git";

export type ParsedRepoUrl = {
  provider: RepoProvider;
  repoUrl: string; // normalized clone URL
  displayUrl: string; // safe for UI/logs
  host: string;
  owner: string;
  repo: string;
};

export type RepoBranch = {
  name: string;
  isDefault: boolean;
  protected: boolean;
};

const PROTECTED_BRANCHES = new Set(["main", "master"]);

export function isProtectedBranch(name: string): boolean {
  return PROTECTED_BRANCHES.has(name.trim().toLowerCase());
}

function cleanHost(host: string): string {
  return host.trim().toLowerCase().replace(/^\[|\]$/g, "");
}

function cleanPathPart(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, "");
}

function safeRepoName(name: string): string {
  return name.replace(/\.git$/i, "");
}

function getAllowedHosts(): string[] {
  const raw = process.env.TESTHUB_ALLOWED_REPO_HOSTS?.trim();
  const defaults = ["github.com", "www.github.com", "gitlab.com", "bitbucket.org"];
  if (!raw) return defaults;
  const items = raw.split(/[,\n]/).map((s) => cleanHost(s)).filter(Boolean);
  return items.length > 0 ? items : defaults;
}

function getAllowedPrefixes(): string[] {
  const raw = process.env.TESTHUB_ALLOWED_REPO_URL_PREFIXES?.trim();
  if (!raw) return [];
  return raw
    .split(/[\n,]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function isAllowedByPolicy(normalized: string, host: string): boolean {
  const prefixes = getAllowedPrefixes();
  const lower = normalized.toLowerCase();
  if (prefixes.length > 0) {
    return prefixes.some((p) => lower.startsWith(p));
  }
  const allowedHosts = new Set(getAllowedHosts());
  return allowedHosts.has(cleanHost(host));
}

function detectProvider(host: string): RepoProvider {
  const h = cleanHost(host);
  if (h.includes("github")) return "github";
  if (h.includes("gitlab")) return "gitlab";
  if (h.includes("bitbucket")) return "bitbucket";
  return "git";
}

function assertSafeOwnerRepo(owner: string, repo: string): void {
  const part = /^[A-Za-z0-9._-]+$/;
  if (!owner || !repo || !part.test(owner) || !part.test(repo)) {
    throw new Error("Repository URL must point to a valid owner/repository.");
  }
}

export function parseAndValidateRepoUrl(input: string): ParsedRepoUrl {
  const raw = String(input ?? "").trim();
  if (!raw) throw new Error("Repository URL is required.");
  if (raw.length > 500) throw new Error("Repository URL is too long.");
  if (/[\r\n\0]/.test(raw)) throw new Error("Repository URL is invalid.");

  // SSH: git@github.com:owner/repo.git
  const ssh = raw.match(/^git@([^:\/\s]+):([^\s]+)$/i);
  if (ssh) {
    const host = cleanHost(ssh[1]);
    const path = cleanPathPart(ssh[2]);
    const parts = path.split("/").filter(Boolean);
    if (parts.length !== 2) {
      throw new Error("SSH repository URL must use format git@host:owner/repo.git.");
    }
    const owner = parts[0];
    const repo = safeRepoName(parts[1]);
    assertSafeOwnerRepo(owner, repo);
    const normalized = `git@${host}:${owner}/${repo}.git`;
    if (!isAllowedByPolicy(normalized, host)) {
      throw new Error("This repository host/URL is not allowed by server policy.");
    }
    return {
      provider: detectProvider(host),
      repoUrl: normalized,
      displayUrl: normalized,
      host,
      owner,
      repo,
    };
  }

  // HTTPS
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Repository URL must be a valid HTTPS or SSH git URL.");
  }
  if (url.protocol !== "https:") {
    throw new Error("Only HTTPS or SSH repository URLs are allowed.");
  }
  if (url.username || url.password) {
    throw new Error("Do not include credentials in the repository URL. Credentials are configured on the server.");
  }
  const host = cleanHost(url.hostname);
  const parts = cleanPathPart(url.pathname).split("/").filter(Boolean);
  if (parts.length !== 2) {
    throw new Error("HTTPS repository URL must use format https://host/owner/repo.git.");
  }
  const owner = parts[0];
  const repo = safeRepoName(parts[1]);
  assertSafeOwnerRepo(owner, repo);
  const normalized = `https://${host}/${owner}/${repo}.git`;
  if (!isAllowedByPolicy(normalized, host)) {
    throw new Error("This repository host/URL is not allowed by server policy.");
  }
  return {
    provider: detectProvider(host),
    repoUrl: normalized,
    displayUrl: normalized,
    host,
    owner,
    repo,
  };
}

function gitAuthArgs(repoUrl: string): string[] {
  if (!repoUrl.startsWith("https://")) return [];
  const token = process.env.TESTHUB_GIT_HTTP_TOKEN?.trim();
  if (!token) return [];
  const username = process.env.TESTHUB_GIT_HTTP_USERNAME?.trim() || "x-access-token";
  const basic = Buffer.from(`${username}:${token}`, "utf8").toString("base64");
  return ["-c", `http.extraHeader=AUTHORIZATION: basic ${basic}`];
}

export function buildGitCloneEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    GIT_TERMINAL_PROMPT: "0",
    GCM_INTERACTIVE: "Never",
  };
}

export function gitCommandArgs(repoUrl: string, args: string[]): string[] {
  return [...gitAuthArgs(repoUrl), ...args];
}

function runGit(args: string[], timeoutMs: number): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve) => {
    const child = spawn("git", args, {
      windowsHide: true,
      env: buildGitCloneEnv(),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const max = 256_000;
    child.stdout.on("data", (d) => { stdout = (stdout + String(d)).slice(-max); });
    child.stderr.on("data", (d) => { stderr = (stderr + String(d)).slice(-max); });
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch { /* ignore */ }
      resolve({ stdout, stderr: stderr + "\nGit command timed out.", code: 124 });
    }, timeoutMs);
    child.on("error", (err) => {
      clearTimeout(timer);
      resolve({ stdout, stderr: err.message, code: 127 });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, code: code ?? 1 });
    });
  });
}

function sanitizeGitError(message: string): string {
  const token = process.env.TESTHUB_GIT_HTTP_TOKEN?.trim();
  let out = String(message ?? "").replace(/\r\n/g, "\n").trim();
  if (token) out = out.split(token).join("[REDACTED]");
  out = out.replace(/AUTHORIZATION:\s*basic\s+[A-Za-z0-9+/=]+/gi, "AUTHORIZATION: basic [REDACTED]");
  out = out.replace(/https:\/\/[^@\s]+@/gi, "https://[REDACTED]@");
  return out.slice(0, 2000);
}

export async function listRemoteBranches(repo: ParsedRepoUrl): Promise<{
  defaultBranch: string;
  branches: RepoBranch[];
}> {
  const symref = await runGit(gitCommandArgs(repo.repoUrl, ["ls-remote", "--symref", repo.repoUrl, "HEAD"]), 30_000);
  let defaultBranch = "";
  if (symref.code === 0) {
    const m = symref.stdout.match(/^ref:\s+refs\/heads\/([^\s]+)\s+HEAD/m);
    if (m) defaultBranch = m[1].trim();
  }

  const heads = await runGit(gitCommandArgs(repo.repoUrl, ["ls-remote", "--heads", repo.repoUrl]), 30_000);
  if (heads.code !== 0) {
    const detail = sanitizeGitError(heads.stderr || heads.stdout || "Unknown git error.");
    throw new Error(`Could not list branches for this repository. ${detail}`);
  }

  const names = new Set<string>();
  for (const line of heads.stdout.split(/\r?\n/)) {
    const m = line.match(/^[a-f0-9]+\s+refs\/heads\/(.+)$/i);
    if (m?.[1]) names.add(m[1].trim());
  }
  if (defaultBranch && !names.has(defaultBranch)) names.add(defaultBranch);
  if (!defaultBranch) {
    if (names.has("main")) defaultBranch = "main";
    else if (names.has("master")) defaultBranch = "master";
    else defaultBranch = [...names].sort()[0] ?? "";
  }

  const branches = [...names]
    .sort((a, b) => {
      if (a === defaultBranch) return -1;
      if (b === defaultBranch) return 1;
      return a.localeCompare(b);
    })
    .map((name) => ({ name, isDefault: name === defaultBranch, protected: isProtectedBranch(name) }));

  if (branches.length === 0) {
    throw new Error("No branches were found for this repository.");
  }
  return { defaultBranch, branches };
}

export function assertBranchAllowedForRole(branch: string, role: string): string {
  const name = String(branch ?? "").trim();
  if (!name) throw new Error("Branch is required.");
  if (!/^[A-Za-z0-9._\/-]+$/.test(name) || name.startsWith("-") || name.includes("..") || name.endsWith(".lock")) {
    throw new Error("Branch name is invalid.");
  }
  if (role !== "admin" && isProtectedBranch(name)) {
    throw new Error("Testers cannot run protected branches (main/master). Select another branch.");
  }
  return name;
}

export function isRepoUrlAllowedForDisplay(url: string): boolean {
  try {
    parseAndValidateRepoUrl(url);
    return true;
  } catch {
    return false;
  }
}
