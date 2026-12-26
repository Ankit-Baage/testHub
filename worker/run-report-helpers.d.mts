export type ParsedTestCounts = {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  source: string;
};

export type CollectedArtifact = {
  relativePath: string;
  counts: ParsedTestCounts | null;
};

export type RunReportStepSummary = {
  stepOrder: number;
  key: string;
  label: string;
  status: string;
  summary: string;
  skipReason: string;
  durationMs: number | null;
  logFile: string | null;
};

export type RunReportSummary = {
  runId: number;
  sourceType: string;
  source: string;
  branch: string;
  status: string;
  summary: string;
  errorSummary: string;
  totalDurationMs: number | null;
  generatedAt: string;
  steps: RunReportStepSummary[];
  testCounts: ParsedTestCounts | null;
  artifacts: string[];
  error?: string;
};

export function assertSafeReportRelativePath(rel: string): string;
export function parseTestCounts(content: string, fileName?: string): ParsedTestCounts | null;
export function collectReportArtifacts(workdir: string, reportDir: string): CollectedArtifact[];
export function formatRunReportMarkdown(summary: RunReportSummary): string;
