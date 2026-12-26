import { describe, expect, it } from "vitest";
import { resolveArtifactAbsolutePath, sanitizeOriginalName } from "../../lib/data/artifact-paths";

describe("artifact path safety", () => {
  it("allows normal stored artifact paths", () => {
    const resolved = resolveArtifactAbsolutePath("data/uploads/abc-123.png");
    expect(resolved).toBeTruthy();
    expect(resolved?.replace(/\\/g, "/")).toContain("data/uploads/abc-123.png");
  });

  it("rejects traversal and outside paths", () => {
    expect(resolveArtifactAbsolutePath("../secret.txt")).toBeNull();
    expect(resolveArtifactAbsolutePath("/etc/passwd")).toBeNull();
    expect(resolveArtifactAbsolutePath("data/other/file.txt")).toBeNull();
    expect(resolveArtifactAbsolutePath("")).toBeNull();
  });

  it("normalizes a traversal-looking uploads path to the uploads basename", () => {
    const resolved = resolveArtifactAbsolutePath("data/uploads/../secret.txt");
    expect(resolved?.replace(/\\/g, "/")).toContain("data/uploads/secret.txt");
  });

  it("sanitizes original names", () => {
    expect(sanitizeOriginalName("../../evil.png")).toBe("evil.png");
    expect(sanitizeOriginalName("")).toBe("evidence");
  });
});
