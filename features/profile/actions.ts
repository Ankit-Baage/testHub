"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../../lib/auth/session";
import {
  getUserProfileById,
  updateUserPasswordHash,
  updateUserProfile,
} from "../../lib/auth/users";
import {
  getRoleCredentialHash,
  hashPasswordAsync,
  verifyPassword,
} from "../../lib/auth/password";
import { validateNewPassword } from "../../lib/auth/password-reset-utils";
import {
  AvatarUploadError,
  deleteAvatarFile,
  saveAvatarFile,
} from "../../lib/data/avatars";
import { recordActivity } from "../../lib/data/activity";
import { pool } from "../../lib/db";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseYearOfJoining, readText, ValidationError } from "../../lib/validation";

export async function updateProfileAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const sessionUser = await requireUser();
    const existing = await getUserProfileById(sessionUser.id);
    if (!existing) {
      return actionFailure("User account could not be found.");
    }

    const name = readText(formData, "name", { required: true, max: 120 });
    const designation = readText(formData, "designation", { required: false, max: 100 });
    const yearOfJoining = parseYearOfJoining(formData.get("yearOfJoining"));
    const removeAvatar = formData.get("removeAvatar") === "true";

    const rawAvatar = formData.get("avatar");
    let nextAvatarPath: string | null | undefined = undefined;
    let newlyUploadedPath: string | null = null;
    let oldAvatarToDelete: string | null = null;

    if (rawAvatar instanceof File && rawAvatar.size > 0) {
      const arrayBuffer = await rawAvatar.arrayBuffer();
      const bytes = Buffer.from(arrayBuffer);
      newlyUploadedPath = await saveAvatarFile({
        bytes,
        declaredMimeType: rawAvatar.type || "",
      });
      nextAvatarPath = newlyUploadedPath;
      oldAvatarToDelete = existing.avatarPath;
    } else if (removeAvatar && existing.avatarPath) {
      nextAvatarPath = null;
      oldAvatarToDelete = existing.avatarPath;
    }

    let updated;
    try {
      updated = await updateUserProfile({
        userId: sessionUser.id,
        name,
        designation,
        yearOfJoining,
        avatarPath: nextAvatarPath,
      });
    } catch (error) {
      if (newlyUploadedPath) {
        await deleteAvatarFile(newlyUploadedPath);
      }
      throw error;
    }

    if (!updated) {
      if (newlyUploadedPath) {
        await deleteAvatarFile(newlyUploadedPath);
      }
      return actionFailure("Could not update profile.");
    }

    if (oldAvatarToDelete && oldAvatarToDelete !== nextAvatarPath) {
      await deleteAvatarFile(oldAvatarToDelete);
    }

    await recordActivity(pool, {
      actorId: sessionUser.id,
      entityType: "user",
      entityId: Number(sessionUser.id),
      action: "user.profile_updated",
      details: {
        designation: updated.designation,
        yearOfJoining: updated.yearOfJoining,
        avatarUpdated: nextAvatarPath !== undefined,
      },
    });

    revalidatePath("/profile");
    revalidatePath("/team");
    revalidatePath(`/team/${sessionUser.id}`);
    revalidatePath("/dashboard");
    revalidatePath("/my-dashboard");

    return actionSuccess("Profile updated successfully.");
  } catch (error) {
    if (error instanceof ValidationError || error instanceof AvatarUploadError) {
      return actionFailure(error.message);
    }
    console.error("Profile update failed:", error);
    return actionFailure("Could not save profile changes. Please try again.");
  }
}

export async function changePasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const sessionUser = await requireUser();
    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (!currentPassword) {
      return actionFailure("Please enter your current password.");
    }

    const validationError = validateNewPassword(newPassword, confirmPassword);
    if (validationError) {
      return actionFailure(validationError);
    }

    const result = await pool.query(
      "SELECT role, password_hash FROM users WHERE id = $1 AND is_active = TRUE",
      [sessionUser.id],
    );
    const row = result.rows[0];
    if (!row) return actionFailure("User account could not be found.");

    let expectedHash: string;
    if (row.password_hash) {
      expectedHash = String(row.password_hash);
    } else {
      try {
        expectedHash = getRoleCredentialHash(String(row.role));
      } catch {
        return actionFailure("Current password could not be verified.");
      }
    }

    const matches = await verifyPassword(currentPassword, expectedHash);
    if (!matches) {
      return actionFailure("Current password is incorrect.");
    }

    const newHash = await hashPasswordAsync(newPassword);
    await updateUserPasswordHash(sessionUser.id, newHash);

    await recordActivity(pool, {
      actorId: sessionUser.id,
      entityType: "user",
      entityId: Number(sessionUser.id),
      action: "user.password_changed",
      details: {},
    });

    revalidatePath("/profile");
    return actionSuccess("Your password has been updated.");
  } catch (error) {
    console.error("Password change failed:", error);
    return actionFailure("Could not update your password. Please try again.");
  }
}
