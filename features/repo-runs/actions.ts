"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { createRepoRun, getRepoRunById, requestRepoRunCancel } from "../../lib/data/repo-runs";
import { enqueueRepoRun } from "../../lib/queue/repo-runs";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseOptionalId, ValidationError } from "../../lib/validation";
import { assertBranchAllowedForRole, parseAndValidateRepoUrl } from "../../lib/repo-runs/git";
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
    if (projectId) {
      const allowed = await canAccessProject(user, projectId);
      if (!allowed) return actionFailure("Project not found.");
    }

    let runInput;
    let activityDetails;
    if (sourceType === "LOCAL") {
      const local = resolveAllowedLocalPath(String(formData.get("localPath") ?? ""));
      runInput = {
        requestedBy: user.id,
        projectId,
        sourceType: "LOCAL" as const,
        provider: "local",
        repoUrl: local.path,
        repoUrlDisplay: local.displayPath,
        localPath: local.path,
        branch: "local",
        defaultBranch: "",
      };
      activityDetails = { localPath: local.displayPath, sourceType: "LOCAL", provider: "local" };
    } else {
      const repo = parseAndValidateRepoUrl(repoUrlRaw);
      const safeBranch = assertBranchAllowedForRole(branch, user.role);
      runInput = {
        requestedBy: user.id,
        projectId,
        sourceType: "GIT" as const,
        provider: repo.provider,
        repoUrl: repo.repoUrl,
        repoUrlDisplay: repo.displayUrl,
        branch: safeBranch,
        defaultBranch: defaultBranch || safeBranch,
      };
      activityDetails = { repo: repo.displayUrl, branch: safeBranch, provider: repo.provider };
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
