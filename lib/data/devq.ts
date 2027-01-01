import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isAdmin, isTechLead, roles } from "../../config/auth";
import { pool } from "../db";

const DEVICE_TTL_SECONDS = 600;
const CLI_TOKEN_TTL_HOURS = 24;

export class DevqError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "DevqError";
  }
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function userCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  return `${Array.from(bytes.subarray(0, 4), (byte) => alphabet[byte % alphabet.length]).join("")}-${Array.from(bytes.subarray(4), (byte) => alphabet[byte % alphabet.length]).join("")}`;
}

export async function createDevqDeviceAuthorization(): Promise<{ deviceCode: string; userCode: string; expiresIn: number }> {
  await pool.query("DELETE FROM devq_device_authorizations WHERE expires_at <= now()");
  await pool.query("DELETE FROM devq_cli_tokens WHERE expires_at <= now() OR revoked_at IS NOT NULL");
  const deviceCode = randomBytes(32).toString("base64url");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = userCode();
    try {
      await pool.query(
        `INSERT INTO devq_device_authorizations (device_code_hash, user_code_hash, expires_at)
         VALUES ($1, $2, now() + ($3::int * interval '1 second'))`,
        [hash(deviceCode), hash(code), DEVICE_TTL_SECONDS],
      );
      return { deviceCode, userCode: code, expiresIn: DEVICE_TTL_SECONDS };
    } catch (error) {
      if (!(error && typeof error === "object" && "code" in error && error.code === "23505") || attempt === 4) throw error;
    }
  }
  throw new DevqError("Could not create a DevQ sign-in code. Try again.", 500);
}

export async function approveDevqDeviceAuthorization(rawCode: string, userId: string): Promise<void> {
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z2-9]{8}$/.test(normalized)) throw new DevqError("Enter the 8-character code shown by DevQ.", 400);
  const code = `${normalized.slice(0, 4)}-${normalized.slice(4)}`;
  const result = await pool.query(
    `UPDATE devq_device_authorizations d
        SET status = 'APPROVED', approved_user_id = $2
      WHERE d.user_code_hash = $1 AND d.status = 'PENDING' AND d.expires_at > now()
        AND EXISTS (SELECT 1 FROM users u WHERE u.id = $2 AND u.is_active = TRUE AND u.removed_at IS NULL)
      RETURNING d.device_code_hash`,
    [hash(code), userId],
  );
  if (!result.rowCount) throw new DevqError("That code expired or was already used. Restart DevQ share and try again.", 410);
}

