"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../lib/auth/session";
import { pool } from "../../lib/db";
import { recordActivity } from "../../lib/data/activity";
import { createTester, setUserActive } from "../../lib/data/team";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseEmail, parsePositiveId, readText, ValidationError } from "../../lib/validation";

function message(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  const pg = error as { code?: string };
  if (pg.code === "23505") return "A user with that email already exists.";
  return "The request could not be completed.";
}

export async function createTesterAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const admin = await requireAdmin();
    const name = readText(formData, "name", { required: true, max: 120 });
    const email = parseEmail(formData.get("email"));

    const user = await createTester({ email, name });
    await recordActivity(pool, {
      actorId: admin.id,
      entityType: "user",
      entityId: Number(user.id),
      action: "user.created",
      details: { email: user.email, role: user.role },
    });

    revalidatePath("/team");
    revalidatePath("/dashboard");
    return actionSuccess("Tester created. They can sign in with the shared tester password configured on the server.");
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
    if (!user) return actionFailure("Tester not found.");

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
    return actionSuccess(isActive ? "Tester activated." : "Tester deactivated.");
  } catch (error) {
    return actionFailure(message(error));
  }
}
