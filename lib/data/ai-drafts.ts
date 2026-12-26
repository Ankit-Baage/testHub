import "server-only";

import type { PoolClient } from "pg";
import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";
import { ValidationError } from "../validation";
import { recordActivity } from "./activity";
import type {
  AiDraftStatus,
  AiDraftSuggestion,
  AiProjectContext,
  VerifiedCaseStep,
} from "../ai/types";

type Db = Pick<PoolClient, "query">;

export type AiDraftEventRow = {
  id: number;
  action: "draft.generated" | "draft.edited" | "draft.approved" | "draft.rejected";
  actorId: string;
  actorName: string;
  details: Record<string, unknown>;
  createdAt: Date;
};

export type AiDraftRow = {
  id: number;
  projectId: number;
  projectName: string;
  moduleId: number | null;
  moduleName: string;
  moduleCode: string;
  title: string;
  description: string;
  preconditions: string;
  expectedResult: string;
  steps: VerifiedCaseStep[];
  testType: string;
  priority: string;
  severity: string;
  status: AiDraftStatus;
  focus: string;
  verifiedContext: AiProjectContext;
  aiSuggestions: AiDraftSuggestion[];
  model: string;
  promptDigest: string;
  createdBy: string;
  createdByName: string;
  editedBy: string | null;
  editedAt: Date | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  reviewNote: string;
  approvedTestCaseId: number | null;
  createdAt: Date;
  updatedAt: Date;
};

function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }
  return value as T;
}

function emptyContext(): AiProjectContext {
  return {
    generatedAt: "",
    project: { id: 0, name: "", code: "", description: "" },
    modules: [],
    existingCases: [],
    truncated: false,
  };
}

function mapDraft(row: Record<string, unknown>): AiDraftRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    moduleId: row.module_id === null ? null : Number(row.module_id),
    moduleName: String(row.module_name ?? ""),
    moduleCode: String(row.module_code ?? ""),
    title: String(row.title),
    description: String(row.description ?? ""),
    preconditions: String(row.preconditions ?? ""),
    expectedResult: String(row.expected_result ?? ""),
    steps: parseJson<VerifiedCaseStep[]>(row.steps, []),
    testType: String(row.test_type),
    priority: String(row.priority),
    severity: String(row.severity),
    status: String(row.status) as AiDraftStatus,
    focus: String(row.focus ?? ""),
    verifiedContext: parseJson<AiProjectContext>(row.verified_context, emptyContext()),
    aiSuggestions: parseJson<AiDraftSuggestion[]>(row.ai_suggestions, []),
    model: String(row.model ?? ""),
    promptDigest: String(row.prompt_digest ?? ""),
    createdBy: String(row.created_by),
    createdByName: String(row.created_by_name ?? ""),
    editedBy: row.edited_by === null ? null : String(row.edited_by),
    editedAt: (row.edited_at as Date | null) ?? null,
    reviewedBy: row.reviewed_by === null ? null : String(row.reviewed_by),
    reviewedAt: (row.reviewed_at as Date | null) ?? null,
    reviewNote: String(row.review_note ?? ""),
    approvedTestCaseId: row.approved_test_case_id === null ? null : Number(row.approved_test_case_id),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

const draftSelect = `
  SELECT d.*, p.name AS project_name, m.name AS module_name, m.code AS module_code,
         u.name AS created_by_name
    FROM ai_test_case_drafts d
    JOIN projects p ON p.id = d.project_id
    LEFT JOIN modules m ON m.id = d.module_id
    JOIN users u ON u.id = d.created_by`;

function visibleWhere(user: AccessUser, params: unknown[]): string {
  if (isAdmin(user.role)) return "WHERE TRUE";
  params.push(user.id);
  const u = `$${params.length}`;
  return `WHERE (
    d.created_by = ${u}
    OR EXISTS (
      SELECT 1 FROM project_assignments pa
       WHERE pa.project_id = d.project_id AND pa.assignee_id = ${u} AND pa.is_active = TRUE
    )
    OR EXISTS (
      SELECT 1 FROM test_assignments ta
       WHERE ta.project_id = d.project_id AND ta.assignee_id = ${u} AND ta.is_active = TRUE
    )
  )`;
}

