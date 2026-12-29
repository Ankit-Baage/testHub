"use server";

import { cookies, headers } from "next/headers";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { authCookies, authPaths, authSession, isAdmin, isTechLead } from "../../config/auth";
import { signIn, signOut } from "../../auth";
import { findActiveUserByEmail } from "../../lib/auth/users";
import { hashPasswordAsync } from "../../lib/auth/password";
import { updateUserPasswordHash } from "../../lib/auth/users";
import { requireUser } from "../../lib/auth/session";
import {
  buildResetUrl,
  consumePasswordResetToken,
  issuePasswordResetToken,
} from "../../lib/auth/password-reset";
import { validateNewPassword } from "../../lib/auth/password-reset-utils";
import { clearFailures, isBlocked, recordFailure } from "../../lib/auth/rate-limit";
import { recordActivity } from "../../lib/data/activity";
import { pool } from "../../lib/db";
import { actionFailure, actionSuccess, type ActionState } from "../../lib/action-state";
import { parseEmail, ValidationError } from "../../lib/validation";

export type LoginActionState = {
  ok: boolean;
  errorCode?: "INVALID_CREDENTIALS" | "RATE_LIMITED" | "NETWORK" | "VALIDATION";
  message: string;
  email: string;
};

/** Sign in with the user's password (or role credential fallback) and route by role. */
export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  // The role is only used to choose a landing page after a successful sign-in.
  const user = await findActiveUserByEmail(email);
  const destination = user && isAdmin(user.role)
    ? authPaths.home
    : user && isTechLead(user.role)
      ? authPaths.leadHome
      : authPaths.testerHome;
  const signInDestination = user?.mustChangePassword ? authPaths.changePassword : destination;

  try {
    await signIn("credentials", { email, password, redirectTo: signInDestination });
  } catch (error) {
    if (error instanceof AuthError) redirect("/login?error=1");
    throw error;
  }
}

export async function loginWithStateAction(
  _prev: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const remember = formData.get("remember") === "on";

  if (!email) {
    return { ok: false, errorCode: "VALIDATION", message: "Enter your email address", email };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, errorCode: "VALIDATION", message: "Enter a valid email, like name@example.com", email };
  }
  if (!password) {
    return { ok: false, errorCode: "VALIDATION", message: "Enter your password", email };
  }

  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || hdrs.get("x-real-ip") || "local";
  const rateKey = `login:${ip}:${email.toLowerCase()}`;

  if (isBlocked(rateKey)) {
    return {
      ok: false,
      errorCode: "RATE_LIMITED",
      message: "Too many attempts. Try again in 5 minutes.",
      email,
    };
  }

  let destination: string = authPaths.testerHome;
  try {
    const user = await findActiveUserByEmail(email);
    destination = user && isAdmin(user.role)
      ? authPaths.home
      : user && isTechLead(user.role)
        ? authPaths.leadHome
        : authPaths.testerHome;
    if (user?.mustChangePassword) destination = authPaths.changePassword;
  } catch {
    return {
      ok: false,
      errorCode: "NETWORK",
      message: "Couldn't connect. Check your internet and try again.",
      email,
    };
  }

  let redirectUrl: string;
  try {
    redirectUrl = await signIn("credentials", {
      email,
      password,
      redirect: false,
      redirectTo: destination,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      recordFailure(rateKey);
      if (isBlocked(rateKey)) {
        return {
          ok: false,
          errorCode: "RATE_LIMITED",
          message: "Too many attempts. Try again in 5 minutes.",
          email,
        };
      }
      return {
        ok: false,
        errorCode: "INVALID_CREDENTIALS",
        message: "Incorrect email or password",
        email,
      };
    }
    const digest = (error as { digest?: string } | null)?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
      clearFailures(rateKey);
      throw error;
    }
    return {
      ok: false,
      errorCode: "NETWORK",
      message: "Couldn't connect. Check your internet and try again.",
      email,
    };
  }

  const resultUrl = new URL(redirectUrl, hdrs.get("origin") ?? "http://localhost");
  if (resultUrl.searchParams.has("error")) {
    recordFailure(rateKey);
    if (isBlocked(rateKey)) {
      return {
        ok: false,
        errorCode: "RATE_LIMITED",
        message: "Too many attempts. Try again in 5 minutes.",
        email,
      };
    }
    return {
      ok: false,
      errorCode: "INVALID_CREDENTIALS",
      message: "Incorrect email or password",
      email,
    };
  }

  // Auth.js applies its configured seven-day lifetime to every login. Make
  // unchecked logins browser-session cookies and keep checked logins for that
  // configured duration.
  const cookieJar = await cookies();
  const sessionNames = [authCookies.session, authCookies.sessionSecure];
  const sessionCookies = cookieJar.getAll().filter(({ name }) =>
    sessionNames.some((baseName) => name === baseName || name.startsWith(`${baseName}.`)),
  );
  for (const cookie of sessionCookies) {
    cookieJar.set(cookie.name, cookie.value, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: cookie.name.startsWith("__Secure-"),
      ...(remember ? { maxAge: authSession.maxAgeSeconds } : {}),
    });
  }

  clearFailures(rateKey);
  redirect(destination);
}

