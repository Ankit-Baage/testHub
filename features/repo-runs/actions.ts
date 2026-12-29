"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTechLead, requireUser } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { createRepoRun, getRepoRunById, requestRepoRunCancel } from "../../lib/data/repo-runs";
import { enqueueRepoRun } from "../../lib/queue/repo-runs";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseOptionalId, parsePositiveId, ValidationError } from "../../lib/validation";
import { assertBranchAllowedForRole, parseAndValidateRepoUrl } from "../../lib/repo-runs/git";
import { ensureGithubQaTestsBranch, QA_TEST_BRANCH } from "../../lib/repo-runs/github-qa-branch";
import { resolveAllowedLocalPath } from "../../lib/repo-runs/local";
import { canAccessProject } from "../../lib/data/access";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  return error instanceof Error ? error.message : "The request could not be completed.";
}

export async function startRepoRunAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  let createdId: number | null = null;
  let projectId: number | null = null;
  try {
    const user = await requireUser();
    const sourceType = String(formData.get("sourceType") ?? "GIT").trim() === "LOCAL" ? "LOCAL" : "GIT";
    const repoUrlRaw = String(formData.get("repoUrl") ?? "").trim();
    const branch = String(formData.get("branch") ?? "").trim();
    const defaultBranch = String(formData.get("defaultBranch") ?? "").trim();
    projectId = parseOptionalId(formData.get("projectId"), "projectId");
    const moduleId = parseOptionalId(formData.get("moduleId"), "moduleId");
    if (projectId) {
      const allowed = await canAccessProject(user, projectId);
      if (!allowed) return actionFailure("Project not found.");
    }
    if (moduleId !== null && projectId === null) return actionFailure("A module test needs a project.");
    let moduleCode = "";
    if (moduleId !== null && projectId !== null) {
      const moduleResult = await pool.query("SELECT code FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE", [moduleId, projectId]);
      if (!moduleResult.rows[0]) return actionFailure("Module not found in this project.");
      moduleCode = String(moduleResult.rows[0].code);
    }

    let runInput;
    let activityDetails;
    if (sourceType === "LOCAL") {
      const local = resolveAllowedLocalPath(String(formData.get("localPath") ?? ""));
      runInput = {
        requestedBy: user.id,
        projectId,
        moduleId,
        sourceType: "LOCAL" as const,
        provider: "local",
        repoUrl: local.path,
        repoUrlDisplay: local.displayPath,
        localPath: local.path,
        branch: "local",
        defaultBranch: "",
      };
      activityDetails = { localPath: local.displayPath, sourceType: "LOCAL", provider: "local", ...(moduleId === null ? {} : { moduleId, moduleCode }) };
    } else {
      const repo = parseAndValidateRepoUrl(repoUrlRaw);
      const qaBranch = moduleId === null ? null : await ensureGithubQaTestsBranch(repo);
      const safeBranch = assertBranchAllowedForRole(qaBranch?.branch ?? branch, user.role);
      runInput = {
        requestedBy: user.id,
        projectId,
        moduleId,
        sourceType: "GIT" as const,
        provider: repo.provider,
        repoUrl: repo.repoUrl,
        repoUrlDisplay: repo.displayUrl,
        branch: safeBranch,
        defaultBranch: qaBranch?.defaultBranch ?? (defaultBranch || safeBranch),
      };
      activityDetails = { repo: repo.displayUrl, branch: safeBranch, provider: repo.provider, ...(moduleId === null ? {} : { moduleId, moduleCode }) };
    }

    const created = await createRepoRun(runInput);
    createdId = created.id;

    await enqueueRepoRun(created.id);
    await recordActivity(pool, {
      actorId: user.id,
      entityType: "repo_test_run",
      entityId: created.id,
      action: "repo_run.queued",
      details: { ...activityDetails, projectId: projectId ?? null },
    });
  } catch (error) {
    return actionFailure(message(error));
  }

  if (createdId) {
    revalidatePath("/repo-runs");
    revalidatePath("/dashboard");
    if (projectId) revalidatePath(`/projects/${projectId}`);
    redirect(`/repo-runs/${createdId}`);
  }
  return actionSuccess("Run started.");
}

export async function prepareQaTestsBranchAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const lead = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const project = await pool.query(
      `SELECT source_type, source_location FROM projects
        WHERE id = $1 AND tech_lead_id = $2 AND is_active = TRUE`,
      [projectId, lead.id],
    );
    const row = project.rows[0];
    if (!row || row.source_type !== "GIT" || !row.source_location) return actionFailure("This project does not have a GitHub repository configured.");
    const repo = parseAndValidateRepoUrl(String(row.source_location));
    const result = await ensureGithubQaTestsBranch(repo);
    revalidatePath(`/projects/${projectId}`);
    return actionSuccess(result.created
      ? `Created ${QA_TEST_BRANCH} from ${result.defaultBranch}.`
      : `${QA_TEST_BRANCH} is ready (based on ${result.defaultBranch}).`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function cancelRepoRunAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const user = await requireUser();
    const id = Number(String(formData.get("runId") ?? ""));
    if (!Number.isInteger(id) || id <= 0) return actionFailure("Invalid run id.");

    const run = await getRepoRunById(user, id);
    if (!run) return actionFailure("Run not found.");
    const cancelled = await requestRepoRunCancel(user, id);
    if (!cancelled) return actionFailure("Run cannot be cancelled in its current state.");

    await recordActivity(pool, {
      actorId: user.id,
      entityType: "repo_test_run",
      entityId: id,
      action: "repo_run.cancel_requested",
      details: { repo: run.repoUrlDisplay, branch: run.branch },
    });

    revalidatePath("/repo-runs");
    revalidatePath(`/repo-runs/${id}`);
    return actionSuccess("Cancel requested. The worker will stop the run.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
