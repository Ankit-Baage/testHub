"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead } from "../../../lib/auth/session";
import { isTechLead } from "../../../config/auth";
import { pool } from "../../../lib/db";
import { parseAndValidateRepoUrl } from "../../../lib/repo-runs/git";
import { provisionGithubRepoForTestHub } from "../../../lib/repo-runs/github-ci-setup";
import { ensureGithubTestingAssignmentBranch, ensureGithubWorkAssignmentBranch } from "../../../lib/repo-runs/github-qa-branch";
import { recordActivity } from "../../../lib/data/activity";
import {
  deactivateModuleAssignment,
  deactivateProjectAssignment,
  getModuleDepartmentAssignmentById,
  getModuleAssignmentById,
  getProjectAssignmentById,
  updateModuleAssignmentStatus,
  updateProjectAssignmentStatus,
  upsertModuleAssignment,
  upsertProjectAssignment,
} from "../../../lib/data/assignments";
import { assignmentExecutionModes, assignmentStatuses, moduleAssignmentPhases, workAssignmentPhases, type AssignmentExecutionMode, type ModuleAssignmentPhase, type WorkAssignmentPhase } from "../../../lib/data/types";
import { actionFailure, actionSuccess, type ActionState } from "../../../lib/action-state";
import {
  parseDueDate,
  parseEnum,
  parsePositiveId,
  readText,
  ValidationError,
} from "../../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string };
  if (pg.code === "23503") return "The selected project, module, or tester was not found.";
  return error instanceof Error ? error.message : "The request could not be completed.";
}

async function prepareAssignmentCi(projectId: number, assignmentId: number, kind: "PROJECT" | "MODULE" | "TESTING"): Promise<string> {
  const result = await pool.query("SELECT source_type, source_location FROM projects WHERE id=$1 AND is_active=TRUE", [projectId]);
  const project = result.rows[0];
  if (!project || String(project.source_type) !== "GIT" || !String(project.source_location ?? "").trim()) {
    throw new ValidationError("GitHub Actions requires this project to have a GitHub repository source.");
  }
  let repo;
  try { repo = parseAndValidateRepoUrl(String(project.source_location)); }
  catch { throw new ValidationError("This assignment needs a valid GitHub repository URL before GitHub Actions can be set up."); }
  if (repo.provider !== "github" || repo.host !== "github.com") {
    throw new ValidationError("GitHub Actions assignment setup currently supports GitHub.com repositories.");
  }
  await provisionGithubRepoForTestHub(repo, projectId);
  if (kind === "TESTING") return ensureGithubTestingAssignmentBranch(repo, assignmentId);
  return ensureGithubWorkAssignmentBranch(repo, assignmentId, kind);
}

