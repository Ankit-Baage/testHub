import { afterEach, describe, expect, it } from "vitest";
import {
  assertBranchAllowedForRole,
  isProtectedBranch,
  parseAndValidateRepoUrl,
} from "../../lib/repo-runs/git";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  delete process.env.TESTHUB_ALLOWED_REPO_URL_PREFIXES;
  delete process.env.TESTHUB_ALLOWED_REPO_HOSTS;
});

describe("repo-run git helpers", () => {
  it("accepts a GitHub HTTPS repo URL and normalizes it", () => {
    const parsed = parseAndValidateRepoUrl("https://github.com/Ankit-Baage/openCode__marketplace.git");
    expect(parsed.provider).toBe("github");
    expect(parsed.repoUrl).toBe("https://github.com/Ankit-Baage/openCode__marketplace.git");
    expect(parsed.displayUrl).toBe(parsed.repoUrl);
    expect(parsed.owner).toBe("Ankit-Baage");
    expect(parsed.repo).toBe("openCode__marketplace");
  });

  it("accepts an SSH repo URL", () => {
    const parsed = parseAndValidateRepoUrl("git@github.com:mobigarage-github/admin-frontend.git");
    expect(parsed.provider).toBe("github");
    expect(parsed.repoUrl).toBe("git@github.com:mobigarage-github/admin-frontend.git");
  });

  it("rejects URLs with embedded credentials", () => {
    expect(() => parseAndValidateRepoUrl("https://token@github.com/org/repo.git")).toThrow(
      /credentials/i,
    );
  });

  it("rejects unsupported hosts when allowlist policy applies", () => {
    expect(() => parseAndValidateRepoUrl("https://example.com/org/repo.git")).toThrow(/not allowed/i);
  });

  it("enforces allowed URL prefixes when configured", () => {
    process.env.TESTHUB_ALLOWED_REPO_URL_PREFIXES = "https://github.com/my-org/";
    expect(() => parseAndValidateRepoUrl("https://github.com/other/repo.git")).toThrow(/not allowed/i);
    expect(parseAndValidateRepoUrl("https://github.com/my-org/repo.git").repoUrl).toBe(
      "https://github.com/my-org/repo.git",
    );
  });

  it("identifies protected branches", () => {
    expect(isProtectedBranch("main")).toBe(true);
    expect(isProtectedBranch("master")).toBe(true);
    expect(isProtectedBranch("feature/test")).toBe(false);
  });

  it("blocks testers from protected branches but allows admins", () => {
    expect(() => assertBranchAllowedForRole("main", "tester")).toThrow(/protected/i);
    expect(assertBranchAllowedForRole("main", "admin")).toBe("main");
    expect(assertBranchAllowedForRole("feature/x", "tester")).toBe("feature/x");
  });
});
