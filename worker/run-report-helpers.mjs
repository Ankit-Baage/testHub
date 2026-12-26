import fs from "node:fs";
import path from "node:path";

const MAX_ARTIFACT_FILES = 40;
const MAX_ARTIFACT_BYTES = 2 * 1024 * 1024;
const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "coverage"]);
const TOP_LEVEL_NAMES = new Set([
  "junit.xml",
  "test-results.xml",
  "vitest-results.json",
  "playwright-results.json",
  "test-results.json",
  "jest-results.json",
]);
const ARTIFACT_DIRS = new Set(["test-results", "playwright-report", "reports"]);

export function assertSafeReportRelativePath(rel) {
  const raw = String(rel ?? "").trim().replace(/\\/g, "/");
  if (!raw || raw.length > 300 || /[\r\n\0]/.test(raw)) {
    throw new Error("Invalid report file path.");
  }
  if (path.isAbsolute(rel) || raw.startsWith("/") || /^[A-Za-z]:/.test(raw)) {
    throw new Error("Absolute report file paths are not allowed.");
  }
  if (raw.split("/").some((seg) => seg === ".." || seg === "." || !seg)) {
    throw new Error("Invalid report file path.");
  }
  return raw;
}

export function parseTestCounts(content, fileName = "") {
  const text = String(content ?? "");
  if (!text.trim()) return null;
  const lower = String(fileName).toLowerCase();

  if (lower.endsWith(".json")) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return null;
    }
    if (!data || typeof data !== "object") return null;

    if (Number.isFinite(data.numTotalTests)) {
      return {
        total: Number(data.numTotalTests),
        passed: Number(data.numPassedTests ?? 0),
        failed: Number(data.numFailedTests ?? 0),
        skipped: Number(data.numPendingTests ?? 0),
        source: "Jest/Vitest JSON",
      };
    }
    if (data.stats && typeof data.stats === "object") {
      const failed = Number(data.stats.unexpected ?? data.stats.failed ?? 0);
      const skipped = Number(data.stats.skipped ?? 0);
      const passed = Number(data.stats.expected ?? data.stats.passed ?? 0);
      return {
        total: Number(data.stats.total ?? passed + failed + skipped),
        passed,
        failed,
        skipped,
        source: "Playwright JSON",
      };
    }
    if (Array.isArray(data.testResults)) {
      let passed = 0;
      let failed = 0;
      let skipped = 0;
      for (const file of data.testResults) {
        for (const result of file?.assertionResults ?? []) {
          if (result.status === "passed") passed++;
          else if (result.status === "failed") failed++;
          else skipped++;
        }
      }
      return { total: passed + failed + skipped, passed, failed, skipped, source: "Jest JSON" };
    }
    return null;
  }

  if (lower.endsWith(".xml")) {
    let total = 0;
    let failed = 0;
    let skipped = 0;
    let found = false;
    const attr = (tag, name) => {
      const m = tag.match(new RegExp(`\\b${name}="([^"]*)"`));
      return m ? Number(m[1]) : NaN;
    };
    for (const m of text.matchAll(/<testsuite\b[^>]*>/gi)) {
      const tag = m[0];
      const t = attr(tag, "tests");
      const f = attr(tag, "failures");
      const e = attr(tag, "errors");
      const s = attr(tag, "skipped");
      if (!Number.isFinite(t)) continue;
      found = true;
      total += t;
      failed += (Number.isFinite(f) ? f : 0) + (Number.isFinite(e) ? e : 0);
      skipped += Number.isFinite(s) ? s : 0;
    }
    if (!found) return null;
    const passed = Math.max(0, total - failed - skipped);
    return { total, passed, failed, skipped, source: "JUnit XML" };
  }

  return null;
}

function isArtifactCandidate(relPath) {
  const normalized = relPath.replace(/\\/g, "/");
  const parts = normalized.split("/");
  if (parts.some((p) => SKIP_DIRS.has(p))) return false;
  if (parts.length === 1) return TOP_LEVEL_NAMES.has(parts[0].toLowerCase());
  if (ARTIFACT_DIRS.has(parts[0].toLowerCase())) {
    return /\.(xml|json)$/i.test(parts[parts.length - 1]);
  }
  return false;
}

export function collectReportArtifacts(workdir, reportDir) {
  const artifactsDir = path.join(reportDir, "artifacts");
  const collected = [];
  if (!workdir || !fs.existsSync(workdir)) return collected;

  const walk = (dir, depth = 0) => {
    if (collected.length >= MAX_ARTIFACT_FILES || depth > 4) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (collected.length >= MAX_ARTIFACT_FILES) return;
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        walk(path.join(dir, entry.name), depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      const abs = path.join(dir, entry.name);
      const rel = path.relative(workdir, abs);
      if (!isArtifactCandidate(rel)) continue;
      let stat;
      try {
        stat = fs.statSync(abs);
      } catch {
        continue;
      }
      if (stat.size > MAX_ARTIFACT_BYTES) continue;
      const safeRel = assertSafeReportRelativePath(rel);
      const target = path.join(artifactsDir, safeRel);
      try {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(abs, target);
        const content = fs.readFileSync(target, "utf8");
        collected.push({
          relativePath: `artifacts/${safeRel}`,
          counts: parseTestCounts(content, safeRel),
        });
      } catch {
        // Skip unreadable artifacts; never fail the run because of reporting.
      }
    }
  };

  walk(workdir);
  return collected;
}

export function formatRunReportMarkdown(summary) {
  const lines = [
    `# Test run #${summary.runId}`,
    "",
    `- Source type: ${summary.sourceType}`,
    `- Source: ${summary.source}`,
    `- Branch: ${summary.branch || "—"}`,
    `- Status: ${summary.status}`,
    `- Summary: ${summary.summary || "—"}`,
    `- Duration: ${summary.totalDurationMs ?? "—"} ms`,
    `- Generated: ${summary.generatedAt}`,
    "",
    "## Step results",
    "",
    "| # | Step | Status | Duration (ms) | Summary | Log |",
    "|---:|---|---|---:|---|---|",
  ];
  for (const step of summary.steps ?? []) {
    const safeSummary = String(step.summary || step.skipReason || "—").replace(/\|/g, "\\|");
    lines.push(
      `| ${step.stepOrder} | ${step.label} | ${step.status} | ${step.durationMs ?? "—"} | ${safeSummary} | ${step.logFile || "—"} |`,
    );
  }
  lines.push("", "## Parsed test counts", "");
  if (summary.testCounts) {
    lines.push(
      `- Source: ${summary.testCounts.source}`,
      `- Total: ${summary.testCounts.total}`,
      `- Passed: ${summary.testCounts.passed}`,
      `- Failed: ${summary.testCounts.failed}`,
      `- Skipped: ${summary.testCounts.skipped}`,
    );
  } else {
    lines.push("Not available (no recognized JUnit/Playwright/Jest/Vitest result file was found).");
  }
  if (summary.errorSummary) {
    lines.push("", "## Error", "", summary.errorSummary);
  }
  return `${lines.join("\n")}\n`;
}
