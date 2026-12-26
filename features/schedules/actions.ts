"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import {
  createSchedule,
  deleteSchedule,
  getScheduleByIdAdmin,
  nextRunAt,
  parseScheduleIntervalMinutes,
  setScheduleEnabled,
} from "../../lib/data/schedules";
import { getAllowedRunCommands } from "../../lib/queue/runs";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parsePositiveId, readText, ValidationError } from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  return "The request could not be completed.";
}

async function assertProject(projectId: number) {
  const result = await pool.query("SELECT id FROM projects WHERE id = $1 AND is_active = TRUE", [projectId]);
  if ((result.rowCount ?? 0) === 0) throw new ValidationError("Project not found.");
}

export async function createScheduleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const name = readText(formData, "name", { required: true, max: 120 });
    const commandLabel = readText(formData, "commandLabel", { required: true, max: 120 });
    const environmentName = readText(formData, "environmentName", { max: 120 });
    const interval = parseScheduleIntervalMinutes(
      readText(formData, "intervalMinutes", { required: true, max: 10 }),
    );
    if (!interval) return actionFailure("Schedule interval is invalid.");
    await assertProject(projectId);

    const selected = getAllowedRunCommands().find((c) => c.label === commandLabel);
    if (!selected) {
      return actionFailure("Selected command is not allowed. Configure TESTHUB_ALLOWED_RUN_COMMANDS on the server.");
    }

    const id = await createSchedule({
      projectId,
      name,
      commandLabel: selected.label,
      command: selected.command,
      workingDirectory: selected.workingDirectory ?? "",
      environmentName,
      intervalMinutes: interval,
      nextRunAt: nextRunAt(interval),
      createdBy: admin.id,
    });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "scheduled_run",
      entityId: id,
      action: "scheduled_run.created",
      details: { projectId, commandLabel: selected.label, intervalMinutes: interval },
    });

    revalidatePath("/schedules");
    revalidatePath("/runs");
    revalidatePath(`/projects/${projectId}`);
    return actionSuccess(`Schedule #${id} created. First run in ${interval} minute(s).`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function toggleScheduleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const id = parsePositiveId(formData.get("scheduleId"), "scheduleId");
    const enabledRaw = String(formData.get("enabled") ?? "").trim().toLowerCase();
    if (enabledRaw !== "true" && enabledRaw !== "false") return actionFailure("Invalid value.");

    const schedule = await getScheduleByIdAdmin(id);
    if (!schedule) return actionFailure("Schedule not found.");

    await setScheduleEnabled(id, enabledRaw === "true");
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "scheduled_run",
      entityId: id,
      action: enabledRaw === "true" ? "scheduled_run.enabled" : "scheduled_run.disabled",
      details: { projectId: schedule.projectId },
    });

    revalidatePath("/schedules");
    revalidatePath(`/projects/${schedule.projectId}`);
    return actionSuccess(enabledRaw === "true" ? "Schedule enabled." : "Schedule disabled.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function deleteScheduleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const id = parsePositiveId(formData.get("scheduleId"), "scheduleId");
    const schedule = await getScheduleByIdAdmin(id);
    if (!schedule) return actionFailure("Schedule not found.");

    await deleteSchedule(id);
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "scheduled_run",
      entityId: id,
      action: "scheduled_run.deleted",
      details: { projectId: schedule.projectId, commandLabel: schedule.commandLabel },
    });

    revalidatePath("/schedules");
    revalidatePath(`/projects/${schedule.projectId}`);
    return actionSuccess("Schedule deleted.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
