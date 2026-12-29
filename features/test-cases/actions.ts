"use server";

import { revalidatePath } from "next/cache";
import { requireUser, requireTechLead } from "../../lib/auth/session";
import { isAdmin } from "../../config/auth";
import { canAccessModule } from "../../lib/data/access";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { createTestCase, getTestCaseById, updateTestCase, setTestCasePublished } from "../../lib/data/test-cases";
import {
  createManualExecution,
  getManualExecutionById,
  linkArtifactToManualExecution,
  updateManualExecution,
} from "../../lib/data/manual-executions";
import { saveArtifactFile } from "../../lib/data/artifacts";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import {
  parsePositiveId,
  parseOptionalId,
  readText,
  ValidationError,
} from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string };
  if (pg.code === "23503") return "The selected project, module, or related record was not found.";
  return "The request could not be completed.";
}

const allowedTestTypes = ["MANUAL", "AUTOMATED"] as const;
const allowedPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const allowedCaseStatuses = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
const allowedExecutionStatuses = ["DRAFT", "PASS", "FAIL", "BLOCKED", "SKIPPED"] as const;

function parseEnumValue<T extends string>(value: unknown, allowed: readonly T[], name: string): T {
  const raw = String(value ?? "").trim().toUpperCase();
  if (!allowed.includes(raw as T)) throw new ValidationError(`${name} is invalid.`);
  return raw as T;
}

function parseSteps(formData: FormData) {
  const actions = formData.getAll("stepAction").map((v) => String(v).trim());
  const expected = formData.getAll("stepExpected").map((v) => String(v).trim());
  const count = Math.max(actions.length, expected.length);
  const steps: { stepOrder: number; action: string; expectedResult: string }[] = [];
  for (let i = 0; i < count; i++) {
    const action = (actions[i] ?? "").trim();
    const exp = (expected[i] ?? "").trim();
    if (!action && !exp) continue;
    if (!action) throw new ValidationError(`Step ${steps.length + 1} action is required.`);
    if (action.length > 2000 || exp.length > 2000) throw new ValidationError("Step text is too long.");
    steps.push({ stepOrder: steps.length + 1, action, expectedResult: exp });
  }
  return steps;
}

async function assertModuleInProject(projectId: number, moduleId: number) {
  const result = await pool.query(
    "SELECT id FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE",
    [moduleId, projectId],
  );
  if ((result.rowCount ?? 0) === 0) throw new ValidationError("Selected module does not belong to this project.");
}

