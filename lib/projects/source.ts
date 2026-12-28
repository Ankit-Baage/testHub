// Project source validation and normalization.
// Git URLs are checked against the server's trusted-prefix policy; local folders
// are checked against TESTHUB_LOCAL_PROJECT_ROOTS. No UI-supplied paths are trusted.

import { parseAndValidateRepoUrl } from "../repo-runs/git";
import { resolveAllowedLocalPath } from "../repo-runs/local";

export type ProjectSourceType = "GIT" | "LOCAL";

export type ProjectSource = {
  sourceType: ProjectSourceType | null;
  sourceLocation: string | null;
};

export function parseProjectSource(
  rawType: string | null | undefined,
  rawLocation: string | null | undefined,
): ProjectSource {
  let type = String(rawType ?? "").trim().toUpperCase();
  const location = String(rawLocation ?? "").trim();
  if (!type && !location) return { sourceType: null, sourceLocation: null };
  if (!type && location) {
    type = /^https?:\/\/|^git@/i.test(location) ? "GIT" : "LOCAL";
  }
  if (type !== "GIT" && type !== "LOCAL") {
    throw new Error("Source type must be GitHub/Git URL or Local folder.");
  }
  if (!location) {
    throw new Error("Source location is required when a source type is selected.");
  }
  if (type === "GIT") {
    return { sourceType: "GIT", sourceLocation: parseAndValidateRepoUrl(location).repoUrl };
  }
  return { sourceType: "LOCAL", sourceLocation: resolveAllowedLocalPath(location).path };
}

/** Stable matching key between project sources and repo/local test runs. */
export function normalizeProjectSourceKey(
  sourceType: string | null | undefined,
  sourceLocation: string | null | undefined,
): string | null {
  const type = String(sourceType ?? "").trim().toUpperCase();
  const raw = String(sourceLocation ?? "").trim();
  if ((type !== "GIT" && type !== "LOCAL") || !raw) return null;
  const normalized = raw
    .replace(/\\/g, "/")
    .replace(/[/]+$/, "")
    .toLowerCase();
  if (type === "GIT") {
    // git@github.com:owner/repo.git -> https://github.com/owner/repo.git
    const ssh = normalized.match(/^git@([^:/]+):(.+)$/);
    const canonical = ssh ? `https://${ssh[1]}/${ssh[2]}` : normalized;
    return `GIT:${canonical.replace(/\.git$/, "")}`;
  }
  return `LOCAL:${normalized}`;
}

/** Browsable HTTPS URL for a Git project, or null for local folders. */
export function projectSourceHref(
  sourceType: string | null | undefined,
  sourceLocation: string | null | undefined,
): string | null {
  if (String(sourceType ?? "").trim().toUpperCase() !== "GIT") return null;
  try {
    const parsed = parseAndValidateRepoUrl(String(sourceLocation ?? ""));
    if (parsed.provider === "github") {
      return `https://github.com/${parsed.owner}/${parsed.repo}`;
    }
    return `https://${parsed.host}/${parsed.owner}/${parsed.repo}`;
  } catch {
    return null;
  }
}
