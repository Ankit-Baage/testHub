import "server-only";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { isTechLead, roles } from "../../config/auth";
import { pool } from "../db";

const TOKEN_TTL_MINUTES = 120;

export class LocalRunError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "LocalRunError";
  }
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function issueLocalRunToken(input: {
  assignmentId: number;
  userId: string;
  role: string;
}): Promise<{ token: string; expiresAt: Date; testPath: string }> {
  const assignment = await pool.query(
    `SELECT a.id, a.tester_id, a.status, p.tech_lead_id, a.scope, m.code AS module_code
       FROM testing_assignments a
       JOIN projects p ON p.id = a.project_id AND p.is_active = TRUE
       LEFT JOIN modules m ON m.id = a.module_id AND m.project_id = p.id
       JOIN users requester ON requester.id = $2 AND requester.is_active = TRUE
         AND requester.removed_at IS NULL AND requester.role = $3
      WHERE a.id = $1 AND a.is_active = TRUE`,
    [input.assignmentId, input.userId, input.role],
  );
  const row = assignment.rows[0];
  if (!row || String(row.status) === "APPROVED") {
    throw new LocalRunError("This active testing assignment is not available for a local run.", 404);
  }

  const isAssignedTester = input.role === roles.tester && String(row.tester_id) === input.userId;
  const isOwningLead = isTechLead(input.role) && String(row.tech_lead_id) === input.userId;
  if (!isAssignedTester && !isOwningLead) {
    throw new LocalRunError("You do not have access to run this testing assignment.", 403);
  }

  const token = randomBytes(32).toString("base64url");
  await pool.query(
    `DELETE FROM local_runner_tokens
      WHERE expires_at <= now() OR consumed_at IS NOT NULL
         OR (testing_assignment_id = $1 AND user_id = $2)`,
    [input.assignmentId, input.userId],
  );
  const result = await pool.query(
    `INSERT INTO local_runner_tokens (token_hash, testing_assignment_id, user_id, expires_at)
     VALUES ($1, $2, $3, now() + ($4::int * interval '1 minute'))
     RETURNING expires_at`,
    [tokenHash(token), input.assignmentId, input.userId, TOKEN_TTL_MINUTES],
  );
  const moduleCode = String(row.module_code ?? "").toLowerCase();
  const safeModuleCode = /^[a-z0-9_-]{1,64}$/.test(moduleCode) ? moduleCode : "";
  return {
    token,
    expiresAt: result.rows[0].expires_at as Date,
    testPath: String(row.scope) === "MODULE" && safeModuleCode ? `tests/${safeModuleCode}` : "",
  };
}

export type LocalRunInput = {
  status: "PASSED" | "FAILED";
  commandLabel: string;
  durationMs: number;
  branch: string;
  commitSha: string;
  testsTotal: number | null;
  testsPassed: number | null;
  testsFailed: number | null;
  testsSkipped: number | null;
};

export async function recordLocalRun(token: string, input: LocalRunInput): Promise<{ runId: number }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const tokenResult = await client.query(
      `SELECT t.testing_assignment_id, t.user_id, a.project_id, a.module_id, a.tester_id,
              a.status AS assignment_status, a.branch_name, p.tech_lead_id, u.name AS user_name, u.role
         FROM local_runner_tokens t
         JOIN testing_assignments a ON a.id = t.testing_assignment_id AND a.is_active = TRUE
         JOIN projects p ON p.id = a.project_id AND p.is_active = TRUE
         JOIN users u ON u.id = t.user_id AND u.is_active = TRUE AND u.removed_at IS NULL
        WHERE t.token_hash = $1 AND t.expires_at > now() AND t.consumed_at IS NULL
        FOR UPDATE OF t, a`,
      [tokenHash(token)],
    );
    const row = tokenResult.rows[0];
    if (!row) throw new LocalRunError("This local-run link has expired or has already been used. Open the assignment and create a new one.", 401);

    if (String(row.assignment_status) === "APPROVED") {
      throw new LocalRunError("This assignment is already approved and cannot accept another local run.", 409);
    }
    const userId = String(row.user_id);
    const isAssignedTester = String(row.role) === roles.tester && String(row.tester_id) === userId;
    const isOwningLead = isTechLead(String(row.role)) && String(row.tech_lead_id) === userId;
    if (!isAssignedTester && !isOwningLead) {
      throw new LocalRunError("This user no longer has access to the assignment.", 403);
    }

    const totals = input.testsTotal === null ? "Test counts were not available." :
      `${input.testsPassed} passed, ${input.testsFailed} failed, ${input.testsSkipped} skipped / ${input.testsTotal} total.`;
    const statusLabel = input.status === "PASSED" ? "passed" : "failed";
    const summary = `Local test run ${statusLabel}. ${totals}`.slice(0, 2000);
    const externalId = randomUUID();
    const inserted = await client.query(
      `INSERT INTO test_runs
        (project_id, module_id, testing_assignment_id, source, status, trigger, triggered_by,
         started_at, finished_at, name, command_label, summary, external_source, external_run_id,
         external_actor, branch, commit_sha, minimum_gate_status, test_suite_status,
         tests_total, tests_passed, tests_failed, tests_skipped)
       VALUES ($1, $2, $3, 'AUTOMATED', $4, 'LOCAL', $5,
         now() - ($6::int * interval '1 millisecond'), now(), 'Local testing assignment run', $7, $8,
         'testhub-local', $9, $10, $11, $12, 'SKIPPED', $17,
         $13, $14, $15, $16)
       RETURNING id`,
      [
        Number(row.project_id), row.module_id === null ? null : Number(row.module_id),
        Number(row.testing_assignment_id), input.status === "PASSED" ? "COMPLETED" : "FAILED",
        userId, input.durationMs, input.commandLabel, summary, externalId, String(row.user_name ?? ""),
        input.branch, input.commitSha, input.testsTotal, input.testsPassed, input.testsFailed, input.testsSkipped, input.status,
      ],
    );
    const runId = Number(inserted.rows[0].id);
    await client.query(`UPDATE local_runner_tokens SET consumed_at = now() WHERE token_hash = $1`, [tokenHash(token)]);
    if (isAssignedTester && ["ASSIGNED", "CHANGES_REQUESTED"].includes(String(row.assignment_status))) {
      await client.query(
        `UPDATE testing_assignments SET status = 'IN_PROGRESS', updated_at = now()
          WHERE id = $1 AND is_active = TRUE AND status IN ('ASSIGNED','CHANGES_REQUESTED')`,
        [Number(row.testing_assignment_id)],
      );
    }
    await client.query(
      `INSERT INTO activity_log (actor_id, entity_type, entity_id, action, details)
       VALUES ($1, 'testing_assignment', $2, 'testing_assignment.local_run', $3::jsonb)`,
      [userId, Number(row.testing_assignment_id), JSON.stringify({ runId, status: input.status, branch: input.branch, commitSha: input.commitSha })],
    );
    await client.query("COMMIT");
    return { runId };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
