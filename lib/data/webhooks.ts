import "server-only";

import { randomUUID } from "node:crypto";
import { pool } from "../db";
import { isSupabaseStorageEnabled, uploadStorageObject } from "../storage/supabase";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";
import {
  isCiWebhookEvent,
  type CiWebhookEvent,
  type CiWebhookPayload,
} from "../webhooks/payload";

export type CiWebhookConfigRow = {
  projectId: number;
  projectName: string;
  sourceName: string;
  allowedEvents: CiWebhookEvent[];
  isEnabled: boolean;
  lastReceivedAt: Date | null;
  lastRunId: number | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const statusByEvent: Record<CiWebhookEvent, string> = {
  RUN_COMPLETED: "COMPLETED",
  RUN_FAILED: "FAILED",
  RUN_CANCELLED: "CANCELLED",
};

function mapConfig(row: Record<string, unknown>): CiWebhookConfigRow {
  const events = Array.isArray(row.allowed_events) ? row.allowed_events : [];
  return {
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    sourceName: String(row.source_name),
    allowedEvents: events.filter(isCiWebhookEvent),
    isEnabled: Boolean(row.is_enabled),
    lastReceivedAt: (row.last_received_at as Date | null) ?? null,
    lastRunId: row.last_run_id === null ? null : Number(row.last_run_id),
    createdBy: String(row.created_by),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

const select = `
  SELECT c.project_id, p.name AS project_name, c.source_name, c.allowed_events,
         c.is_enabled, c.last_received_at, c.last_run_id, c.created_by,
         c.created_at, c.updated_at
    FROM ci_webhook_configs c
    JOIN projects p ON p.id = c.project_id`;

export async function listCiWebhookConfigsForUser(
  user: AccessUser,
  projectId?: number,
): Promise<CiWebhookConfigRow[]> {
  const params: unknown[] = [];
  let where = "WHERE TRUE";
  if (!isAdmin(user.role)) {
    params.push(user.id);
    where += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = c.project_id AND pa.assignee_id = $${params.length} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = c.project_id AND ta.assignee_id = $${params.length} AND ta.is_active = TRUE)
    )`;
  }
  if (projectId) {
    params.push(projectId);
    where += ` AND c.project_id = $${params.length}`;
  }
  const result = await pool.query(`${select} ${where} ORDER BY p.name ASC`, params);
  return result.rows.map(mapConfig);
}

export async function getCiWebhookConfigForAdmin(projectId: number): Promise<CiWebhookConfigRow | null> {
  const result = await pool.query(`${select} WHERE c.project_id = $1`, [projectId]);
  const row = result.rows[0];
  return row ? mapConfig(row) : null;
}

export async function upsertCiWebhookConfig(input: {
  projectId: number;
  sourceName: string;
  allowedEvents: CiWebhookEvent[];
  createdBy: string;
}): Promise<void> {
  await pool.query(
    `INSERT INTO ci_webhook_configs (project_id, source_name, allowed_events, created_by)
     VALUES ($1,$2,$3::text[],$4)
     ON CONFLICT (project_id) DO UPDATE
       SET source_name=EXCLUDED.source_name,
           allowed_events=EXCLUDED.allowed_events,
           is_enabled=TRUE,
           updated_at=now()`,
    [input.projectId, input.sourceName, input.allowedEvents, input.createdBy],
  );
}

export async function setCiWebhookEnabled(projectId: number, enabled: boolean): Promise<void> {
  await pool.query(
    `UPDATE ci_webhook_configs SET is_enabled=$2, updated_at=now() WHERE project_id=$1`,
    [projectId, enabled],
  );
}

export async function deleteCiWebhookConfig(projectId: number): Promise<void> {
  await pool.query(`DELETE FROM ci_webhook_configs WHERE project_id=$1`, [projectId]);
}

/**
 * Records one verified webhook occurrence. Returns null when no active config
 * accepts the payload. Replays of the same (project, external id, event) return
 * the original run without creating a duplicate.
 */
async function persistWebhookLogs(
  client: { query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> },
  runId: number,
  logs: string,
): Promise<void> {
  const lines = logs.replace(/\r\n/g, "\n").split("\n").filter((line) => line.trim() !== "");
  let seq = 0;
  for (const line of lines.slice(0, 500)) {
    seq += 1;
    const level = /error|failed/i.test(line) ? "error" : "info";
    await client.query(
      `INSERT INTO run_logs (run_id, seq, level, message) VALUES ($1,$2,$3,$4)
       ON CONFLICT (run_id, seq) DO NOTHING`,
      [runId, seq, level, line.slice(0, 8000)],
    );
  }

  if (!isSupabaseStorageEnabled()) return;
  const uploader = await client.query(
    `SELECT id FROM users WHERE is_active = TRUE ORDER BY CASE WHEN role='admin' THEN 0 ELSE 1 END, id ASC LIMIT 1`,
  );
  const uploadedBy = uploader.rows[0]?.id;
  if (!uploadedBy) return;

  const logText = `${logs.slice(0, 100_000)}\n`;
  const bytes = Buffer.from(logText, "utf8");
  const storagePath = `data/uploads/${randomUUID()}.log`;
  await uploadStorageObject(storagePath, bytes, "text/plain");
  const artifact = await client.query(
    `INSERT INTO artifacts (storage_path, original_name, mime_type, size_bytes, uploaded_by)
     VALUES ($1,$2,'text/plain',$3,$4) RETURNING id`,
    [storagePath, `run-${runId}.log`, bytes.length, uploadedBy],
  );
  await client.query(
    `INSERT INTO run_artifacts (run_id, artifact_id, kind) VALUES ($1,$2,'log') ON CONFLICT DO NOTHING`,
    [runId, Number(artifact.rows[0].id)],
  );
  await client.query(`UPDATE test_runs SET log_storage_path=$2, updated_at=now() WHERE id=$1`, [runId, storagePath]);
}

export async function recordCiWebhookEvent(
  payload: CiWebhookPayload,
): Promise<{ runId: number; duplicate: boolean } | null> {
  const client = await pool.connect();
  const source = payload.source.toLowerCase();
  try {
    await client.query("BEGIN");

    const config = await client.query(
      `SELECT source_name, allowed_events FROM ci_webhook_configs
        WHERE project_id=$1 AND is_enabled=TRUE AND source_name=$2 AND $3 = ANY(allowed_events)`,
      [payload.projectId, source, payload.event],
    );
    if (!config.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }

    const existing = await client.query(
      `SELECT run_id FROM ci_webhook_events
        WHERE project_id=$1 AND external_id=$2 AND event=$3`,
      [payload.projectId, payload.externalId, payload.event],
    );
    if (existing.rows[0]) {
      await client.query("COMMIT");
      return { runId: Number(existing.rows[0].run_id), duplicate: true };
    }

    let moduleId = payload.moduleId;
    if (payload.assignmentId !== null) {
      const assignment = await client.query(
        `SELECT module_id FROM test_assignments
          WHERE id=$1 AND project_id=$2 AND is_active=TRUE`,
        [payload.assignmentId, payload.projectId],
      );
      if (!assignment.rows[0]) throw new Error("Assignment does not belong to this project.");
      const assignmentModuleId = Number(assignment.rows[0].module_id);
      if (moduleId !== null && moduleId !== assignmentModuleId) {
        throw new Error("Assignment does not belong to this module.");
      }
      moduleId = assignmentModuleId;
    }
    if (moduleId !== null) {
      const mod = await client.query(
        "SELECT id FROM modules WHERE id=$1 AND project_id=$2",
        [moduleId, payload.projectId],
      );
      if (!mod.rows[0]) throw new Error("Module does not belong to this project.");
    }

    const commandLabel = `${source}:${payload.externalId}`.slice(0, 120);
    const counts = payload.testsTotal === null
      ? ""
      : ` Tests: ${payload.testsPassed} passed, ${payload.testsFailed} failed, ${payload.testsSkipped} skipped of ${payload.testsTotal}.`;
    const gate = payload.minimumGateStatus ? ` Minimum gate: ${payload.minimumGateStatus.toLowerCase()}.` : "";
    const suite = payload.testSuiteStatus ? ` Module tests: ${payload.testSuiteStatus.toLowerCase()}.` : "";
    const summary = `CI webhook ${payload.event} from ${source} (external run ${payload.externalId}).${gate}${suite}${counts}`.slice(0, 2000);
    const run = await client.query(
      `INSERT INTO test_runs
        (project_id, module_id, assignment_id, source, status, trigger, name, command_label, summary,
         external_source, external_run_id, external_actor, branch, commit_sha, pull_request_url, report_url,
         minimum_gate_status, test_suite_status, tests_total, tests_passed, tests_failed, tests_skipped,
         started_at, finished_at)
       VALUES ($1,$2,$3,'AUTOMATED',$4,'WEBHOOK',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,now(),now())
       RETURNING id`,
      [
        payload.projectId, moduleId, payload.assignmentId, statusByEvent[payload.event], payload.runName,
        commandLabel, summary, source, payload.externalId, payload.actor, payload.branch, payload.commitSha,
        payload.pullRequestUrl, payload.reportUrl, payload.minimumGateStatus, payload.testSuiteStatus,
        payload.testsTotal, payload.testsPassed, payload.testsFailed, payload.testsSkipped,
      ],
    );
    const runId = Number(run.rows[0].id);

    if (payload.logs) {
      await persistWebhookLogs(client, runId, payload.logs);
    }

    await client.query(
      `UPDATE ci_webhook_configs
          SET last_received_at=now(), last_run_id=$2, updated_at=now()
        WHERE project_id=$1`,
      [payload.projectId, runId],
    );
    await client.query(
      `INSERT INTO ci_webhook_events (project_id, external_id, event, run_id, source_name)
       VALUES ($1,$2,$3,$4,$5)`,
      [payload.projectId, payload.externalId, payload.event, runId, source],
    );

    await client.query("COMMIT");
    return { runId, duplicate: false };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
