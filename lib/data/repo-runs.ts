import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

export type RepoRunStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
export type RepoRunStepStatus = "PENDING" | "RUNNING" | "PASSED" | "FAILED" | "SKIPPED" | "CANCELLED";
export type RepoRunStepKey = "clone" | "install" | "minimum_gate" | "repo_tests";
export type RepoRunSourceType = "GIT" | "LOCAL";

export type RepoRunRow = {
  id: number;
  projectId: number | null;
  projectName: string | null;
  projectCode: string | null;
  moduleId: number | null;
  moduleName: string | null;
  moduleCode: string | null;
  requestedBy: string;
  requestedByName: string | null;
  sourceType: RepoRunSourceType;
  provider: string;
  repoUrl: string;
  repoUrlDisplay: string;
  localPath: string | null;
  branch: string;
  defaultBranch: string;
  status: RepoRunStatus;
  summary: string;
  errorSummary: string;
  workspacePath: string;
  logStoragePath: string | null;
  reportDir: string | null;
  reportGeneratedAt: Date | null;
  testsTotal: number | null;
  testsPassed: number | null;
  testsFailed: number | null;
  testsSkipped: number | null;
  testResultsSource: string;
  startedAt: Date | null;
  finishedAt: Date | null;
  cancelRequestedAt: Date | null;
  cancelledAt: Date | null;
  totalDurationMs: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type RepoRunStepRow = {
  id: number;
  runId: number;
  stepOrder: number;
  key: RepoRunStepKey;
  label: string;
  status: RepoRunStepStatus;
  summary: string;
  skipReason: string;
  startedAt: Date | null;
  finishedAt: Date | null;
  durationMs: number | null;
  logText: string;
  logStoragePath: string | null;
};

function mapRun(row: Record<string, unknown>): RepoRunRow {
  return {
    id: Number(row.id),
    projectId: row.project_id === null || row.project_id === undefined ? null : Number(row.project_id),
    projectName: row.project_name ? String(row.project_name) : null,
    projectCode: row.project_code ? String(row.project_code) : null,
    moduleId: row.module_id === null || row.module_id === undefined ? null : Number(row.module_id),
    moduleName: row.module_name ? String(row.module_name) : null,
    moduleCode: row.module_code ? String(row.module_code) : null,
    requestedBy: String(row.requested_by),
    requestedByName: row.requested_by_name ? String(row.requested_by_name) : null,
    sourceType: String(row.source_type ?? "GIT") as RepoRunSourceType,
    provider: String(row.provider),
    repoUrl: String(row.repo_url),
    repoUrlDisplay: String(row.repo_url_display),
    localPath: row.local_path ? String(row.local_path) : null,
    branch: String(row.branch),
    defaultBranch: String(row.default_branch ?? ""),
    status: String(row.status) as RepoRunStatus,
    summary: String(row.summary ?? ""),
    errorSummary: String(row.error_summary ?? ""),
    workspacePath: String(row.workspace_path ?? ""),
    logStoragePath: row.log_storage_path ? String(row.log_storage_path) : null,
    reportDir: row.report_dir ? String(row.report_dir) : null,
    reportGeneratedAt: (row.report_generated_at as Date | null) ?? null,
    testsTotal: row.tests_total === null || row.tests_total === undefined ? null : Number(row.tests_total),
    testsPassed: row.tests_passed === null || row.tests_passed === undefined ? null : Number(row.tests_passed),
    testsFailed: row.tests_failed === null || row.tests_failed === undefined ? null : Number(row.tests_failed),
    testsSkipped: row.tests_skipped === null || row.tests_skipped === undefined ? null : Number(row.tests_skipped),
    testResultsSource: String(row.test_results_source ?? ""),
    startedAt: (row.started_at as Date | null) ?? null,
    finishedAt: (row.finished_at as Date | null) ?? null,
    cancelRequestedAt: (row.cancel_requested_at as Date | null) ?? null,
    cancelledAt: (row.cancelled_at as Date | null) ?? null,
    totalDurationMs: row.total_duration_ms === null || row.total_duration_ms === undefined ? null : Number(row.total_duration_ms),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

function mapStep(row: Record<string, unknown>): RepoRunStepRow {
  return {
    id: Number(row.id),
    runId: Number(row.run_id),
    stepOrder: Number(row.step_order),
    key: String(row.key) as RepoRunStepKey,
    label: String(row.label),
    status: String(row.status) as RepoRunStepStatus,
    summary: String(row.summary ?? ""),
    skipReason: String(row.skip_reason ?? ""),
    startedAt: (row.started_at as Date | null) ?? null,
    finishedAt: (row.finished_at as Date | null) ?? null,
    durationMs: row.duration_ms === null || row.duration_ms === undefined ? null : Number(row.duration_ms),
    logText: String(row.log_text ?? ""),
    logStoragePath: row.log_storage_path ? String(row.log_storage_path) : null,
  };
}

const RUN_SELECT = `
  SELECT r.id, r.project_id, p.name AS project_name, p.code AS project_code,
         r.module_id, m.name AS module_name, m.code AS module_code,
         r.requested_by, u.name AS requested_by_name,
         r.source_type, r.provider, r.repo_url,
         r.repo_url_display, r.local_path, r.branch, r.default_branch, r.status, r.summary, r.error_summary,
         r.workspace_path, r.log_storage_path, r.report_dir, r.report_generated_at,
         r.tests_total, r.tests_passed, r.tests_failed, r.tests_skipped, r.test_results_source,
         r.started_at, r.finished_at, r.cancel_requested_at,
         r.cancelled_at, r.total_duration_ms, r.created_at, r.updated_at
    FROM repo_test_runs r
    LEFT JOIN users u ON u.id = r.requested_by
    LEFT JOIN projects p ON p.id = r.project_id
    LEFT JOIN modules m ON m.id = r.module_id AND m.project_id = r.project_id
`;

export async function listRepoRunsForUser(user: AccessUser, limit = 50): Promise<RepoRunRow[]> {
  const values: unknown[] = [user.id];
  const where = `WHERE (r.project_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM projects p JOIN organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = r.project_id AND om.user_id = $1 AND om.is_active = TRUE
  )) OR (r.project_id IS NULL AND r.requested_by = $1)`;
  values.push(Math.max(1, Math.min(limit, 200)));
  const result = await pool.query(
    `${RUN_SELECT} ${where} ORDER BY r.created_at DESC LIMIT $${values.length}`,
    values,
  );
  return result.rows.map((r) => mapRun(r as Record<string, unknown>));
}

export async function listRepoRunsForProject(
  user: AccessUser,
  projectId: number,
  limit = 50,
): Promise<RepoRunRow[]> {
  const values: unknown[] = [projectId, user.id];
  const where = `WHERE r.project_id = $1 AND EXISTS (
    SELECT 1 FROM projects p JOIN organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = r.project_id AND om.user_id = $2 AND om.is_active = TRUE
  )`;
  values.push(Math.max(1, Math.min(limit, 200)));
  const result = await pool.query(
    `${RUN_SELECT} ${where} ORDER BY r.created_at DESC LIMIT $${values.length}`,
    values,
  );
  return result.rows.map((r) => mapRun(r as Record<string, unknown>));
}

export async function getRepoRunById(user: AccessUser, id: number): Promise<RepoRunRow | null> {
  const values: unknown[] = [id, user.id];
  const where = `WHERE r.id = $1 AND (
    (r.project_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM projects p JOIN organization_members om ON om.organization_id = p.organization_id
      WHERE p.id = r.project_id AND om.user_id = $2 AND om.is_active = TRUE
    )) OR (r.project_id IS NULL AND r.requested_by = $2)
  )`;
  const result = await pool.query(`${RUN_SELECT} ${where} LIMIT 1`, values);
  const row = result.rows[0] as Record<string, unknown> | undefined;
  return row ? mapRun(row) : null;
}

export async function getRepoRunByIdAdmin(id: number): Promise<RepoRunRow | null> {
  const result = await pool.query(`${RUN_SELECT} WHERE r.id = $1 LIMIT 1`, [id]);
  const row = result.rows[0] as Record<string, unknown> | undefined;
  return row ? mapRun(row) : null;
}

export async function listRepoRunSteps(runId: number): Promise<RepoRunStepRow[]> {
  const result = await pool.query(
    `SELECT id, run_id, step_order, key, label, status, summary, skip_reason,
            started_at, finished_at, duration_ms, log_text, log_storage_path
        FROM repo_test_run_steps
       WHERE run_id = $1
       ORDER BY step_order ASC`,
    [runId],
  );
  return result.rows.map((r) => mapStep(r as Record<string, unknown>));
}

export type CreateRepoRunInput = {
  requestedBy: string;
  projectId?: number | null;
  moduleId?: number | null;
  sourceType?: RepoRunSourceType;
  provider: string;
  repoUrl: string;
  repoUrlDisplay: string;
  localPath?: string | null;
  branch: string;
  defaultBranch: string;
};

function defaultSteps(sourceType: RepoRunSourceType): Array<{ key: RepoRunStepKey; label: string }> {
  return [
    { key: "clone", label: sourceType === "LOCAL" ? "Verify local folder" : "Clone repository" },
    { key: "install", label: "Install dependencies" },
    { key: "minimum_gate", label: "DevCrew minimum gate" },
    { key: "repo_tests", label: "Repository tests" },
  ];
}

export async function createRepoRun(input: CreateRepoRunInput): Promise<RepoRunRow> {
  const sourceType = input.sourceType ?? "GIT";
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const runRes = await client.query(
      `INSERT INTO repo_test_runs
         (requested_by, project_id, module_id, source_type, provider, repo_url, repo_url_display, local_path, branch, default_branch, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'QUEUED')
       RETURNING id`,
      [
        input.requestedBy,
        input.projectId ?? null,
        input.moduleId ?? null,
        sourceType,
        input.provider,
        input.repoUrl,
        input.repoUrlDisplay,
        input.localPath ?? null,
        input.branch,
        input.defaultBranch,
      ],
    );
    const runId = Number(runRes.rows[0].id);
    const steps = defaultSteps(sourceType);
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      await client.query(
        `INSERT INTO repo_test_run_steps (run_id, step_order, key, label, status)
         VALUES ($1,$2,$3,$4,'PENDING')`,
        [runId, i + 1, step.key, step.label],
      );
    }
    await client.query("COMMIT");
    const created = await getRepoRunByIdAdmin(runId);
    if (!created) throw new Error("Failed to create repo run.");
    return created;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

export async function requestRepoRunCancel(user: AccessUser, runId: number): Promise<boolean> {
  const admin = isAdmin(user.role);
  const values: unknown[] = [runId];
  let where = "WHERE id = $1";
  if (!admin) {
    values.push(user.id);
    where += ` AND requested_by = $2`;
  }
  const result = await pool.query(
    `UPDATE repo_test_runs
        SET cancel_requested_at = COALESCE(cancel_requested_at, now()), updated_at = now()
      ${where} AND status IN ('QUEUED', 'RUNNING')
      RETURNING id`,
    values,
  );
  return (result.rowCount ?? 0) > 0;
}