export async function issueApprovedDevqToken(deviceCode: string): Promise<{ status: "PENDING" } | { status: "APPROVED"; accessToken: string }> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(deviceCode)) throw new DevqError("Invalid DevQ device code.", 400);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT status, approved_user_id FROM devq_device_authorizations
        WHERE device_code_hash = $1 AND expires_at > now() FOR UPDATE`,
      [hash(deviceCode)],
    );
    const row = result.rows[0];
    if (!row) throw new DevqError("DevQ sign-in expired. Run the share command again.", 410);
    if (row.status === "PENDING") {
      await client.query("COMMIT");
      return { status: "PENDING" };
    }
    if (row.status !== "APPROVED" || !row.approved_user_id) throw new DevqError("DevQ sign-in was denied or already completed.", 410);

    const accessToken = randomBytes(32).toString("base64url");
    await client.query(
      `INSERT INTO devq_cli_tokens (token_hash, user_id, expires_at)
       VALUES ($1, $2, now() + ($3::int * interval '1 hour'))`,
      [hash(accessToken), String(row.approved_user_id), CLI_TOKEN_TTL_HOURS],
    );
    await client.query("UPDATE devq_device_authorizations SET status = 'TOKEN_ISSUED' WHERE device_code_hash = $1", [hash(deviceCode)]);
    await client.query("COMMIT");
    return { status: "APPROVED", accessToken };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function authenticateDevqToken(rawToken: string): Promise<{ id: string; role: string; name: string }> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(rawToken)) throw new DevqError("Sign in to DevQ again and retry.", 401);
  const result = await pool.query(
    `UPDATE devq_cli_tokens t SET last_used_at = now()
       FROM users u
      WHERE t.token_hash = $1 AND t.user_id = u.id AND t.revoked_at IS NULL AND t.expires_at > now()
        AND u.is_active = TRUE AND u.removed_at IS NULL
      RETURNING u.id, u.role, u.name`,
    [hash(rawToken)],
  );
  const user = result.rows[0];
  if (!user) throw new DevqError("DevQ sign-in expired. Run the share command again.", 401);
  return { id: String(user.id), role: String(user.role), name: String(user.name ?? "") };
}

function normalizedRepository(value: string): string {
  const raw = value.trim();
  const ssh = raw.match(/^git@([^:]+):(.+)$/i);
  if (ssh) return `${ssh[1].toLowerCase()}/${ssh[2].replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "").toLowerCase()}`;
  try {
    const url = new URL(raw);
    return `${url.hostname.toLowerCase()}/${url.pathname.replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "").toLowerCase()}`;
  } catch {
    return "";
  }
}

export type DevqShareInput = {
  projectCode: string;
  moduleCode: string | null;
  assignmentId: number | null;
  assignmentKind: "PROJECT" | "MODULE" | null;
  status: "PASSED" | "FAILED";
  commandLabel: string;
  durationMs: number;
  branch: string;
  commitSha: string;
  repository: string;
  testsTotal: number | null;
  testsPassed: number | null;
  testsFailed: number | null;
  testsSkipped: number | null;
};

export async function recordDevqShare(user: { id: string; role: string; name: string }, input: DevqShareInput): Promise<{ runId: number; scope: "PROJECT" | "MODULE"; submittedForReview: boolean }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const projectResult = await client.query(
      `SELECT p.id, p.tech_lead_id, p.source_type, p.source_location
         FROM projects p
         JOIN organization_members om ON om.organization_id = p.organization_id
          AND om.user_id = $2 AND om.is_active = TRUE
        WHERE lower(p.code) = lower($1) AND p.is_active = TRUE
        ORDER BY p.id`,
      [input.projectCode, user.id],
    );
    if (projectResult.rows.length === 0) throw new DevqError("No active project with that code is available in your organization.", 404);
    if (projectResult.rows.length > 1) throw new DevqError("That project code matches more than one project. Ask the lead to make the project codes unique within your organization.", 409);
    const project = projectResult.rows[0];
    const projectId = Number(project.id);
    if (project.source_type === "GIT" && project.source_location && input.repository &&
        normalizedRepository(String(project.source_location)) !== normalizedRepository(input.repository)) {
      throw new DevqError("The Git remote in this folder does not match the project code you entered.", 409);
    }

    let moduleId: number | null = null;
    if (input.moduleCode) {
      const moduleResult = await client.query(
        `SELECT id FROM modules WHERE project_id = $1 AND lower(code) = lower($2) AND is_active = TRUE`,
        [projectId, input.moduleCode],
      );
      if (!moduleResult.rows[0]) throw new DevqError("That module code was not found under this project. Check both codes and try again.", 404);
      moduleId = Number(moduleResult.rows[0].id);
    }
    let scope: "PROJECT" | "MODULE" = moduleId === null ? "PROJECT" : "MODULE";

    const isLead = isTechLead(user.role) && String(project.tech_lead_id) === user.id;
    const isAdminUser = isAdmin(user.role);
    let workAssignmentId: number | null = null;
    let assignmentAssigneeId: string | null = null;
    if (input.assignmentId !== null) {
      if (!input.assignmentKind) throw new DevqError("Specify whether this is a project or module assignment.", 400);
      const workAssignment = input.assignmentKind === "PROJECT"
        ? await client.query(
            `SELECT id, NULL::bigint AS module_id, assignee_id, execution_mode, status
               FROM project_assignments WHERE id=$1 AND project_id=$2 AND is_active=TRUE FOR UPDATE`,
            [input.assignmentId, projectId],
          )
        : await client.query(
            `SELECT id, module_id, assignee_id, execution_mode, status
               FROM test_assignments WHERE id=$1 AND project_id=$2 AND is_active=TRUE FOR UPDATE`,
            [input.assignmentId, projectId],
          );
      const assignment = workAssignment.rows[0];
      if (!assignment) throw new DevqError("That active assignment was not found in this project.", 404);
      if (String(assignment.execution_mode) === "CI") throw new DevqError("This assignment is configured for GitHub Actions. Local DevQ sharing is disabled for it.", 409);
      assignmentAssigneeId = String(assignment.assignee_id);
      if (assignmentAssigneeId !== user.id && !isLead && !isAdminUser) throw new DevqError("You are not assigned to this work.", 403);
      const assignmentModuleId = assignment.module_id === null ? null : Number(assignment.module_id);
      if (input.assignmentKind === "PROJECT" && moduleId !== null) throw new DevqError("A project assignment must be shared at project level.", 409);
      if (input.assignmentKind === "MODULE" && (assignmentModuleId === null || assignmentModuleId !== moduleId)) {
        throw new DevqError("The module code does not match this assignment.", 409);
      }
      if (input.assignmentKind === "PROJECT") scope = "PROJECT";
      workAssignmentId = Number(assignment.id);
    }
    const accessAssignments = input.assignmentId === null ? await client.query(
      `SELECT id, scope, module_id, status FROM testing_assignments
        WHERE project_id = $1 AND tester_id = $2 AND is_active = TRUE
        ORDER BY updated_at DESC, id DESC`,
      [projectId, user.id],
    ) : { rows: [] as Record<string, unknown>[] };
    if (input.assignmentId === null && !isLead && !isAdminUser && accessAssignments.rows.length === 0) {
      throw new DevqError("You do not have an active testing assignment for this project.", 403);
    }

    const matchingAssignment = accessAssignments.rows.find((row) =>
      String(row.scope) === scope && (row.module_id === null ? moduleId === null : Number(row.module_id) === moduleId),
    );
    const testingAssignmentId = matchingAssignment ? Number(matchingAssignment.id) : null;
    const totals = input.testsTotal === null
      ? "Test counts were not available."
      : `${input.testsPassed} passed, ${input.testsFailed} failed, ${input.testsSkipped} skipped / ${input.testsTotal} total.`;
    const summary = `DevQ local share ${input.status.toLowerCase()}. ${totals}`;
    const startedAt = new Date(Date.now() - input.durationMs);
    const inserted = await client.query(
      `INSERT INTO test_runs
        (project_id, module_id, assignment_id, project_assignment_id, testing_assignment_id, source, status, trigger, triggered_by,
         started_at, finished_at, name, command_label, summary, external_source, external_run_id,
         external_actor, branch, commit_sha, minimum_gate_status, test_suite_status,
         tests_total, tests_passed, tests_failed, tests_skipped)
       VALUES ($1, $2, $3, $4, $5, 'AUTOMATED', $6, 'LOCAL', $7, $8, now(), $9, $10, $11,
         'testhub-local', $12, $13, $14, $15, 'SKIPPED', $16, $17, $18, $19, $20)
       RETURNING id`,
      [
        projectId, moduleId, input.assignmentKind === "MODULE" ? workAssignmentId : null,
        input.assignmentKind === "PROJECT" ? workAssignmentId : null, testingAssignmentId,
        input.status === "PASSED" ? "COMPLETED" : "FAILED", user.id,
        startedAt, `${scope === "MODULE" ? input.moduleCode : input.projectCode} DevQ local run`, input.commandLabel,
        summary, randomUUID(), user.name, input.branch, input.commitSha, input.status,
        input.testsTotal, input.testsPassed, input.testsFailed, input.testsSkipped,
      ],
    );
    const runId = Number(inserted.rows[0].id);
    const submittedForReview = workAssignmentId !== null || (testingAssignmentId !== null && user.role === roles.tester);
    if (workAssignmentId !== null) {
      const table = input.assignmentKind === "PROJECT" ? "project_assignments" : "test_assignments";
      await client.query(`UPDATE ${table} SET status='UNDER_REVIEW', updated_at=now() WHERE id=$1 AND is_active=TRUE`, [workAssignmentId]);
      await client.query(
        `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
         VALUES ($1, $2, $3, 'assignment.local_result_received', $4::jsonb)`,
        [user.id, input.assignmentKind === "PROJECT" ? "project_assignment" : "test_assignment", workAssignmentId,
          JSON.stringify({ runId, scope, moduleId, source: "DEVQ_LOCAL", status: input.status })],
      );
    }
    if (testingAssignmentId !== null && user.role === roles.tester) {
      const reportSummary = `DevQ local test result: ${input.status}. ${totals} Recorded as run #${runId}.`;
      await client.query(
        `INSERT INTO testing_assignment_submissions
          (assignment_id, submitted_by, summary, findings, report_url, branch, commit_sha)
         VALUES ($1, $2, $3, '', '', $4, $5)`,
        [testingAssignmentId, user.id, reportSummary, input.branch, input.commitSha],
      );
      await client.query(
        `UPDATE testing_assignments SET status = 'UNDER_REVIEW', updated_at = now() WHERE id = $1 AND is_active = TRUE`,
        [testingAssignmentId],
      );
      await client.query(
        `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
         VALUES ($1, 'testing_assignment', $2, 'testing_assignment.submitted', $3::jsonb)`,
        [user.id, testingAssignmentId, JSON.stringify({ runId, scope, moduleId, source: "DEVQ_LOCAL", status: input.status })],
      );
    }
    await client.query(
      `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
       VALUES ($1, 'project', $2, 'project.devq_result_shared', $3::jsonb)`,
      [user.id, projectId, JSON.stringify({ runId, scope, moduleId, status: input.status, assignmentId: workAssignmentId ?? testingAssignmentId })],
    );
    await client.query("COMMIT");
    return { runId, scope, submittedForReview };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export function isDevqShareAllowed(role: string): boolean {
  return role === roles.tester || role === roles.frontendEngineer || role === roles.backendEngineer || role === roles.designer || isTechLead(role) || isAdmin(role);
}
