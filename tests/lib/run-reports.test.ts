import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assertSafeReportRelativePath,
  collectReportArtifacts,
  formatRunReportMarkdown,
  parseTestCounts,
} from "../../lib/repo-runs/run-reports";

describe("run report helpers", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "testhub-report-"));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("parses JUnit XML test counts", () => {
    const xml = `<testsuite name="unit" tests="12" failures="2" errors="1" skipped="1" />`;
    expect(parseTestCounts(xml, "junit.xml")).toEqual({
      total: 12,
      passed: 8,
      failed: 3,
      skipped: 1,
      source: "JUnit XML",
    });
  });

  it("parses Jest/Vitest JSON test counts", () => {
    const json = JSON.stringify({ numTotalTests: 9, numPassedTests: 7, numFailedTests: 1, numPendingTests: 1 });
    expect(parseTestCounts(json, "results.json")?.source).toBe("Jest/Vitest JSON");
    expect(parseTestCounts(json, "results.json")?.passed).toBe(7);
  });

  it("parses Playwright JSON stats", () => {
    const json = JSON.stringify({ stats: { total: 5, expected: 4, unexpected: 1, skipped: 0 } });
    expect(parseTestCounts(json, "playwright-results.json")).toEqual({
      total: 5,
      passed: 4,
      failed: 1,
      skipped: 0,
      source: "Playwright JSON",
    });
  });

  it("returns null when no recognized result data exists", () => {
    expect(parseTestCounts("not json or xml", "notes.txt")).toBeNull();
    expect(parseTestCounts("{}", "empty.json")).toBeNull();
  });

  it("validates safe report-relative paths", () => {
    expect(assertSafeReportRelativePath("steps/01-clone.log")).toBe("steps/01-clone.log");
    expect(assertSafeReportRelativePath("artifacts\\junit.xml")).toBe("artifacts/junit.xml");
    expect(() => assertSafeReportRelativePath("../secret.txt")).toThrow();
    expect(() => assertSafeReportRelativePath("C:\\Windows\\win.ini")).toThrow();
    expect(() => assertSafeReportRelativePath("/etc/passwd")).toThrow();
  });

  it("copies recognized artifacts into the report folder and derives counts", () => {
    const workdir = path.join(tempDir, "project");
    const reportDir = path.join(tempDir, "report");
    fs.mkdirSync(path.join(workdir, "test-results"), { recursive: true });
    fs.writeFileSync(path.join(workdir, "junit.xml"), `<testsuite tests="3" failures="0" skipped="0" />`, "utf8");
    fs.writeFileSync(path.join(workdir, "test-results", "playwright-results.json"), JSON.stringify({ stats: { total: 4, expected: 4, unexpected: 0, skipped: 0 } }), "utf8");
    fs.mkdirSync(path.join(workdir, "node_modules"), { recursive: true });
    fs.writeFileSync(path.join(workdir, "node_modules", "junit.xml"), `<testsuite tests="99" />`, "utf8");

    const artifacts = collectReportArtifacts(workdir, reportDir);
    expect(artifacts).toHaveLength(2);
    expect(artifacts.some((a) => a.counts?.total === 3)).toBe(true);
    expect(artifacts.some((a) => a.counts?.total === 4)).toBe(true);
    expect(fs.existsSync(path.join(reportDir, "artifacts", "junit.xml"))).toBe(true);
    expect(fs.existsSync(path.join(reportDir, "artifacts", "test-results", "playwright-results.json"))).toBe(true);
  });

  it("formats a markdown report with step results and parsed counts", () => {
    const md = formatRunReportMarkdown({
      runId: 7,
      sourceType: "LOCAL",
      source: "E:\\office__project\\admin-frontend",
      branch: "local",
      status: "COMPLETED",
      summary: "Run completed.",
      errorSummary: "",
      totalDurationMs: 1200,
      generatedAt: "2026-12-24T00:00:00.000Z",
      steps: [
        {
          stepOrder: 1,
          key: "clone",
          label: "Verify local folder",
          status: "PASSED",
          summary: "Verified path | escaped",
          skipReason: "",
          durationMs: 20,
          logFile: "steps/01-clone.log",
        },
      ],
      testCounts: { total: 3, passed: 2, failed: 1, skipped: 0, source: "JUnit XML" },
      artifacts: ["artifacts/junit.xml"],
    });
    expect(md).toContain("# Test run #7");
    expect(md).toContain("Verified path \\| escaped");
    expect(md).toContain("- Total: 3");
    expect(md).toContain("steps/01-clone.log");
  });
});
