"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead } from "../../lib/auth/session";
import { isTechLead } from "../../config/auth";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import {
  deactivateModuleAssignment,
  deactivateProjectAssignment,
  getModuleAssignmentById,
  getProjectAssignmentById,
  updateModuleAssignmentStatus,
  updateProjectAssignmentStatus,
  upsertModuleAssignment,
  upsertProjectAssignment,
} from "../../lib/data/assignments";
import { assignmentStatuses } from "../../lib/data/types";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import {
  parseDueDate,
  parseEnum,
  parsePositiveId,
  readText,
  ValidationError,
} from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string };
  if (pg.code === "23503") return "The selected project, module, or tester was not found.";
  return "The request could not be completed.";
}

async function assertTeamMember(userId: number, actor: { id: string; role: string }) {
  const leadRestriction = isTechLead(actor.role) ? "AND team_lead_id = $2" : "";
  const params = isTechLead(actor.role) ? [userId, actor.id] : [userId];
  const result = await pool.query(
    `SELECT id FROM users
      WHERE id = $1 AND role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')
        AND is_active = TRUE ${leadRestriction}`,
    params,
  );
  if (result.rowCount === 0) throw new ValidationError("Select an active member of your team.");
}

async function assertProject(projectId: number, actor: { id: string; role: string }) {
  const leadRestriction = isTechLead(actor.role) ? "AND tech_lead_id = $2" : "";
  const params = isTechLead(actor.role) ? [projectId, actor.id] : [projectId];
  const result = await pool.query(
    `SELECT id FROM projects WHERE id = $1 AND is_active = TRUE ${leadRestriction}`,
    params,
  );
  if (result.rowCount === 0) throw new ValidationError("Project not found.");
}

async function assertModule(projectId: number, moduleId: number) {
  const result = await pool.query(
    "SELECT id FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE",
    [moduleId, projectId],
  );
  if (result.rowCount === 0) throw new ValidationError("Module not found in this project.");
}

function revalidateForProject(projectId: number, assigneeId?: number | string) {
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/team");
  revalidatePath("/my-dashboard");
  if (assigneeId !== undefined) revalidatePath(`/team/${assigneeId}`);
}

export async function assignProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const assigneeId = parsePositiveId(formData.get("assigneeId"), "assigneeId");
    const status = parseEnum(formData.get("status"), assignmentStatuses, "status");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const note = readText(formData, "note", { max: 2000 });

    await assertProject(projectId, admin);
    await assertTeamMember(assigneeId, admin);

    const id = await upsertProjectAssignment({
      projectId,
      assigneeId,
      assignedBy: Number(admin.id),
      status,
      dueDate,
      note,
    });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "project_assignment",
      entityId: id,
      action: "project_assignment.saved",
      details: { projectId, assigneeId, status, dueDate },
    });

    revalidateForProject(projectId, assigneeId);
    return actionSuccess("Project assignment saved.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function assignModuleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const moduleId = parsePositiveId(formData.get("moduleId"), "moduleId");
    const assigneeId = parsePositiveId(formData.get("assigneeId"), "assigneeId");
    const status = parseEnum(formData.get("status"), assignmentStatuses, "status");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const note = readText(formData, "note", { max: 2000 });

    await assertProject(projectId, admin);
    await assertModule(projectId, moduleId);
    await assertTeamMember(assigneeId, admin);

    const id = await upsertModuleAssignment({
      projectId,
      moduleId,
      assigneeId,
      assignedBy: Number(admin.id),
      status,
      dueDate,
      note,
    });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_assignment",
      entityId: id,
      action: "module_assignment.saved",
      details: { projectId, moduleId, assigneeId, status, dueDate },
    });

    revalidateForProject(projectId, assigneeId);
    return actionSuccess("Module assignment saved.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function updateProjectAssignmentStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const status = parseEnum(formData.get("status"), assignmentStatuses, "status");

    const existing = await getProjectAssignmentById(assignmentId);
    if (!existing) return actionFailure("Assignment not found.");
    await assertProject(existing.projectId, admin);
    if (existing.status === status) return actionFailure("Select a different status.");
    const updated = await updateProjectAssignmentStatus({ assignmentId, status });
    if (!updated) return actionFailure("Assignment not found.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "project_assignment",
      entityId: assignmentId,
      action: "project_assignment.status_changed",
      details: { projectId: updated.projectId, assigneeId: updated.assigneeId, status },
    });

    revalidateForProject(updated.projectId, updated.assigneeId);
    return actionSuccess("Assignment updated.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function updateModuleAssignmentStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const status = parseEnum(formData.get("status"), assignmentStatuses, "status");

    const existing = await getModuleAssignmentById(assignmentId);
    if (!existing) return actionFailure("Assignment not found.");
    await assertProject(existing.projectId, admin);
    if (existing.status === status) return actionFailure("Select a different status.");
    const updated = await updateModuleAssignmentStatus({ assignmentId, status });
    if (!updated) return actionFailure("Assignment not found.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_assignment",
      entityId: assignmentId,
      action: "module_assignment.status_changed",
      details: {
        projectId: updated.projectId,
        moduleId: updated.moduleId,
        assigneeId: updated.assigneeId,
        status,
      },
    });

    revalidateForProject(updated.projectId, updated.assigneeId);
    return actionSuccess("Assignment updated.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function removeProjectAssignmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const existing = await getProjectAssignmentById(assignmentId);
    if (!existing) return actionFailure("Assignment not found.");
    await assertProject(existing.projectId, admin);
    const removed = await deactivateProjectAssignment(assignmentId);
    if (!removed) return actionFailure("Assignment not found.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "project_assignment",
      entityId: assignmentId,
      action: "project_assignment.removed",
      details: { projectId: removed.projectId, assigneeId: removed.assigneeId },
    });

    revalidateForProject(removed.projectId, removed.assigneeId);
    return actionSuccess("Project assignment removed.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function removeModuleAssignmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const existing = await getModuleAssignmentById(assignmentId);
    if (!existing) return actionFailure("Assignment not found.");
    await assertProject(existing.projectId, admin);
    const removed = await deactivateModuleAssignment(assignmentId);
    if (!removed) return actionFailure("Assignment not found.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_assignment",
      entityId: assignmentId,
      action: "module_assignment.removed",
      details: {
        projectId: removed.projectId,
        moduleId: removed.moduleId,
        assigneeId: removed.assigneeId,
      },
    });

    revalidateForProject(removed.projectId, removed.assigneeId);
    return actionSuccess("Module assignment removed.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
