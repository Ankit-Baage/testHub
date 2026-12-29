"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead, requireUser } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { createRun, requestRunCancel, getRunByIdAdmin } from "../../lib/data/runs";
import { enqueueRun, getAllowedRunCommands } from "../../lib/queue/runs";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseOptionalId, parsePositiveId, readText, ValidationError } from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  return error instanceof Error ? error.message : "The request could not be completed.";
}

async function assertProject(projectId: number, techLeadId: string) {
  const result = await pool.query(
    "SELECT id FROM projects WHERE id = $1 AND is_active = TRUE AND tech_lead_id = $2",
    [projectId, techLeadId],
  );
  if ((result.rowCount ?? 0) === 0) throw new ValidationError("Project not found.");
}

async function assertModuleInProject(projectId: number, moduleId: number) {
  const result = await pool.query(
    "SELECT id FROM modules WHERE id = $1 AND project_id = $2 AND is_active = TRUE",
    [moduleId, projectId],
  );
  if ((result.rowCount ?? 0) === 0) throw new ValidationError("Selected module does not belong to this project.");
}

export async function createRunAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const moduleId = parseOptionalId(formData.get("moduleId"), "moduleId");
    const name = readText(formData, "name", { required: true, max: 120 });
    const commandLabel = readText(formData, "commandLabel", { required: true, max: 120 });
    const environmentName = readText(formData, "environmentName", { max: 120 });
    await assertProject(projectId, admin.id);
    if (moduleId) await assertModuleInProject(projectId, moduleId);

    const allowed = getAllowedRunCommands();
    const selected = allowed.find((c) => c.label === commandLabel);
    if (!selected) {
      return actionFailure("Selected command is not allowed. Configure TESTHUB_ALLOWED_RUN_COMMANDS on the server.");
    }

    const runId = await createRun({
      projectId,
      moduleId,
      name,
      commandLabel: selected.label,
      command: selected.command,
      workingDirectory: selected.workingDirectory ?? "",
      environmentName,
      triggeredBy: admin.id,
    });

    try {
      await enqueueRun(runId);
    } catch (error) {
      await pool.query(
        `UPDATE test_runs SET status='FAILED', error_summary=$2, finished_at=now(), updated_at=now() WHERE id=$1`,
        [runId, `Queue enqueue failed: ${message(error)}`],
      );
      return actionFailure(`Run was created but could not be queued: ${message(error)}`);
    }

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_run",
      entityId: runId,
      action: "run.queued",
      details: { projectId, commandLabel: selected.label, source: "manual" },
    });

    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/runs");
    revalidatePath(`/runs/${runId}`);
    return actionSuccess(`Run #${runId} queued.`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function cancelRunAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireUser();
    const runId = parsePositiveId(formData.get("runId"), "runId");
    const run = await getRunByIdAdmin(runId);
    if (!run) return actionFailure("Run not found.");
    if (admin.role !== "tech_lead" && run.triggeredBy !== admin.id) {
      return actionFailure("You can only cancel a run requested by you or your team.");
    }
    if (admin.role === "tech_lead") await assertProject(run.projectId, admin.id);
    const ok = await requestRunCancel(runId);
    if (!ok) return actionFailure("Run cannot be cancelled in its current state.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "test_run",
      entityId: runId,
      action: "run.cancel_requested",
      details: { previousStatus: run.status },
    });

    revalidatePath(`/runs/${runId}`);
    revalidatePath("/runs");
    revalidatePath(`/projects/${run.projectId}`);
    return actionSuccess("Cancel requested.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
