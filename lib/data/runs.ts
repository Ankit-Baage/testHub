import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";

export type RunRow = {
  id: number;
  projectId: number;
  projectName: string;
  name: string;
  status: string;
  source: string;
  trigger: string;
  commandLabel: string;
  command: string;
  workingDirectory: string;
  environmentName: string;
  summary: string;
  errorSummary: string;
  logStoragePath: string | null;
  triggeredBy: string | null;
  triggeredByName: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  cancelRequestedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  moduleId: number | null;
  moduleName: string | null;
  moduleCode: string | null;
  assignmentId: number | null;
  testingAssignmentId: number | null;
  testingAssignmentPublicId: number | null;
  externalSource: string;
  externalRunId: string;
  externalActor: string;
  branch: string;
  commitSha: string;
  pullRequestUrl: string;
  reportUrl: string;
  minimumGateStatus: string;
  testSuiteStatus: string;
  testsTotal: number | null;
  testsPassed: number | null;
  testsFailed: number | null;
  testsSkipped: number | null;
};

function mapRun(row: Record<string, unknown>): RunRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    name: String(row.name ?? ""),
    status: String(row.status),
    source: String(row.source),
    trigger: String(row.trigger),
    commandLabel: String(row.command_label ?? ""),
    command: String(row.command ?? ""),
    workingDirectory: String(row.working_directory ?? ""),
    environmentName: String(row.environment_name ?? ""),
    summary: String(row.summary ?? ""),
    errorSummary: String(row.error_summary ?? ""),
    logStoragePath: row.log_storage_path ? String(row.log_storage_path) : null,
    triggeredBy: row.triggered_by === null ? null : String(row.triggered_by),
    triggeredByName: row.triggered_by_name ? String(row.triggered_by_name) : null,
    startedAt: (row.started_at as Date | null) ?? null,
    finishedAt: (row.finished_at as Date | null) ?? null,
    cancelRequestedAt: (row.cancel_requested_at as Date | null) ?? null,
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
    moduleId: row.module_id === null ? null : Number(row.module_id),
    moduleName: row.module_name ? String(row.module_name) : null,
    moduleCode: row.module_code ? String(row.module_code) : null,
    assignmentId: row.assignment_id === null ? null : Number(row.assignment_id),
    testingAssignmentId: row.testing_assignment_id === null ? null : Number(row.testing_assignment_id),
    testingAssignmentPublicId: row.testing_assignment_public_id === null ? null : Number(row.testing_assignment_public_id),
    externalSource: String(row.external_source ?? ""),
    externalRunId: String(row.external_run_id ?? ""),
    externalActor: String(row.external_actor ?? ""),
    branch: String(row.branch ?? ""),
    commitSha: String(row.commit_sha ?? ""),
    pullRequestUrl: String(row.pull_request_url ?? ""),
    reportUrl: String(row.report_url ?? ""),
    minimumGateStatus: String(row.minimum_gate_status ?? ""),
    testSuiteStatus: String(row.test_suite_status ?? ""),
    testsTotal: row.tests_total === null || row.tests_total === undefined ? null : Number(row.tests_total),
    testsPassed: row.tests_passed === null || row.tests_passed === undefined ? null : Number(row.tests_passed),
    testsFailed: row.tests_failed === null || row.tests_failed === undefined ? null : Number(row.tests_failed),
    testsSkipped: row.tests_skipped === null || row.tests_skipped === undefined ? null : Number(row.tests_skipped),
  };
}

const select = `
  SELECT r.id, r.project_id, p.name AS project_name, r.name, r.status, r.source, r.trigger,
         r.command_label, r.command, r.working_directory, r.environment_name,
         r.summary, r.error_summary, r.log_storage_path,
         r.triggered_by, u.name AS triggered_by_name,
         r.started_at, r.finished_at, r.cancel_requested_at, r.created_at, r.updated_at,
         r.module_id, m.name AS module_name, m.code AS module_code,
         r.assignment_id, r.testing_assignment_id, assignment_registry.id AS testing_assignment_public_id,
         r.external_source, r.external_run_id, r.external_actor,
         r.branch, r.commit_sha, r.pull_request_url, r.report_url, r.minimum_gate_status,
         r.test_suite_status, r.tests_total, r.tests_passed, r.tests_failed, r.tests_skipped
    FROM test_runs r
    JOIN projects p ON p.id = r.project_id
    LEFT JOIN modules m ON m.id = r.module_id
    LEFT JOIN assignment_registry ON assignment_registry.source_kind = 'TESTING'
      AND assignment_registry.source_id = r.testing_assignment_id
    LEFT JOIN users u ON u.id = r.triggered_by`;

