"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead } from "../../../lib/auth/session";
import { pool } from "../../../lib/db";
import { recordActivity } from "../../../lib/data/activity";
import { getDefaultOrganizationId } from "../../../lib/data/organization";
import {
  createEnvironment,
  createModule,
  createProject,
  updateModule,
  updateProject,
} from "../../../lib/data/projects";
import { modulePhases } from "../../../lib/data/types";
import { actionFailure, actionSuccess, type ActionState } from "../../../lib/action-state";
import { parseProjectSource } from "../../../lib/projects/source";
import { parseAndValidateRepoUrl } from "../../../lib/repo-runs/git";
import { provisionGithubRepoForTestHub } from "../../../lib/repo-runs/github-ci-setup";
import { ensureGithubTestingAssignmentBranch } from "../../../lib/repo-runs/github-qa-branch";
import {
  parsePositiveId,
  parseEnum,
  readCode,
  readText,
  ValidationError,
} from "../../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string; constraint?: string };
  if (pg.code === "23505") return "A record with that code already exists.";
  if (pg.code === "23503") return "The selected related record does not exist.";
  if (error instanceof Error && !pg.code) return error.message;
  console.error("[projects] action failed", error);
  return "The request could not be completed.";
}

async function requireProject(projectId: number, techLeadId: string) {
  const result = await pool.query(
    "SELECT id FROM projects WHERE id = $1 AND is_active = TRUE AND tech_lead_id = $2",
    [projectId, techLeadId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function createProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const name = readText(formData, "name", { required: true, max: 120 });
    const code = readCode(formData, "code");
    const description = readText(formData, "description", { max: 2000 });
    const source = parseProjectSource(
      readText(formData, "sourceType", { max: 20 }),
      readText(formData, "sourceLocation", { max: 500 }),
    );
    const organizationId = await getDefaultOrganizationId();

    const project = await createProject({
      organizationId,
      name,
      code,
      description,
      createdBy: admin.id,
      techLeadId: Number(admin.id),
      sourceType: source.sourceType,
      sourceLocation: source.sourceLocation,
    });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "project",
      entityId: project.id,
      action: "project.created",
      details: { code: project.code, name: project.name },
    });

    let setupNote = "";
    if (source.sourceType === "GIT" && source.sourceLocation) {
      try {
        const repo = parseAndValidateRepoUrl(source.sourceLocation);
        if (repo.provider === "github") {
          await provisionGithubRepoForTestHub(repo, project.id);
          await pool.query(
            `INSERT INTO ci_webhook_configs (project_id, source_name, allowed_events, is_enabled, created_by)
             VALUES ($1, 'github-actions', ARRAY['RUN_COMPLETED','RUN_FAILED']::text[], TRUE, $2)
             ON CONFLICT (project_id) DO UPDATE
               SET source_name = 'github-actions',
                   allowed_events = ARRAY['RUN_COMPLETED','RUN_FAILED']::text[],
                   is_enabled = TRUE,
                   updated_at = now()`,
            [project.id, admin.id],
          );
          await recordActivity(pool, {
            actorId: admin.id,
            entityType: "project",
            entityId: project.id,
            action: "project.github_ci_configured",
            details: { owner: repo.owner, repo: repo.repo },
          });
          setupNote = " GitHub Actions is connected to TestHub.";
        }
      } catch (setupError) {
        const setupMessage = setupError instanceof Error ? setupError.message : "GitHub CI setup failed.";
        console.error("[projects] GitHub CI setup failed", setupError);
        setupNote = ` GitHub CI needs setup: ${setupMessage}`;
      }
    }

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    revalidatePath("/repo-runs");
    return actionSuccess(`Project created.${setupNote}`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function setupProjectGithubCiAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const project = await pool.query(
      `SELECT source_location FROM projects
        WHERE id = $1 AND tech_lead_id = $2 AND is_active = TRUE AND source_type = 'GIT'`,
      [projectId, lead.id],
    );
    const sourceLocation = project.rows[0]?.source_location;
    if (!sourceLocation) return actionFailure("This project does not have a Git repository configured.");
    const repo = parseAndValidateRepoUrl(String(sourceLocation));
    if (repo.provider !== "github") return actionFailure("Automatic TestHub setup currently supports GitHub.com repositories.");

    await provisionGithubRepoForTestHub(repo, projectId);
    const assignments = await pool.query(
      `SELECT id FROM testing_assignments
        WHERE project_id = $1 AND is_active = TRUE
        ORDER BY id ASC`,
      [projectId],
    );
    for (const assignment of assignments.rows) {
      const assignmentId = Number(assignment.id);
      const branchName = await ensureGithubTestingAssignmentBranch(repo, assignmentId);
      await pool.query(
        "UPDATE testing_assignments SET branch_name = $2 WHERE id = $1 AND project_id = $3",
        [assignmentId, branchName, projectId],
      );
    }
    await pool.query(
      `INSERT INTO ci_webhook_configs (project_id, source_name, allowed_events, is_enabled, created_by)
       VALUES ($1, 'github-actions', ARRAY['RUN_COMPLETED','RUN_FAILED']::text[], TRUE, $2)
       ON CONFLICT (project_id) DO UPDATE
         SET source_name = 'github-actions',
             allowed_events = ARRAY['RUN_COMPLETED','RUN_FAILED']::text[],
             is_enabled = TRUE,
             updated_at = now()`,
      [projectId, lead.id],
    );
    await recordActivity(pool, {
      actorId: lead.id,
      entityType: "project",
      entityId: projectId,
      action: "project.github_ci_configured",
      details: { owner: repo.owner, repo: repo.repo },
    });
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
    revalidatePath("/webhooks");
    return actionSuccess("GitHub Actions is configured. Pushes will run the minimum gate and report results to TestHub.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function updateProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const existing = await pool.query(
      "SELECT name, code, description, status FROM projects WHERE id = $1 AND is_active = TRUE AND tech_lead_id = $2",
      [projectId, admin.id],
    );
    if (!existing.rowCount) return actionFailure("Project not found in your team.");
    const description = readText(formData, "description", { max: 2000 });
    const status = readText(formData, "status", { required: true, max: 20 });
    if (status !== "ACTIVE" && status !== "ARCHIVED") {
      throw new ValidationError("Status is invalid.");
    }

    const before = existing.rows[0] as { name: string; code: string; description: string; status: string };
    const changes: Record<string, { from: string; to: string }> = {};
    if (String(before.description ?? "") !== description) changes.description = { from: String(before.description ?? ""), to: description };
    if (String(before.status) !== status) changes.status = { from: String(before.status), to: status };

    const project = await updateProject({
      projectId,
      name: String(existing.rows[0].name),
      code: String(existing.rows[0].code),
      description,
      status,
      updateSource: false,
    });
    if (!project) return actionFailure("Project not found.");

    if (Object.keys(changes).length > 0) {
      await recordActivity(pool, {
        actorId: admin.id,
        entityType: "project",
        entityId: project.id,
        action: "project.updated",
        details: { projectId, code: project.code, name: project.name, changes },
      });
    }

    revalidatePath("/projects");
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/dashboard");
    revalidatePath("/repo-runs");
    return actionSuccess("Project updated.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function deleteProjectAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    if (!(await requireProject(projectId, lead.id))) return actionFailure("Project not found in your team.");

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE projects SET is_active = FALSE, status = 'ARCHIVED', updated_at = now()
          WHERE id = $1 AND tech_lead_id = $2 AND is_active = TRUE
          RETURNING id, code`,
        [projectId, lead.id],
      );
      if (!result.rowCount) {
        await client.query("ROLLBACK");
        return actionFailure("Project not found in your team.");
      }
      await client.query("UPDATE project_assignments SET is_active = FALSE, updated_at = now() WHERE project_id = $1 AND is_active = TRUE", [projectId]);
      await client.query("UPDATE test_assignments SET is_active = FALSE, updated_at = now() WHERE project_id = $1 AND is_active = TRUE", [projectId]);
      await recordActivity(client, {
        actorId: lead.id,
        entityType: "project",
        entityId: projectId,
        action: "project.removed",
        details: { code: String(result.rows[0].code) },
      });
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    revalidatePath("/work");
    return actionSuccess("Project deleted. It is no longer visible in your project list.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function createEnvironmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const name = readText(formData, "name", { required: true, max: 120 });
    const code = readCode(formData, "code");
    const description = readText(formData, "description", { max: 2000 });

    if (!(await requireProject(projectId, admin.id))) return actionFailure("Project not found in your team.");
    const env = await createEnvironment({ projectId, name, code, description });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "environment",
      entityId: env.id,
      action: "environment.created",
      details: { projectId, code: env.code, name: env.name },
    });

    revalidatePath(`/projects/${projectId}`);
    return actionSuccess("Environment created.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function createModuleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const name = readText(formData, "name", { required: true, max: 120 });
    const code = readCode(formData, "code");
    const description = readText(formData, "description", { max: 2000 });
    const phase = "PLANNING";

    if (!(await requireProject(projectId, admin.id))) return actionFailure("Project not found in your team.");
    const mod = await createModule({ projectId, name, code, description, phase });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "module",
      entityId: mod.id,
      action: "module.created",
      details: { projectId, code: mod.code, name: mod.name },
    });

    revalidatePath(`/projects/${projectId}`);
    return actionSuccess("Module created.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function updateModuleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const moduleId = parsePositiveId(formData.get("moduleId"), "moduleId");
    const name = readText(formData, "name", { required: true, max: 120 });
    const code = readCode(formData, "code");
    const description = readText(formData, "description", { max: 2000 });
    const phase = parseEnum(formData.get("phase"), modulePhases, "phase");
    if (!(await requireProject(projectId, lead.id))) return actionFailure("Project not found in your team.");

    const beforeResult = await pool.query(
      `SELECT m.name, m.code, m.description, m.phase
         FROM modules m
        WHERE m.id = $1 AND m.project_id = $2 AND m.is_active = TRUE`,
      [moduleId, projectId],
    );
    if (!beforeResult.rowCount) return actionFailure("Module not found in this project.");
    const before = beforeResult.rows[0] as { name: string; code: string; description: string; phase: string };
    const changes: Record<string, { from: string; to: string }> = {};
    if (String(before.name) !== name) changes.name = { from: String(before.name), to: name };
    if (String(before.code) !== code) changes.code = { from: String(before.code), to: code };
    if (String(before.description ?? "") !== description) changes.description = { from: String(before.description ?? ""), to: description };
    if (String(before.phase) !== phase) changes.phase = { from: String(before.phase), to: phase };

    const updatedModule = await updateModule({ projectId, moduleId, name, code, description, phase });
    if (!updatedModule) return actionFailure("Module not found in this project.");
    if (Object.keys(changes).length > 0) {
      await recordActivity(pool, {
        actorId: lead.id,
        entityType: "module",
        entityId: updatedModule.id,
        action: "module.updated",
        details: { projectId, moduleId: updatedModule.id, code: updatedModule.code, name: updatedModule.name, changes },
      });
    }
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
    revalidatePath("/work");
    revalidatePath("/dashboard");
    revalidatePath("/my-dashboard");
    revalidatePath("/testing-assignments");
    revalidatePath("/team");
    return actionSuccess("Module updated.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
