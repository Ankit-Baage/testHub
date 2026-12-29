import { NextResponse } from "next/server";
import { auth } from "../../auth";
import { isAdmin, isTechLead } from "../../config/auth";
import type { SessionUser } from "./session";
import { userMustChangePassword } from "./users";

/** API-safe session read: returns null instead of redirecting. */
export async function getApiSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id || !session.user.email || !session.user.role) return null;
  return {
    id: session.user.id,
    email: session.user.email,
    role: session.user.role,
    name: session.user.name,
  };
}

export function apiError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function isApiAdmin(user: SessionUser | null): user is SessionUser {
  return !!user && isAdmin(user.role);
}

export async function requireApiUser(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const user = await getApiSessionUser();
  if (!user) return { error: apiError("Authentication required.", 401) };
  if (await userMustChangePassword(user.id)) {
    return { error: apiError("Change your temporary password before continuing.", 403) };
  }
  return { user };
}

export async function requireApiAdmin(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const result = await requireApiUser();
  if (result.error) return result;
  if (!isAdmin(result.user.role)) {
    return { error: apiError("Administrator access required.", 403) };
  }
  return result;
}

export async function requireApiTechLead(): Promise<
  { user: SessionUser; error?: never } | { user?: never; error: NextResponse }
> {
  const result = await requireApiUser();
  if (result.error) return result;
  if (!isTechLead(result.user.role)) {
    return { error: apiError("Tech Lead access required.", 403) };
  }
  return result;
}

