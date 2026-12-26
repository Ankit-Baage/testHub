"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import {
  deleteCiWebhookConfig,
  getCiWebhookConfigForAdmin,
  setCiWebhookEnabled,
  upsertCiWebhookConfig,
} from "../../lib/data/webhooks";
import { isCiWebhookEvent, type CiWebhookEvent } from "../../lib/webhooks/payload";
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

export async function upsertCiWebhookConfigAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const sourceName = readText(formData, "sourceName", { required: true, max: 80 }).toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{0,79}$/.test(sourceName)) {
      return actionFailure("Source may contain only letters, numbers, dots, underscores and hyphens.");
    }

    const rawEvents = formData.getAll("events").map((value) => String(value).trim().toUpperCase());
    if (rawEvents.length === 0) return actionFailure("Select at least one event.");
    if (rawEvents.some((event) => !isCiWebhookEvent(event))) {
      return actionFailure("An event is not allowed.");
    }
    const allowedEvents = [...new Set(rawEvents)] as CiWebhookEvent[];
    await assertProject(projectId);

    await upsertCiWebhookConfig({ projectId, sourceName, allowedEvents, createdBy: admin.id });
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "ci_webhook_config",
      entityId: projectId,
      action: "ci_webhook.config_upserted",
      details: { sourceName, allowedEvents },
    });

    revalidatePath("/webhooks");
    revalidatePath(`/projects/${projectId}`);
    return actionSuccess("Webhook configuration saved and enabled.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function toggleCiWebhookConfigAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const enabledRaw = String(formData.get("enabled") ?? "").trim().toLowerCase();
    if (enabledRaw !== "true" && enabledRaw !== "false") return actionFailure("Invalid value.");

    const config = await getCiWebhookConfigForAdmin(projectId);
    if (!config) return actionFailure("Webhook configuration not found.");

    await setCiWebhookEnabled(projectId, enabledRaw === "true");
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "ci_webhook_config",
      entityId: projectId,
      action: enabledRaw === "true" ? "ci_webhook.enabled" : "ci_webhook.disabled",
    });

    revalidatePath("/webhooks");
    return actionSuccess(enabledRaw === "true" ? "Webhook enabled." : "Webhook disabled.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function deleteCiWebhookConfigAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const config = await getCiWebhookConfigForAdmin(projectId);
    if (!config) return actionFailure("Webhook configuration not found.");

    await deleteCiWebhookConfig(projectId);
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "ci_webhook_config",
      entityId: projectId,
      action: "ci_webhook.deleted",
      details: { sourceName: config.sourceName },
    });

    revalidatePath("/webhooks");
    return actionSuccess("Webhook configuration deleted.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
