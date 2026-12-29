"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { assignUserToTechLead, createTeamMember, removeTeamMember, setUserActive } from "../../lib/data/team";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseEmail, parsePositiveId, readText, ValidationError } from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string };
  if (pg.code === "23505") return "A user with that email already exists.";
  if (error instanceof Error) return error.message;
  return "The request could not be completed.";
}

export async function createTeamMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const name = readText(formData, "name", { required: true, max: 120 });
    const email = parseEmail(formData.get("email"));
    const roleValue = readText(formData, "role", { required: true });
    const allowedRoles = ["tech_lead", "frontend_engineer", "backend_engineer", "tester", "designer"] as const;
    if (!allowedRoles.some((role) => role === roleValue)) {
      throw new ValidationError("Choose a valid team role.");
    }
    const role = roleValue as (typeof allowedRoles)[number];
    const leadValue = String(formData.get("teamLeadId") ?? "").trim();
    const teamLeadId = leadValue ? parsePositiveId(leadValue, "teamLeadId") : null;
    if (role !== "tech_lead" && teamLeadId === null) {
      throw new ValidationError("Choose a Tech Lead for this team member.");
    }

    const user = await createTeamMember({ email, name, role, teamLeadId });
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "user",
      entityId: Number(user.id),
      action: "user.created",
      details: { email: user.email, role: user.role },
    });

    revalidatePath("/team");
    revalidatePath("/dashboard");
    return actionSuccess(`${role.replaceAll("_", " ")} account created and assigned to the selected team.`);
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function setUserActiveAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const userId = parsePositiveId(formData.get("userId"), "userId");
    const active = readText(formData, "active", { required: true });
    if (active !== "true" && active !== "false") {
      throw new ValidationError("Active value is invalid.");
    }
    const isActive = active === "true";

    const user = await setUserActive({ userId, isActive });
    if (!user) return actionFailure("Team member not found.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "user",
      entityId: Number(user.id),
      action: isActive ? "user.activated" : "user.deactivated",
      details: { email: user.email },
    });

    revalidatePath("/team");
    revalidatePath(`/team/${userId}`);
    revalidatePath("/dashboard");
    return actionSuccess(isActive ? "Team member activated." : "Team member deactivated.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function assignUserToTechLeadAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const userId = parsePositiveId(formData.get("userId"), "userId");
    const leadValue = String(formData.get("teamLeadId") ?? "").trim();
    const techLeadId = leadValue ? parsePositiveId(leadValue, "teamLeadId") : null;
    const user = await assignUserToTechLead({ userId, techLeadId });
    if (!user) return actionFailure("Choose an active Tech Lead and a team member.");

    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "user",
      entityId: Number(user.id),
      action: "user.team_lead_changed",
      details: { email: user.email, techLeadId },
    });
    revalidatePath("/team");
    revalidatePath(`/team/${userId}`);
    revalidatePath("/work");
    return actionSuccess(techLeadId ? "Team Lead assignment updated." : "Member removed from Tech Lead team.");
  } catch (error) {
    return actionFailure(message(error));
  }
}

export async function removeTeamMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const userId = parsePositiveId(formData.get("userId"), "userId");
    const user = await removeTeamMember(userId);
    if (!user) return actionFailure("Team member not found.");
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "user",
      entityId: Number(user.id),
      action: "user.removed",
      details: { email: user.email, role: user.role },
    });
    revalidatePath("/team");
    revalidatePath("/dashboard");
    revalidatePath("/work");
    return actionSuccess("Team member removed. Their existing project and report history was preserved.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