export async function listRunsForUser(user: AccessUser, projectId?: number): Promise<RunRow[]> {
  const params: unknown[] = [];
  params.push(user.id);
  let where = `WHERE EXISTS (
    SELECT 1 FROM organization_members om
    WHERE om.organization_id = p.organization_id AND om.user_id = $${params.length} AND om.is_active = TRUE
  )`;
  if (projectId) {
    params.push(projectId);
    where += ` AND r.project_id = $${params.length}`;
  }
  const result = await pool.query(`${select} ${where} ORDER BY r.created_at DESC, r.id DESC LIMIT 100`, params);
  return result.rows.map(mapRun);
}

export async function getRunById(user: AccessUser, runId: number): Promise<RunRow | null> {
  const params: unknown[] = [runId];
  params.push(user.id);
  const where = `WHERE r.id = $1 AND EXISTS (
    SELECT 1 FROM organization_members om
    WHERE om.organization_id = p.organization_id AND om.user_id = $2 AND om.is_active = TRUE
  )`;
  const result = await pool.query(`${select} ${where}`, params);
  const row = result.rows[0];
  return row ? mapRun(row) : null;
}

export async function getRunByIdAdmin(runId: number): Promise<RunRow | null> {
  const result = await pool.query(`${select} WHERE r.id = $1`, [runId]);
  const row = result.rows[0];
  return row ? mapRun(row) : null;
}

export async function createRun(input: {
  projectId: number;
  moduleId?: number | null;
  name: string;
  commandLabel: string;
  command: string;
  workingDirectory: string;
  environmentName: string;
  triggeredBy: string;
}): Promise<number> {
  const result = await pool.query(
    `INSERT INTO test_runs
      (project_id, module_id, source, status, trigger, triggered_by, name, command_label, command, working_directory, environment_name)
     VALUES ($1, $2, 'AUTOMATED', 'QUEUED', 'MANUAL', $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      input.projectId,
      input.moduleId ?? null,
      input.triggeredBy,
      input.name,
      input.commandLabel,
      input.command,
      input.workingDirectory,
      input.environmentName,
    ],
  );
  return Number(result.rows[0].id);
}

export async function requestRunCancel(runId: number): Promise<boolean> {
  const result = await pool.query(
    `UPDATE test_runs
        SET status = CASE WHEN status IN ('PENDING','QUEUED') THEN 'CANCELLED' ELSE status END,
            cancel_requested_at = now(),
            cancelled_at = CASE WHEN status IN ('PENDING','QUEUED') THEN now() ELSE cancelled_at END,
            finished_at = CASE WHEN status IN ('PENDING','QUEUED') THEN now() ELSE finished_at END,
            updated_at = now()
      WHERE id = $1 AND status IN ('PENDING','QUEUED','RUNNING')
      RETURNING id, status`,
    [runId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function listRunLogs(runId: number, limit = 500) {
  const safe = Math.max(1, Math.min(limit, 2000));
  const result = await pool.query(
    `SELECT seq, level, message, created_at
       FROM run_logs WHERE run_id = $1 ORDER BY seq ASC LIMIT $2`,
    [runId, safe],
  );
  return result.rows.map((r) => ({
    seq: Number(r.seq),
    level: String(r.level),
    message: String(r.message),
    createdAt: r.created_at as Date,
  }));
}

export async function listRunArtifacts(runId: number) {
  const result = await pool.query(
    `SELECT a.id, a.original_name, a.mime_type, a.size_bytes, a.created_at, ra.kind
       FROM run_artifacts ra
       JOIN artifacts a ON a.id = ra.artifact_id
      WHERE ra.run_id = $1
      ORDER BY a.created_at DESC, a.id DESC`,
    [runId],
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    originalName: String(r.original_name),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes),
    createdAt: r.created_at as Date,
    kind: String(r.kind),
  }));
}