export async function createTestCaseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (isAdmin(user.role)) return actionFailure("Admin access is read-only for test work.");
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const moduleId = parsePositiveId(formData.get("moduleId"), "moduleId");
    const title = readText(formData, "title", { required: true, max: 200 });
    const description = readText(formData, "description", { max: 5000 });
    const preconditions = readText(formData, "preconditions", { max: 5000 });
    const expectedResult = readText(formData, "expectedResult", { max: 5000 });
    const testType = parseEnumValue(formData.get("testType"), allowedTestTypes, "testType");
    const priority = parseEnumValue(formData.get("priority"), allowedPriorities, "priority");
    const severity = parseEnumValue(formData.get("severity"), allowedPriorities, "severity");
    const status = parseEnumValue(formData.get("status"), allowedCaseStatuses, "status");
    const ownerId = parseOptionalId(formData.get("ownerId"), "ownerId");
    const steps = parseSteps(formData);

    await assertModuleInProject(projectId, moduleId);
    const allowed = await canAccessModule(user, { moduleId, projectId });
    if (!allowed) return actionFailure("You do not have access to this module.");

    const caseId = await createTestCase({
      projectId, moduleId, title, description, preconditions, expectedResult,
      testType, priority, severity, status, ownerId, steps, createdBy: user.id,
    });

    await recordActivity(pool, {
      actorId: user.id,
      entityType: "test_case",
      entityId: caseId,
      action: "test_case.created",
      details: { projectId, moduleId, testType, title },
    });

    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/test-cases");
    return actionSuccess("Test case created.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function updateTestCaseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (isAdmin(user.role)) return actionFailure("Admin access is read-only for test work.");
    const caseId = parsePositiveId(formData.get("caseId"), "caseId");
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const moduleId = parsePositiveId(formData.get("moduleId"), "moduleId");
    const title = readText(formData, "title", { required: true, max: 200 });
    const description = readText(formData, "description", { max: 5000 });
    const preconditions = readText(formData, "preconditions", { max: 5000 });
    const expectedResult = readText(formData, "expectedResult", { max: 5000 });
    const testType = parseEnumValue(formData.get("testType"), allowedTestTypes, "testType");
    const priority = parseEnumValue(formData.get("priority"), allowedPriorities, "priority");
    const severity = parseEnumValue(formData.get("severity"), allowedPriorities, "severity");
    const status = parseEnumValue(formData.get("status"), allowedCaseStatuses, "status");
    const ownerId = parseOptionalId(formData.get("ownerId"), "ownerId");
    const steps = parseSteps(formData);

    const existing = await getTestCaseById(user, caseId);
    if (!existing) return actionFailure("Test case not found.");

    await assertModuleInProject(projectId, moduleId);
    const allowed = await canAccessModule(user, { moduleId, projectId });
    if (!allowed) return actionFailure("You do not have access to this module.");

    const ok = await updateTestCase(caseId, {
      projectId, moduleId, title, description, preconditions, expectedResult,
      testType, priority, severity, status, ownerId, steps,
    });
    if (!ok) return actionFailure("Test case not found.");

    await recordActivity(pool, {
      actorId: user.id,
      entityType: "test_case",
      entityId: caseId,
      action: "test_case.updated",
      details: { projectId, moduleId, status },
    });

    revalidatePath(`/projects/${projectId}`);
    revalidatePath(`/test-cases/${caseId}`);
    revalidatePath("/test-cases");
    return actionSuccess("Test case updated.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function setTestCasePublishedAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const caseId = parsePositiveId(formData.get("caseId"), "caseId");
    const published = String(formData.get("published") ?? "") === "true";
    const testCase = await getTestCaseById(admin, caseId);
    if (!testCase) return actionFailure("Test case not found.");
    await setTestCasePublished({ caseId, published, publishedBy: admin.id });
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_case",
      entityId: caseId,
      action: published ? "test_case.published" : "test_case.unpublished",
      details: {},
    });
    revalidatePath("/test-cases");
    revalidatePath(`/test-cases/${caseId}`);
    revalidatePath(`/projects/${testCase.projectId}`);
    return actionSuccess(published ? "Test case published to your organization." : "Test case publication removed.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function saveManualExecutionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    if (isAdmin(user.role)) return actionFailure("Admin access is read-only for test work.");
    const caseId = parsePositiveId(formData.get("caseId"), "caseId");
    const executionIdRaw = String(formData.get("executionId") ?? "").trim();
    const executionId = executionIdRaw ? parsePositiveId(executionIdRaw, "executionId") : null;
    const status = parseEnumValue(formData.get("status"), allowedExecutionStatuses, "status");
    const expectedResult = readText(formData, "expectedResult", { max: 5000 });
    const actualResult = readText(formData, "actualResult", { max: 5000 });
    const comments = readText(formData, "comments", { max: 5000 });
    const isFinal = String(formData.get("isFinal") ?? "") === "true";

    const testCase = await getTestCaseById(user, caseId);
    if (!testCase) return actionFailure("Test case not found.");
    const allowed = await canAccessModule(user, { moduleId: testCase.moduleId, projectId: testCase.projectId });
    if (!allowed) return actionFailure("You do not have access to this test case.");

    if (isFinal && status === "DRAFT") {
      return actionFailure("Final execution must have a real result status.");
    }
    if (isFinal && !actualResult) {
      return actionFailure("Actual result is required when finalizing an execution.");
    }

    let savedId: number;
    if (executionId) {
      const existing = await getManualExecutionById(user, executionId);
      if (!existing || existing.testerId !== user.id) return actionFailure("Execution not found.");
      if (existing.testCaseId !== caseId) return actionFailure("Execution does not belong to this test case.");
      const ok = await updateManualExecution({
        executionId,
        testerId: user.id,
        status,
        expectedResult,
        actualResult,
        comments,
        isFinal,
      });
      if (!ok) return actionFailure("Execution not found.");
      savedId = executionId;
    } else {
      savedId = await createManualExecution({
        testCaseId: caseId,
        projectId: testCase.projectId,
        moduleId: testCase.moduleId,
        testerId: user.id,
        status,
        expectedResult: expectedResult || testCase.expectedResult,
        actualResult,
        comments,
        isFinal,
      });
    }

    const files = formData.getAll("evidence").filter((v): v is File => v instanceof File && v.size > 0);
    for (const file of files) {
      const bytes = Buffer.from(await file.arrayBuffer());
      const artifact = await saveArtifactFile({
        originalName: file.name || "evidence",
        mimeType: file.type || "application/octet-stream",
        bytes,
        uploadedBy: user.id,
      });
      await linkArtifactToManualExecution(savedId, artifact.id);
    }

    await recordActivity(pool, {
      actorId: user.id,
      entityType: "manual_test_execution",
      entityId: savedId,
      action: executionId ? "manual_execution.updated" : "manual_execution.created",
      details: { caseId, status, isFinal, source: "manual" },
    });

    revalidatePath(`/test-cases/${caseId}`);
    revalidatePath(`/projects/${testCase.projectId}`);
    return actionSuccess(isFinal ? "Execution saved as final." : "Draft execution saved.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