export async function signOutAction() {
  await signOut({ redirectTo: authPaths.login });
}

export async function changeTemporaryPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser({ allowPasswordChange: true });
  const password = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const validationError = validateNewPassword(password, confirmPassword);
  if (validationError) return actionFailure(validationError);
  if (password === "Pass@123") return actionFailure("Choose a password different from the temporary password.");

  try {
    const passwordHash = await hashPasswordAsync(password);
    await updateUserPasswordHash(user.id, passwordHash);
    await recordActivity(pool, {
      actorId: user.id,
      entityType: "user",
      entityId: Number(user.id),
      action: "user.initial_password_changed",
      details: {},
    });
  } catch (error) {
    console.error("Initial password change failed:", error);
    return actionFailure("Could not update your password. Please try again.");
  }

  const destination = isAdmin(user.role)
    ? authPaths.home
    : isTechLead(user.role)
      ? authPaths.leadHome
      : authPaths.testerHome;
  redirect(destination);
}

export async function requestPasswordResetAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  let email: string;
  try {
    email = parseEmail(formData.get("email"));
  } catch (error) {
    return actionFailure(
      error instanceof ValidationError ? error.message : "Please enter a valid email address.",
    );
  }

  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || hdrs.get("x-real-ip") || "local";
  const rateKey = `reset:${ip}:${email}`;

  if (isBlocked(rateKey)) {
    return actionFailure("Too many reset requests. Please wait a few minutes and try again.");
  }
  recordFailure(rateKey);

  try {
    const user = await findActiveUserByEmail(email);
    if (user) {
      const { token, expiresAt } = await issuePasswordResetToken(user.id);
      const origin = hdrs.get("origin") ?? undefined;
      const resetUrl = buildResetUrl(token, origin);

      await recordActivity(pool, {
        actorId: user.id,
        entityType: "user",
        entityId: Number(user.id),
        action: "user.password_reset_requested",
        details: { expiresAt: expiresAt.toISOString() },
      });

      // Local-first delivery hook: print the single-use reset link in the server
      // terminal in non-production environments until SMTP is configured.
      if (process.env.NODE_ENV !== "production") {
        console.info(`[DevCrew password reset] ${user.email}: ${resetUrl}`);
      }
    }
  } catch (error) {
    console.error("Password reset request error:", error);
    return actionFailure("Could not process your request right now. Please try again.");
  }

  // Always return a generic message to avoid revealing which emails exist.
  return actionSuccess(
    "If an active account matches that email, a password reset link has been issued. Check your inbox (or the server log in local development).",
  );
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const rawToken = String(formData.get("token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!rawToken) {
    return actionFailure("Reset link is missing or invalid.");
  }

  const passwordError = validateNewPassword(password, confirmPassword);
  if (passwordError) {
    return actionFailure(passwordError);
  }

  let consumed: { userId: string; email: string } | null = null;
  try {
    consumed = await consumePasswordResetToken({ rawToken, newPassword: password });
    if (!consumed) {
      return actionFailure("This reset link is invalid or has expired. Please request a new one.");
    }

    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
    const ip = forwarded || hdrs.get("x-real-ip") || "local";
    clearFailures(`${ip}:${consumed.email.toLowerCase()}`);
    clearFailures(`reset:${ip}:${consumed.email.toLowerCase()}`);

    await recordActivity(pool, {
      actorId: consumed.userId,
      entityType: "user",
      entityId: Number(consumed.userId),
      action: "user.password_reset_completed",
      details: {},
    });
  } catch (error) {
    console.error("Password reset error:", error);
    return actionFailure("Could not update your password. Please try again.");
  }

  redirect("/login?reset=1");
}