async function assertAssignableMember(userId: number, actor: { id: string; role: string }) {
  const leadRestriction = isTechLead(actor.role) ? "AND (team_lead_id = $2 OR id = $2)" : "";
  const result = await pool.query(
    `SELECT id, name FROM users
      WHERE id = $1 AND is_active = TRUE AND removed_at IS NULL ${leadRestriction}`,
    isTechLead(actor.role) ? [userId, actor.id] : [userId],
  );
  if (!result.rowCount) throw new ValidationError("Select an active member of your team or yourself.");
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
  revalidatePath("/assignments");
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
    const phase = parseEnum(formData.get("phase"), workAssignmentPhases, "phase");
    const executionMode = parseEnum(formData.get("executionMode"), assignmentExecutionModes, "executionMode");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const note = readText(formData, "note", { max: 2000 });

    await assertProject(projectId, admin);
    const assigneeName = await assertAssignableMember(assigneeId, admin);
    const id = await upsertProjectAssignment({
      projectId,
      assigneeId,
      assignedBy: Number(admin.id),
      status,
      dueDate,
      note,
      phase,
      executionMode,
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
    const phase = parseEnum(formData.get("phase"), moduleAssignmentPhases, "phase");
    const status = parseEnum(formData.get("status"), assignmentStatuses, "status");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const note = readText(formData, "note", { max: 2000 });

    await assertProject(projectId, admin);
    const moduleInfo = await assertModule(projectId, moduleId);
    const assigneeName = await assertAssignableMember(assigneeId, admin);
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

export async function createWorkAssignmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let savedAssignmentId: number | null = null;
  let savedProjectId: number | null = null;
  let savedAssigneeId: number | null = null;
  try {
    const lead = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const rawModuleId = String(formData.get("moduleId") ?? "").trim();
    const moduleId = rawModuleId ? parsePositiveId(rawModuleId, "moduleId") : null;
    const phase = parseEnum(formData.get("phase"), workAssignmentPhases, "phase");
    const executionMode = parseEnum(formData.get("executionMode"), assignmentExecutionModes, "executionMode");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const assigneeId = parsePositiveId(formData.get("assigneeId"), "assigneeId");
    await assertProject(projectId, lead);
    if (moduleId === null) throw new ValidationError("Select a module for this assignment.");
    const moduleInfo = await assertModule(projectId, moduleId);
    const roleByPhase: Record<WorkAssignmentPhase, string> = {
      DESIGN: "designer",
      FRONTEND: "frontend_engineer",
      BACKEND: "backend_engineer",
      TESTING: "tester",
    };
    const assigneeResult = await pool.query(
      `SELECT id, name FROM users
        WHERE id = $1 AND is_active = TRUE AND removed_at IS NULL
          AND team_lead_id = $2 AND role = $3`,
      [assigneeId, lead.id, roleByPhase[phase]],
    );
    if (!assigneeResult.rowCount) throw new ValidationError("Choose an active team member from the selected department.");
    const assigneeName = String(assigneeResult.rows[0].name);

    const assignmentId = await upsertModuleAssignment({
      projectId, moduleId, assigneeId, assignedBy: Number(lead.id), status: "NOT_STARTED", dueDate, note: "", phase, executionMode,
    });
    savedAssignmentId = assignmentId;
    savedProjectId = projectId;
    savedAssigneeId = assigneeId;
    let branchName = "";
    if (executionMode === "CI") branchName = await prepareAssignmentCi(projectId, assignmentId, "MODULE");
    if (branchName) {
      await pool.query("UPDATE test_assignments SET branch_name=$2 WHERE id=$1", [assignmentId, branchName]);
    }
    await recordActivity(pool, {
      actorId: lead.id, entityType: "test_assignment", entityId: assignmentId, action: "module_assignment.saved",
      details: { projectId, moduleId, moduleName: moduleInfo.name, moduleCode: moduleInfo.code, assigneeId, assigneeName, phase, executionMode, dueDate, status: "NOT_STARTED" },
    });
    revalidateForProject(projectId, assigneeId);
    return actionSuccess(`Assignment #${assignmentId} created.`);
  } catch (error) {
    if (savedAssignmentId !== null && savedProjectId !== null && savedAssigneeId !== null) {
      revalidateForProject(savedProjectId, savedAssigneeId);
      return actionSuccess(`Assignment #${savedAssignmentId} was saved, but CI setup did not finish: ${message(error)}. Edit the assignment to retry.`);
    }
    return actionFailure(message(error));
  }
}

export async function updateAssignmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const kind = parseEnum(formData.get("kind"), ["PROJECT", "MODULE", "TESTING"] as const, "kind");
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const rawModuleId = String(formData.get("moduleId") ?? "").trim();
    const moduleId = rawModuleId ? parsePositiveId(rawModuleId, "moduleId") : null;
    const phase = parseEnum(formData.get("phase"), workAssignmentPhases, "phase");
    const executionMode = parseEnum(formData.get("executionMode"), assignmentExecutionModes, "executionMode");
    const dueDate = parseDueDate(formData.get("dueDate"));
    const assigneeId = parsePositiveId(formData.get("assigneeId"), "assigneeId");
    if (kind === "MODULE" && moduleId === null) throw new ValidationError("Select a module for this assignment.");
    if (kind === "PROJECT" && moduleId !== null) throw new ValidationError("A project-level assignment cannot be changed into a module assignment.");
    if (kind === "TESTING" && phase !== "TESTING") throw new ValidationError("A testing assignment must stay in the Testing department.");
    await assertProject(projectId, lead);
    if (moduleId !== null) await assertModule(projectId, moduleId);

    const roleByPhase: Record<WorkAssignmentPhase, string> = {
      DESIGN: "designer", FRONTEND: "frontend_engineer", BACKEND: "backend_engineer", TESTING: "tester",
    };
    const assigneeResult = await pool.query(
      `SELECT id, name FROM users
        WHERE id = $1 AND is_active = TRUE AND removed_at IS NULL
          AND team_lead_id = $2 AND role = $3`,
      [assigneeId, lead.id, roleByPhase[phase]],
    );
    if (!assigneeResult.rowCount) throw new ValidationError("Choose an active team member from the selected department.");
    const assigneeName = String(assigneeResult.rows[0].name);

    let entityType: string;
    let previousProjectId = projectId;
    if (kind === "PROJECT") {
      const existing = await getProjectAssignmentById(assignmentId);
      if (!existing) return actionFailure("Assignment not found.");
      await assertProject(existing.projectId, lead);
      let ciBranch = "";
      if (executionMode === "CI") ciBranch = await prepareAssignmentCi(projectId, assignmentId, "PROJECT");
      const duplicate = await pool.query(
        `SELECT id FROM project_assignments WHERE id <> $1 AND project_id = $2 AND assignee_id = $3 AND phase = $4 AND is_active = TRUE LIMIT 1`,
        [assignmentId, projectId, assigneeId, phase],
      );
      if (duplicate.rowCount) throw new ValidationError("This member already has an active assignment for this department on the project.");
      await pool.query(
        `UPDATE project_assignments SET project_id = $2, assignee_id = $3, phase = $4, assigned_by = $5,
                execution_mode = $6, branch_name = $7, due_date = $8,
                status = CASE WHEN assignee_id = $3 THEN status ELSE 'NOT_STARTED' END, updated_at = now()
          WHERE id = $1 AND is_active = TRUE`,
        [assignmentId, projectId, assigneeId, phase, lead.id, executionMode, ciBranch, dueDate],
      );
      previousProjectId = existing.projectId;
      entityType = "project_assignment";
    } else if (kind === "MODULE") {
      const existing = await getModuleAssignmentById(assignmentId);
      if (!existing) return actionFailure("Assignment not found.");
      await assertProject(existing.projectId, lead);
      let ciBranch = "";
      if (executionMode === "CI") ciBranch = await prepareAssignmentCi(projectId, assignmentId, "MODULE");
      previousProjectId = existing.projectId;
      const duplicate = await pool.query(
        `SELECT id FROM test_assignments WHERE id <> $1 AND module_id = $2 AND assignee_id = $3 AND phase = $4 AND is_active = TRUE LIMIT 1`,
        [assignmentId, moduleId, assigneeId, phase],
      );
      if (duplicate.rowCount) throw new ValidationError("This member already has an active assignment for this department on the module.");
      await pool.query(
        `UPDATE test_assignments SET project_id = $2, module_id = $3, assignee_id = $4, phase = $5, assigned_by = $6,
                execution_mode = $7, branch_name = $8, due_date = $9,
                status = CASE WHEN assignee_id = $4 THEN status ELSE 'NOT_STARTED' END, updated_at = now()
          WHERE id = $1 AND is_active = TRUE`,
        [assignmentId, projectId, moduleId, assigneeId, phase, lead.id, executionMode, ciBranch, dueDate],
      );
      entityType = "test_assignment";
    } else {
      const existingResult = await pool.query(
        `SELECT project_id, tester_id FROM testing_assignments WHERE id = $1 AND is_active = TRUE`,
        [assignmentId],
      );
      const existing = existingResult.rows[0];
      if (!existing) return actionFailure("Testing assignment not found.");
      await assertProject(Number(existing.project_id), lead);
      let ciBranch = "";
      if (executionMode === "CI") ciBranch = await prepareAssignmentCi(projectId, assignmentId, "TESTING");
      await pool.query(
        `UPDATE testing_assignments SET project_id = $2, module_id = $3, scope = $4, tester_id = $5, assigned_by = $6, execution_mode = $7,
                branch_name = $8, due_date = $9,
                status = CASE WHEN tester_id = $5 THEN status ELSE 'ASSIGNED' END, updated_at = now()
          WHERE id = $1 AND is_active = TRUE`,
        [assignmentId, projectId, moduleId, moduleId === null ? "PROJECT" : "MODULE", assigneeId, lead.id, executionMode, ciBranch, dueDate],
      );
      previousProjectId = Number(existing.project_id);
      entityType = "testing_assignment";
    }

    await recordActivity(pool, {
      actorId: lead.id,
      entityType,
      entityId: assignmentId,
      action: entityType === "testing_assignment" ? "testing_assignment.updated" : entityType === "project_assignment" ? "project_assignment.updated" : "module_assignment.updated",
      details: { projectId, moduleId, phase, assigneeId, assigneeName, executionMode, dueDate },
    });
    revalidateForProject(previousProjectId, assigneeId);
    if (previousProjectId !== projectId) revalidateForProject(projectId, assigneeId);
    revalidatePath("/testing-assignments");
    return actionSuccess(`Assignment #${assignmentId} updated.`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function reassignWorkItemAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const kind = parseEnum(formData.get("kind"), ["PROJECT", "MODULE", "TESTING", "DEPARTMENT"] as const, "kind");
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");
    const assigneeId = parsePositiveId(formData.get("assigneeId"), "assigneeId");

    if (kind === "PROJECT") {
      const assignment = await getProjectAssignmentById(assignmentId);
      if (!assignment) return actionFailure("Project assignment not found.");
      await assertProject(assignment.projectId, lead);
      const assigneeName = await assertAssignableMember(assigneeId, lead);
      await pool.query(
        `UPDATE project_assignments SET assignee_id = $2, assigned_by = $3,
                status = CASE WHEN assignee_id = $2 THEN status ELSE 'NOT_STARTED' END, updated_at = now()
          WHERE id = $1 AND is_active = TRUE`,
        [assignmentId, assigneeId, lead.id],
      );
      await recordActivity(pool, { actorId: lead.id, entityType: "project_assignment", entityId: assignmentId, action: "project_assignment.reassigned", details: { projectId: assignment.projectId, assigneeId, assigneeName } });
      revalidateForProject(assignment.projectId, assigneeId);
      return actionSuccess("Project assignment updated.");
    }

    if (kind === "MODULE") {
      const assignment = await getModuleAssignmentById(assignmentId);
      if (!assignment) return actionFailure("Module assignment not found.");
      await assertProject(assignment.projectId, lead);
      const assigneeName = await assertAssignableMember(assigneeId, lead);
      await pool.query(
        `UPDATE test_assignments SET assignee_id = $2, assigned_by = $3,
                status = CASE WHEN assignee_id = $2 THEN status ELSE 'NOT_STARTED' END, updated_at = now()
          WHERE id = $1 AND is_active = TRUE`,
        [assignmentId, assigneeId, lead.id],
      );
      await recordActivity(pool, { actorId: lead.id, entityType: "test_assignment", entityId: assignmentId, action: "module_assignment.reassigned", details: { projectId: assignment.projectId, moduleId: assignment.moduleId, assigneeId, assigneeName, phase: assignment.phase } });
      revalidateForProject(assignment.projectId, assigneeId);
      return actionSuccess("Module assignment updated.");
    }

    if (kind === "DEPARTMENT") {
      const assignment = await getModuleDepartmentAssignmentById(assignmentId);
      if (!assignment) return actionFailure("Department assignment not found.");
      await assertProject(assignment.projectId, lead);
      const assigneeName = await assertAssignableMember(assigneeId, lead);
      await pool.query(
        `UPDATE module_department_assignments SET assignee_id = $2, assigned_by = $3,
                status = CASE WHEN assignee_id = $2 THEN status ELSE 'NOT_STARTED' END,
                updated_at = now()
          WHERE id = $1 AND is_active = TRUE`,
        [assignmentId, assigneeId, lead.id],
      );
      await recordActivity(pool, {
        actorId: lead.id,
        entityType: "module_department_assignment",
        entityId: assignmentId,
        action: "module_department_assignment.assigned",
        details: { projectId: assignment.projectId, moduleId: assignment.moduleId, department: assignment.department, assigneeId, assigneeName },
      });
      revalidateForProject(assignment.projectId, assigneeId);
      revalidatePath("/assignments");
      return actionSuccess("Department assignment updated.");
    }

    const rowResult = await pool.query(
      `SELECT project_id, tester_id, status FROM testing_assignments WHERE id = $1 AND is_active = TRUE`,
      [assignmentId],
    );
    const row = rowResult.rows[0];
    if (!row) return actionFailure("Testing assignment not found.");
    const projectId = Number(row.project_id);
    await assertProject(projectId, lead);
    const assigneeName = await assertAssignableMember(assigneeId, lead);
    await pool.query(
      `UPDATE testing_assignments SET tester_id = $2, assigned_by = $3,
              status = CASE WHEN tester_id = $2 THEN status ELSE 'ASSIGNED' END, updated_at = now()
        WHERE id = $1 AND is_active = TRUE`,
      [assignmentId, assigneeId, lead.id],
    );
    await recordActivity(pool, { actorId: lead.id, entityType: "testing_assignment", entityId: assignmentId, action: "testing_assignment.reassigned", details: { projectId, assigneeId, assigneeName } });
    revalidateForProject(projectId, assigneeId);
    revalidatePath("/testing-assignments");
    return actionSuccess("Testing assignment updated.");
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

export async function removeAssignmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const kind = parseEnum(formData.get("kind"), ["PROJECT", "MODULE", "TESTING"] as const, "kind");
    const assignmentId = parsePositiveId(formData.get("assignmentId"), "assignmentId");

    if (kind === "PROJECT") {
      const assignment = await getProjectAssignmentById(assignmentId);
      if (!assignment) return actionFailure("Assignment not found.");
      await assertProject(assignment.projectId, lead);
      const removed = await deactivateProjectAssignment(assignmentId);
      if (!removed) return actionFailure("Assignment not found.");
      await recordActivity(pool, { actorId: lead.id, entityType: "project_assignment", entityId: assignmentId, action: "project_assignment.removed", details: { projectId: removed.projectId, assigneeId: assignment.assigneeId, assigneeName: assignment.assigneeName, phase: assignment.phase } });
      revalidateForProject(removed.projectId, removed.assigneeId);
      return actionSuccess(`Assignment #${assignmentId} removed.`);
    }

    if (kind === "MODULE") {
      const assignment = await getModuleAssignmentById(assignmentId);
      if (!assignment) return actionFailure("Assignment not found.");
      await assertProject(assignment.projectId, lead);
      const removed = await deactivateModuleAssignment(assignmentId);
      if (!removed) return actionFailure("Assignment not found.");
      await recordActivity(pool, { actorId: lead.id, entityType: "test_assignment", entityId: assignmentId, action: "module_assignment.removed", details: { projectId: removed.projectId, moduleId: removed.moduleId, moduleName: assignment.moduleName, moduleCode: assignment.moduleCode, assigneeId: removed.assigneeId, assigneeName: assignment.assigneeName, phase: assignment.phase } });
      revalidateForProject(removed.projectId, removed.assigneeId);
      return actionSuccess(`Assignment #${assignmentId} removed.`);
    }

    const result = await pool.query(
      `SELECT project_id, tester_id FROM testing_assignments WHERE id = $1 AND is_active = TRUE`,
      [assignmentId],
    );
    const existing = result.rows[0];
    if (!existing) return actionFailure("Testing assignment not found.");
    const projectId = Number(existing.project_id);
    await assertProject(projectId, lead);
    await pool.query("UPDATE testing_assignments SET is_active = FALSE, updated_at = now() WHERE id = $1 AND is_active = TRUE", [assignmentId]);
    await recordActivity(pool, { actorId: lead.id, entityType: "testing_assignment", entityId: assignmentId, action: "testing_assignment.removed", details: { projectId, assigneeId: Number(existing.tester_id) } });
    revalidateForProject(projectId, Number(existing.tester_id));
    revalidatePath("/testing-assignments");
    return actionSuccess(`Assignment #${assignmentId} removed.`);
  } catch (error) {
    return actionFailure(message(error));
  }
}
