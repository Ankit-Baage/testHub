import { describe, expect, it } from "vitest";
import { testCasesFilterHref } from "../../lib/test-cases/filter";

describe("test cases project filter", () => {
  it("does not navigate when nothing is selected and no filter is active", () => {
    expect(testCasesFilterHref("", undefined)).toBeNull();
    expect(testCasesFilterHref("   ", undefined)).toBeNull();
  });

  it("does not navigate when the selection is unchanged", () => {
    expect(testCasesFilterHref("7", 7)).toBeNull();
  });

  it("adds projectId only when a project is selected and changed", () => {
    expect(testCasesFilterHref("7", undefined)).toBe("/test-cases?projectId=7");
    expect(testCasesFilterHref("9", 7)).toBe("/test-cases?projectId=9");
  });

  it("clears projectId when returning to all visible projects", () => {
    expect(testCasesFilterHref("", 7)).toBe("/test-cases");
  });

  it("ignores invalid non-numeric selection values", () => {
    expect(testCasesFilterHref("abc", undefined)).toBeNull();
    expect(testCasesFilterHref("abc", 7)).toBe("/test-cases");
  });
});