export async function listAiDraftsForUser(
  user: AccessUser,
  filters?: { projectId?: number; status?: AiDraftStatus },
): Promise<AiDraftRow[]> {
  const params: unknown[] = [];
  let where = visibleWhere(user, params);
  if (filters?.projectId) {
    params.push(filters.projectId);
    where += ` AND d.project_id = $${params.length}`;
  }
  if (filters?.status) {
    params.push(filters.status);
    where += ` AND d.status = $${params.length}`;
  }
  const result = await pool.query(
    `${draftSelect} ${where} ORDER BY d.created_at DESC, d.id DESC LIMIT 100`,
    params,
  );
  return result.rows.map(mapDraft);
}

export async function getAiDraftByIdForUser(
  user: AccessUser,
  id: number,
): Promise<AiDraftRow | null> {
  const params: unknown[] = [];
  let where = visibleWhere(user, params);
  params.push(id);
  where += ` AND d.id = $${params.length}`;
  const result = await pool.query(`${draftSelect} ${where}`, params);
  const row = result.rows[0];
  return row ? mapDraft(row) : null;
}

async function recordEvent(
  db: Db,
  input: {
    draftId: number;
    actorId: string;
    action: AiDraftEventRow["action"];
    details?: Record<string, unknown>;
  },
) {
  await db.query(
    `INSERT INTO ai_draft_events (draft_id, actor_id, action, details)
     VALUES ($1,$2,$3,$4::jsonb)`,
    [input.draftId, input.actorId, input.action, JSON.stringify(input.details ?? {})],
  );
  await recordActivity(db, {
    actorId: input.actorId,
    entityType: "ai_test_case_draft",
    entityId: input.draftId,
    action: input.action,
    details: input.details ?? {},
  });
}

export async function createAiDrafts(input: {
  projectId: number;
  moduleId: number;
  drafts: AiDraftSuggestion[];
  focus: string;
  verifiedContext: AiProjectContext;
  model: string;
  promptDigest: string;
  createdBy: string;
}): Promise<number[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ids: number[] = [];
    for (const draft of input.drafts) {
      const result = await client.query(
        `INSERT INTO ai_test_case_drafts
          (project_id, module_id, title, description, preconditions, expected_result,
           steps, test_type, priority, severity, focus, verified_context,
           ai_suggestions, model, prompt_digest, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16)
         RETURNING id`,
        [
          input.projectId,
          input.moduleId,
          draft.title,
          draft.description,
          draft.preconditions,
          draft.expectedResult,
          JSON.stringify(draft.steps),
          draft.testType,
          draft.priority,
          draft.severity,
          input.focus,
          JSON.stringify(input.verifiedContext),
          JSON.stringify(input.drafts),
          input.model,
          input.promptDigest,
          input.createdBy,
        ],
      );
      const id = Number(result.rows[0].id);
      ids.push(id);
      await recordEvent(client, {
        draftId: id,
        actorId: input.createdBy,
        action: "draft.generated",
        details: { model: input.model, projectId: input.projectId, moduleId: input.moduleId },
      });
    }
    await client.query("COMMIT");
    return ids;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function updateAiDraft(
  draftId: number,
  input: {
    moduleId: number;
    title: string;
    description: string;
    preconditions: string;
    expectedResult: string;
    steps: VerifiedCaseStep[];
    testType: string;
    priority: string;
    severity: string;
  },
  editor: { id: string; isAdmin: boolean },
): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      `SELECT status, created_by FROM ai_test_case_drafts WHERE id = $1 FOR UPDATE`,
      [draftId],
    );
    const row = current.rows[0] as Record<string, unknown> | undefined;
    if (!row) {
      await client.query("ROLLBACK");
      return false;
    }
    if (!["GENERATED", "EDITED"].includes(String(row.status))) {
      throw new ValidationError("Only generated or edited drafts can be changed.");
    }
    if (!editor.isAdmin && String(row.created_by) !== editor.id) {
      throw new ValidationError("You can only edit your own drafts.");
    }

    await client.query(
      `UPDATE ai_test_case_drafts
          SET module_id=$2, title=$3, description=$4, preconditions=$5, expected_result=$6,
              steps=$7::jsonb, test_type=$8, priority=$9, severity=$10,
              status='EDITED', edited_by=$11, edited_at=now(), updated_at=now()
        WHERE id=$1`,
      [
        draftId,
        input.moduleId,
        input.title,
        input.description,
        input.preconditions,
        input.expectedResult,
        JSON.stringify(input.steps),
        input.testType,
        input.priority,
        input.severity,
        editor.id,
      ],
    );
    await recordEvent(client, {
      draftId,
      actorId: editor.id,
      action: "draft.edited",
      details: { moduleId: input.moduleId, title: input.title },
    });
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export type AiApprovalResult =
  | { ok: true; caseId: number }
  | { ok: false; reason: "not_found" | "invalid_status" };

