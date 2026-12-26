"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "../../config/auth";
import { requireAdmin, requireUser } from "../../lib/auth/session";
import { canAccessModule } from "../../lib/data/access";
import {
  approveAiDraft,
  getAiDraftByIdForUser,
  rejectAiDraft,
  updateAiDraft,
} from "../../lib/data/ai-drafts";
import { generateDraftsForUser } from "../../lib/ai/service";
import { pool } from "../../lib/db";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parsePositiveId, readText, ValidationError } from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  return "The request could not be completed.";
}

const priorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const testTypes = ["MANUAL", "AUTOMATED"] as const;

function parseChoice<T extends string>(value: unknown, allowed: readonly T[], name: string): T {
  const raw = String(value ?? "").trim().toUpperCase();
  if (!allowed.includes(raw as T)) throw new ValidationError(`${name} is invalid.`);
  return raw as T;
}

function parseSteps(formData: FormData) {
  const actions = formData.getAll("stepAction").map((v) => String(v).trim());
  const expected = formData.getAll("stepExpected").map((v) => String(v).trim());
  const count = Math.max(actions.length, expected.length);
  const steps: { action: string; expectedResult: string }[] = [];
  for (let i = 0; i < count; i++) {
    const action = actions[i] ?? "";
    const result = expected[i] ?? "";
    if (!action && !result) continue;
    if (!action) throw new ValidationError(`Step ${steps.length + 1} action is required.`);
    if (action.length > 2000 || result.length > 2000) {
      throw new ValidationError("Step text is too long.");
    }
    steps.push({ action, expectedResult: result });
  }
  if (steps.length === 0) throw new ValidationError("At least one step is required.");
  return steps;
}

async function assertModuleInProject(projectId: number, moduleId: number) {
  const result = await pool.query(
    "SELECT id FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE",
    [moduleId, projectId],
  );
  if ((result.rowCount ?? 0) === 0) {
    throw new ValidationError("Selected module does not belong to this project.");
  }
}

export async function generateAiDraftAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const ids = await generateDraftsForUser(user, {
      projectId: formData.get("projectId"),
      focus: formData.get("focus"),
      maxDrafts: formData.get("maxDrafts"),
    });
    revalidatePath("/ai-drafts");
    return actionSuccess(`Generated ${ids.length} draft(s). No test case was created or executed.`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function updateAiDraftAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const user = await requireUser();
    const draftId = parsePositiveId(formData.get("draftId"), "draftId");
    const draft = await getAiDraftByIdForUser(user, draftId);
    if (!draft) return actionFailure("Draft not found.");

    const moduleId = parsePositiveId(formData.get("moduleId"), "moduleId");
    const steps = parseSteps(formData);
    await assertModuleInProject(draft.projectId, moduleId);
    const allowed = await canAccessModule(user, { moduleId, projectId: draft.projectId });
    if (!allowed) return actionFailure("You do not have access to this module.");

    const ok = await updateAiDraft(
      draftId,
      {
        moduleId,
        title: readText(formData, "title", { required: true, max: 200 }),
        description: readText(formData, "description", { max: 5000 }),
        preconditions: readText(formData, "preconditions", { max: 5000 }),
        expectedResult: readText(formData, "expectedResult", { max: 5000 }),
        steps,
        testType: parseChoice(formData.get("testType"), testTypes, "testType"),
        priority: parseChoice(formData.get("priority"), priorities, "priority"),
        severity: parseChoice(formData.get("severity"), priorities, "severity"),
      },
      { id: user.id, isAdmin: isAdmin(user.role) },
    );
    if (!ok) return actionFailure("Draft not found.");

    revalidatePath("/ai-drafts");
    revalidatePath(`/ai-drafts/${draftId}`);
    return actionSuccess("Draft edited. It is still inactive until approved.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function approveAiDraftAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const draftId = parsePositiveId(formData.get("draftId"), "draftId");
    const draft = await getAiDraftByIdForUser(admin, draftId);
    if (!draft) return actionFailure("Draft not found.");

    const result = await approveAiDraft(draftId, admin.id);
    if (!result.ok) {
      return actionFailure(result.reason === "invalid_status" ? "Draft is no longer pending." : "Draft not found.");
    }

    revalidatePath("/ai-drafts");
    revalidatePath(`/ai-drafts/${draftId}`);
    revalidatePath("/test-cases");
    revalidatePath(`/test-cases/${result.caseId}`);
    revalidatePath(`/projects/${draft.projectId}`);
    return actionSuccess(`Approved. New test case #${result.caseId} was created; no existing case was changed and no test was run.`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function rejectAiDraftAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const draftId = parsePositiveId(formData.get("draftId"), "draftId");
    const note = readText(formData, "note", { max: 500 });

    const ok = await rejectAiDraft(draftId, admin.id, note);
    if (!ok) return actionFailure("Draft is no longer pending.");

    revalidatePath("/ai-drafts");
    revalidatePath(`/ai-drafts/${draftId}`);
    return actionSuccess("Draft rejected. No test case was created.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
