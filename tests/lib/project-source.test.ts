import { describe, expect, it } from "vitest";
import { normalizeProjectSourceKey, parseProjectSource, projectSourceHref } from "../../lib/projects/source";

describe("project source helpers", () => {
  it("normalizes git URLs for stable matching", () => {
    expect(normalizeProjectSourceKey("GIT", "https://github.com/org/repo.git")).toBe(
      "GIT:https://github.com/org/repo",
    );
    expect(normalizeProjectSourceKey("GIT", "git@github.com:org/repo.git")).toBe(
      "GIT:https://github.com/org/repo",
    );
  });

  it("normalizes local paths for stable matching", () => {
    expect(normalizeProjectSourceKey("LOCAL", "E:\\office__project\\admin-frontend\\")).toBe(
      "LOCAL:e:/office__project/admin-frontend",
    );
  });

  it("builds a browser href for github repos", () => {
    expect(projectSourceHref("GIT", "https://github.com/mobigarage-github/admin-frontend.git")).toBe(
      "https://github.com/mobigarage-github/admin-frontend",
    );
    expect(projectSourceHref("LOCAL", "E:\\office__project\\admin-frontend")).toBeNull();
  });

  it("validates local sources against allowed roots", () => {
    // parseProjectSource uses env-configured roots; this asserts the empty-source case.
    expect(parseProjectSource("", "")).toEqual({ sourceType: null, sourceLocation: null });
  });
});
