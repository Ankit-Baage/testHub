"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead } from "../../lib/auth/session";
import { isTechLead } from "../../config/auth";
import { roles } from "../../config/auth";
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
import { assignmentStatuses, projectPhases, type ModuleAssignmentPhase, type ProjectPhase } from "../../lib/data/types";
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

async function assertPhaseMember(userId: number, actor: { id: string; role: string }, phase: ModuleAssignmentPhase) {
  if (isTechLead(actor.role) && String(userId) === actor.id) return "You";
  const phaseRole = {
    DESIGN: roles.designer,
    FRONTEND: roles.frontendEngineer,
    BACKEND: roles.backendEngineer,
    TESTING: roles.tester,
  }[phase];
  const leadRestriction = isTechLead(actor.role) ? "AND team_lead_id = $3" : "";
  const params = isTechLead(actor.role) ? [userId, phaseRole, actor.id] : [userId, phaseRole];
  const result = await pool.query(
    `SELECT id, name FROM users
      WHERE id = $1 AND role = $2 AND is_active = TRUE ${leadRestriction}`,
    params,
  );
  if (!result.rowCount) throw new ValidationError(`Select an active ${phase.toLowerCase()} team member.`);
  return String(result.rows[0].name);
}

async function assertProjectPhaseMember(userId: number, actor: { id: string; role: string }, phase: ProjectPhase) {
  if (isTechLead(actor.role) && String(userId) === actor.id && phase !== "TESTING" && phase !== "COMPLETE") return "You";
  const phaseRoles: Record<ProjectPhase, string[]> = {
    PLANNING: ["frontend_engineer", "backend_engineer", "tester", "designer"],
    DESIGN: ["designer"],
    PROGRAMMING: ["frontend_engineer", "backend_engineer"],
    TESTING: [],
    COMPLETE: [],
  };
  const leadRestriction = isTechLead(actor.role) ? "AND team_lead_id = $3" : "";
  const result = await pool.query(
    `SELECT id, name FROM users
      WHERE id = $1 AND role = ANY($2::text[]) AND is_active = TRUE AND removed_at IS NULL ${leadRestriction}`,
    isTechLead(actor.role) ? [userId, phaseRoles[phase], actor.id] : [userId, phaseRoles[phase]],
  );
  if (!result.rowCount) throw new ValidationError(`Select an active team member who matches the ${phase.toLowerCase()} phase.`);
  return String(result.rows[0].name);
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
    "SELECT id, name, code FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE",
    [moduleId, projectId],
  );
  if (result.rowCount === 0) throw new ValidationError("Module not found in this project.");
  return { name: String(result.rows[0].name), code: String(result.rows[0].code) };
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
    const phase = parseEnum(formData.get("phase"), projectPhases, "phase");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const note = readText(formData, "note", { max: 2000 });

    await assertProject(projectId, admin);
    const assigneeName = await assertProjectPhaseMember(assigneeId, admin, phase);

    const id = await upsertProjectAssignment({
      projectId,
      assigneeId,
      assignedBy: Number(admin.id),
      status,
      dueDate,
      note,
      phase,
    });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "project_assignment",
      entityId: id,
      action: "project_assignment.saved",
      details: { projectId, assigneeId, assigneeName, phase, status, dueDate },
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
    const phase = parseEnum(formData.get("phase"), ["DESIGN", "FRONTEND", "BACKEND"] as const, "phase");
    const status = parseEnum(formData.get("status"), assignmentStatuses, "status");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const note = readText(formData, "note", { max: 2000 });

    await assertProject(projectId, admin);
    const moduleInfo = await assertModule(projectId, moduleId);
    const assigneeName = await assertPhaseMember(assigneeId, admin, phase);

    const id = await upsertModuleAssignment({
      projectId,
      moduleId,
      assigneeId,
      assignedBy: Number(admin.id),
      status,
      dueDate,
      note,
      phase,
    });
    const modulePhase = phase === "DESIGN" ? "DESIGN" : "PROGRAMMING";
    await pool.query("UPDATE modules SET phase = $2, updated_at = now() WHERE id = $1 AND project_id = $3", [moduleId, modulePhase, projectId]);

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_assignment",
      entityId: id,
      action: "module_assignment.saved",
        details: { projectId, moduleId, moduleName: moduleInfo.name, moduleCode: moduleInfo.code, assigneeId, assigneeName, phase, status, dueDate },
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
      details: { projectId: updated.projectId, assigneeId: updated.assigneeId, assigneeName: existing.assigneeName, phase: existing.phase, previousStatus: existing.status, status },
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

    if (existing.phase === "TESTING") {
      await pool.query(
        `UPDATE modules m
            SET phase = CASE
              WHEN EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.module_id = m.id AND ta.phase = 'TESTING' AND ta.is_active = TRUE)
               AND NOT EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.module_id = m.id AND ta.phase = 'TESTING' AND ta.is_active = TRUE AND ta.status <> 'APPROVED')
              THEN 'COMPLETE' ELSE 'TESTING' END,
                updated_at = now()
          WHERE m.id = $1 AND m.project_id = $2`,
        [updated.moduleId, updated.projectId],
      );
    }

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_assignment",
      entityId: assignmentId,
      action: "module_assignment.status_changed",
      details: {
        projectId: updated.projectId,
        moduleId: updated.moduleId,
        moduleName: existing.moduleName,
        moduleCode: existing.moduleCode,
        assigneeId: updated.assigneeId,
        assigneeName: existing.assigneeName,
        phase: existing.phase,
        previousStatus: existing.status,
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
      details: { projectId: removed.projectId, assigneeId: removed.assigneeId, assigneeName: existing.assigneeName, phase: existing.phase },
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
        moduleName: existing.moduleName,
        moduleCode: existing.moduleCode,
        assigneeId: removed.assigneeId,
        assigneeName: existing.assigneeName,
        phase: existing.phase,
      },
    });

    revalidateForProject(removed.projectId, removed.assigneeId);
    return actionSuccess("Module assignment removed.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
