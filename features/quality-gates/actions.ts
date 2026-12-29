"use server";

import { revalidatePath } from "next/cache";
import { requireTechLead } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import {
  createQualityGatePolicy,
  deleteQualityGatePolicy,
  getQualityGatePolicyById,
  isQualityGatePolicyType,
  setQualityGatePolicyEnabled,
} from "../../lib/data/quality-gates";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parsePositiveId, readText, ValidationError } from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string };
  if (pg.code === "23503") return "The selected project was not found.";
  return "The request could not be completed.";
}

async function assertOwnedProject(projectId: number, techLeadId: string) {
  const project = await pool.query(
    `SELECT 1 FROM projects WHERE id = $1 AND tech_lead_id = $2 AND is_active = TRUE`,
    [projectId, techLeadId],
  );
  if (!project.rowCount) throw new ValidationError("Project not found in your team.");
}

export async function createQualityGatePolicyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const projectId = parsePositiveId(formData.get("projectId"), "projectId");
    const name = readText(formData, "name", { required: true, max: 120 });
    const policyTypeRaw = readText(formData, "policyType", { required: true, max: 80 }).toUpperCase();
    if (!isQualityGatePolicyType(policyTypeRaw)) {
      return actionFailure("Policy type is invalid.");
    }

    await assertOwnedProject(projectId, admin.id);

    const id = await createQualityGatePolicy({
      projectId,
      name,
      policyType: policyTypeRaw,
      createdBy: admin.id,
    });

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "quality_gate_policy",
      entityId: id,
      action: "quality_gate.created",
      details: { projectId, policyType: policyTypeRaw },
    });

    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/quality");
    return actionSuccess("Quality gate policy created.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function toggleQualityGatePolicyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const policyId = parsePositiveId(formData.get("policyId"), "policyId");
    const enabledRaw = String(formData.get("enabled") ?? "").trim().toLowerCase();
    if (enabledRaw !== "true" && enabledRaw !== "false") return actionFailure("Invalid value.");

    const policy = await getQualityGatePolicyById(policyId);
    if (!policy) return actionFailure("Policy not found.");
    await assertOwnedProject(policy.projectId, admin.id);

    await setQualityGatePolicyEnabled(policyId, enabledRaw === "true");
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "quality_gate_policy",
      entityId: policyId,
      action: enabledRaw === "true" ? "quality_gate.enabled" : "quality_gate.disabled",
      details: { projectId: policy.projectId },
    });

    revalidatePath(`/projects/${policy.projectId}`);
    revalidatePath("/quality");
    return actionSuccess(enabledRaw === "true" ? "Policy enabled." : "Policy disabled.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function deleteQualityGatePolicyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const admin = await requireTechLead();
    const policyId = parsePositiveId(formData.get("policyId"), "policyId");
    const policy = await getQualityGatePolicyById(policyId);
    if (!policy) return actionFailure("Policy not found.");
    await assertOwnedProject(policy.projectId, admin.id);

    await deleteQualityGatePolicy(policyId);
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "quality_gate_policy",
      entityId: policyId,
      action: "quality_gate.deleted",
      details: { projectId: policy.projectId, policyType: policy.policyType },
    });

    revalidatePath(`/projects/${policy.projectId}`);
    revalidatePath("/quality");
    return actionSuccess("Policy deleted.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