/** Approval creates a NEW case; it never updates an existing test case. */
export async function approveAiDraft(
  draftId: number,
  adminId: string,
): Promise<AiApprovalResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      `SELECT * FROM ai_test_case_drafts WHERE id = $1 FOR UPDATE`,
      [draftId],
    );
    const row = current.rows[0] as Record<string, unknown> | undefined;
    if (!row) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "not_found" };
    }
    if (!["GENERATED", "EDITED"].includes(String(row.status))) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "invalid_status" };
    }
    if (row.module_id === null || row.module_id === undefined) {
      throw new ValidationError("Select a module before approving this draft.");
    }

    const steps = parseJson<VerifiedCaseStep[]>(row.steps, []);
    const created = await client.query(
      `INSERT INTO test_cases
        (project_id, module_id, title, description, preconditions, expected_result,
         test_type, priority, severity, status, approval_status, created_by, owner_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'ACTIVE','APPROVED',$10,$10)
       RETURNING id`,
      [
        row.project_id,
        row.module_id,
        row.title,
        row.description,
        row.preconditions,
        row.expected_result,
        row.test_type,
        row.priority,
        row.severity,
        row.created_by,
      ],
    );
    const caseId = Number(created.rows[0].id);
    for (const [index, step] of steps.entries()) {
      await client.query(
        `INSERT INTO test_steps (test_case_id, step_order, action, expected_result)
         VALUES ($1,$2,$3,$4)`,
        [caseId, index + 1, step.action, step.expectedResult],
      );
    }

    await client.query(
      `UPDATE ai_test_case_drafts
          SET status='APPROVED', reviewed_by=$2, reviewed_at=now(),
              approved_test_case_id=$3, updated_at=now()
        WHERE id=$1`,
      [draftId, adminId, caseId],
    );
    await recordEvent(client, {
      draftId,
      actorId: adminId,
      action: "draft.approved",
      details: { caseId, title: String(row.title) },
    });
    await client.query("COMMIT");
    return { ok: true, caseId };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function rejectAiDraft(
  draftId: number,
  adminId: string,
  note: string,
): Promise<boolean> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      `SELECT status FROM ai_test_case_drafts WHERE id = $1 FOR UPDATE`,
      [draftId],
    );
    const row = current.rows[0] as Record<string, unknown> | undefined;
    if (!row || !["GENERATED", "EDITED"].includes(String(row.status))) {
      await client.query("ROLLBACK");
      return false;
    }

    await client.query(
      `UPDATE ai_test_case_drafts
          SET status='REJECTED', reviewed_by=$2, reviewed_at=now(),
              review_note=$3, updated_at=now()
        WHERE id=$1`,
      [draftId, adminId, note],
    );
    await recordEvent(client, {
      draftId,
      actorId: adminId,
      action: "draft.rejected",
      details: { note },
    });
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function listAiDraftEventsForUser(
  user: AccessUser,
  draftId: number,
): Promise<AiDraftEventRow[]> {
  const draft = await getAiDraftByIdForUser(user, draftId);
  if (!draft) return [];
  const result = await pool.query(
    `SELECT e.id, e.action, e.actor_id, u.name AS actor_name, e.details, e.created_at
       FROM ai_draft_events e
       JOIN users u ON u.id = e.actor_id
      WHERE e.draft_id = $1
      ORDER BY e.created_at ASC, e.id ASC`,
    [draftId],
  );
  return result.rows.map((row: Record<string, unknown>) => ({
    id: Number(row.id),
    action: String(row.action) as AiDraftEventRow["action"],
    actorId: String(row.actor_id),
    actorName: String(row.actor_name),
    details: parseJson<Record<string, unknown>>(row.details, {}),
    createdAt: row.created_at as Date,
  }));
}
