"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { getDefaultOrganizationId } from "../../lib/data/organization";
import {
  createEnvironment,
  createModule,
  createProject,
  updateProject,
} from "../../lib/data/projects";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseProjectSource } from "../../lib/projects/source";
import {
  parsePositiveId,
  readCode,
  readText,
  ValidationError,
} from "../../lib/validation";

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

    revalidatePath("/projects");
    revalidatePath("/dashboard");
    revalidatePath("/repo-runs");
    return actionSuccess("Project created.");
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
    if (!(await requireProject(projectId, admin.id))) return actionFailure("Project not found in your team.");
    const name = readText(formData, "name", { required: true, max: 120 });
    const code = readCode(formData, "code");
    const description = readText(formData, "description", { max: 2000 });
    const status = readText(formData, "status", { required: true, max: 20 });
    if (status !== "ACTIVE" && status !== "ARCHIVED") {
      throw new ValidationError("Status is invalid.");
    }
    const updateSource = formData.get("updateSource") === "true";
    const source = updateSource
      ? parseProjectSource(
          readText(formData, "sourceType", { max: 20 }),
          readText(formData, "sourceLocation", { max: 500 }),
        )
      : { sourceType: null, sourceLocation: null };

    const project = await updateProject({
      projectId,
      name,
      code,
      description,
      status,
      updateSource,
      sourceType: source.sourceType,
      sourceLocation: source.sourceLocation,
    });
    if (!project) return actionFailure("Project not found.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "project",
      entityId: project.id,
      action: "project.updated",
      details: { code: project.code, status: project.status },
    });

    revalidatePath("/projects");
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/dashboard");
    revalidatePath("/repo-runs");
    return actionSuccess("Project updated.");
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

    if (!(await requireProject(projectId, admin.id))) return actionFailure("Project not found in your team.");
    const mod = await createModule({ projectId, name, code, description });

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
