import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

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
  };
}

const select = `
  SELECT r.id, r.project_id, p.name AS project_name, r.name, r.status, r.source, r.trigger,
         r.command_label, r.command, r.working_directory, r.environment_name,
         r.summary, r.error_summary, r.log_storage_path,
         r.triggered_by, u.name AS triggered_by_name,
         r.started_at, r.finished_at, r.cancel_requested_at, r.created_at, r.updated_at
    FROM test_runs r
    JOIN projects p ON p.id = r.project_id
    LEFT JOIN users u ON u.id = r.triggered_by`;

export async function listRunsForUser(user: AccessUser, projectId?: number): Promise<RunRow[]> {
  const params: unknown[] = [];
  let where = "WHERE TRUE";
  if (!isAdmin(user.role)) {
    params.push(user.id);
    where += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = r.project_id AND pa.assignee_id = $${params.length} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = r.project_id AND ta.assignee_id = $${params.length} AND ta.is_active = TRUE)
    )`;
  }
  if (projectId) {
    params.push(projectId);
    where += ` AND r.project_id = $${params.length}`;
  }
  const result = await pool.query(`${select} ${where} ORDER BY r.created_at DESC, r.id DESC LIMIT 100`, params);
  return result.rows.map(mapRun);
}

export async function getRunById(user: AccessUser, runId: number): Promise<RunRow | null> {
  const params: unknown[] = [runId];
  let where = "WHERE r.id = $1";
  if (!isAdmin(user.role)) {
    params.push(user.id);
    where += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = r.project_id AND pa.assignee_id = $${params.length} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = r.project_id AND ta.assignee_id = $${params.length} AND ta.is_active = TRUE)
    )`;
  }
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
  name: string;
  commandLabel: string;
  command: string;
  workingDirectory: string;
  environmentName: string;
  triggeredBy: string;
}): Promise<number> {
  const result = await pool.query(
    `INSERT INTO test_runs
      (project_id, source, status, trigger, triggered_by, name, command_label, command, working_directory, environment_name)
     VALUES ($1, 'AUTOMATED', 'QUEUED', 'MANUAL', $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [input.projectId, input.triggeredBy, input.name, input.commandLabel, input.command, input.workingDirectory, input.environmentName],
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
