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
      OR EXISTS (SELECT 1 FROM testing_assignments qa WHERE qa.project_id = c.project_id AND qa.tester_id = $${params.length} AND qa.is_active = TRUE)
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
    let workAssignment: { id: number; kind: "PROJECT" | "MODULE"; assigneeId: number; branchName: string } | null = null;
    let testingAssignmentId: number | null = payload.testingAssignmentId ?? null;
    if (payload.assignmentId !== null && testingAssignmentId !== null) {
      throw new Error("Only one assignment identifier may be provided.");
    }
    if (payload.assignmentId !== null) {
      const assignment = payload.assignmentKind === "PROJECT"
        ? await client.query(
            `SELECT id, NULL::bigint AS module_id, assignee_id, branch_name, execution_mode
               FROM project_assignments WHERE id=$1 AND project_id=$2 AND is_active=TRUE FOR UPDATE`,
            [payload.assignmentId, payload.projectId],
          )
        : await client.query(
            `SELECT id, module_id, assignee_id, branch_name, execution_mode
               FROM test_assignments WHERE id=$1 AND project_id=$2 AND is_active=TRUE FOR UPDATE`,
            [payload.assignmentId, payload.projectId],
          );
      if (!assignment.rows[0]) throw new Error("Assignment does not belong to this project.");
      if (String(assignment.rows[0].execution_mode) === "LOCAL") throw new Error("This assignment is configured for local DevQ runs, not CI.");
      const assignmentModuleId = assignment.rows[0].module_id === null ? null : Number(assignment.rows[0].module_id);
      if (moduleId !== null && moduleId !== assignmentModuleId) {
        throw new Error("Assignment does not belong to this module.");
      }
      moduleId = assignmentModuleId;
      if (String(assignment.rows[0].branch_name ?? "") !== payload.branch) throw new Error("Webhook branch does not match the assignment branch.");
      workAssignment = {
        id: Number(assignment.rows[0].id),
        kind: payload.assignmentKind ?? "MODULE",
        assigneeId: Number(assignment.rows[0].assignee_id),
        branchName: payload.branch,
      };
    }
    if (testingAssignmentId === null && payload.branch === "qa/tests") {
      const activeTestingAssignments = await client.query(
        `SELECT id, module_id FROM testing_assignments
          WHERE project_id=$1 AND branch_name=$2 AND is_active=TRUE
            AND status IN ('ASSIGNED','IN_PROGRESS','CHANGES_REQUESTED')
            AND ($3::bigint IS NULL OR (scope='MODULE' AND module_id=$3))
          ORDER BY updated_at DESC, id DESC`,
        [payload.projectId, payload.branch, moduleId],
      );
      if (activeTestingAssignments.rows.length > 1) {
        throw new Error("More than one active testing assignment matches qa/tests. Send testingAssignmentId with the CI webhook.");
      }
      if (activeTestingAssignments.rows[0]) {
        testingAssignmentId = Number(activeTestingAssignments.rows[0].id);
        moduleId = activeTestingAssignments.rows[0].module_id === null ? null : Number(activeTestingAssignments.rows[0].module_id);
      }
    }
    let testingAssignment: { id: number; moduleId: number | null; testerId: number; branchName: string } | null = null;
    if (testingAssignmentId !== null) {
      const assignment = await client.query(
        `SELECT id, project_id, module_id, tester_id, branch_name, status
           FROM testing_assignments
          WHERE id=$1 AND project_id=$2 AND is_active=TRUE
          FOR UPDATE`,
        [testingAssignmentId, payload.projectId],
      );
      if (!assignment.rows[0]) throw new Error("Testing assignment does not belong to this project.");
      if (String(assignment.rows[0].status) === "APPROVED") throw new Error("This testing assignment is already approved.");
      const assignedBranch = String(assignment.rows[0].branch_name);
      if (assignedBranch !== payload.branch) throw new Error("Webhook branch does not match the testing assignment.");
      const assignmentModuleId = assignment.rows[0].module_id === null ? null : Number(assignment.rows[0].module_id);
      if (moduleId !== null && moduleId !== assignmentModuleId) {
        throw new Error("Testing assignment does not belong to this module.");
      }
      moduleId = assignmentModuleId;
      testingAssignment = {
        id: Number(assignment.rows[0].id),
        moduleId: assignmentModuleId,
        testerId: Number(assignment.rows[0].tester_id),
        branchName: payload.branch,
      };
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
        (project_id, module_id, assignment_id, project_assignment_id, testing_assignment_id, source, status, trigger, name, command_label, summary,
         external_source, external_run_id, external_actor, branch, commit_sha, pull_request_url, report_url,
         minimum_gate_status, test_suite_status, tests_total, tests_passed, tests_failed, tests_skipped,
         started_at, finished_at)
       VALUES ($1,$2,$3,$4,$5,'AUTOMATED',$6,'WEBHOOK',$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,now(),now())
       RETURNING id`,
      [
        payload.projectId, moduleId,
        payload.assignmentKind === "MODULE" ? payload.assignmentId : null,
        payload.assignmentKind === "PROJECT" ? payload.assignmentId : null,
        testingAssignmentId, statusByEvent[payload.event], payload.runName,
        commandLabel, summary, source, payload.externalId, payload.actor, payload.branch, payload.commitSha,
        payload.pullRequestUrl, payload.reportUrl, payload.minimumGateStatus, payload.testSuiteStatus,
        payload.testsTotal, payload.testsPassed, payload.testsFailed, payload.testsSkipped,
      ],
    );
    const runId = Number(run.rows[0].id);

    if (workAssignment && payload.event !== "RUN_CANCELLED") {
      const table = workAssignment.kind === "PROJECT" ? "project_assignments" : "test_assignments";
      await client.query(`UPDATE ${table} SET status='UNDER_REVIEW', updated_at=now() WHERE id=$1 AND is_active=TRUE`, [workAssignment.id]);
      await client.query(
        `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
         VALUES ($1, $2, $3, 'assignment.ci_result_received', $4::jsonb)`,
        [workAssignment.assigneeId, workAssignment.kind === "PROJECT" ? "project_assignment" : "test_assignment", workAssignment.id,
          JSON.stringify({ projectId: payload.projectId, runId, branch: payload.branch, event: payload.event, automated: true })],
      );
    }

    if (payload.logs) {
      await persistWebhookLogs(client, runId, payload.logs);
    }

    if (testingAssignment && payload.event !== "RUN_CANCELLED") {
      const runOutcome = payload.event === "RUN_COMPLETED" ? "completed" : "failed";
      const testOutcome = payload.testSuiteStatus || (payload.event === "RUN_COMPLETED" ? "PASSED" : "FAILED");
      const summaryParts = [
        `${payload.runName} ${runOutcome}.`,
        `Test suite: ${testOutcome.toLowerCase()}.`,
        payload.minimumGateStatus ? `Minimum gate: ${payload.minimumGateStatus.toLowerCase()}.` : "",
        payload.testsTotal === null ? "" : `Tests: ${payload.testsPassed} passed, ${payload.testsFailed} failed, ${payload.testsSkipped} skipped of ${payload.testsTotal}.`,
      ].filter(Boolean);
      const reportSummary = summaryParts.join(" ").slice(0, 4000);
      const findings = [
        `Automated result: ${payload.event}.`,
        payload.minimumGateStatus ? `Minimum gate: ${payload.minimumGateStatus}.` : "",
        payload.testSuiteStatus ? `Test suite: ${payload.testSuiteStatus}.` : "",
        payload.testsTotal === null ? "" : `Test counts: ${payload.testsPassed} passed, ${payload.testsFailed} failed, ${payload.testsSkipped} skipped, ${payload.testsTotal} total.`,
      ].filter(Boolean).join("\n");
      await client.query(
        `INSERT INTO testing_assignment_submissions
          (assignment_id, submitted_by, summary, findings, report_url, branch, commit_sha)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [testingAssignment.id, testingAssignment.testerId, reportSummary, findings, payload.reportUrl, testingAssignment.branchName, payload.commitSha],
      );
      await client.query(
        `UPDATE testing_assignments SET status='UNDER_REVIEW', updated_at=now()
          WHERE id=$1 AND is_active=TRUE AND status <> 'APPROVED'`,
        [testingAssignment.id],
      );
      await client.query(
        `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
         VALUES ($1, 'testing_assignment', $2, 'testing_assignment.submitted', $3::jsonb)`,
        [testingAssignment.testerId, testingAssignment.id, JSON.stringify({
          projectId: payload.projectId,
          moduleId: testingAssignment.moduleId,
          automated: true,
          runId,
          event: payload.event,
          branch: testingAssignment.branchName,
          commitSha: payload.commitSha,
          reportUrl: payload.reportUrl,
        })],
      );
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
