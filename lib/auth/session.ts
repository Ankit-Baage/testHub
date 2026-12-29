import { io } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "../../auth";
import { authPaths, canManageTeamWork, isAdmin, isTechLead } from "../../config/auth";
import { userMustChangePassword } from "./users";

export type SessionUser = {
  id: string;
  email: string;
  role: string;
  name?: string | null;
};

// For pages and server actions: redirects if not logged in
export async function requireUser(options: { allowPasswordChange?: boolean } = {}) {
  // Auth.js v5 uses crypto.getRandomValues() internally after reading cookies.
  // Calling io() keeps session checks request-time under Partial Prefetching.
  await io();
  const session = await auth();
  if (!session?.user) redirect(authPaths.login);
  if (!options.allowPasswordChange && await userMustChangePassword(String(session.user.id))) {
    redirect(authPaths.changePassword);
  }
  return session.user as SessionUser;
}

// Admin-only pages and actions. Testers (including their own dashboards)
// are sent to their home page instead of an endless redirect loop.
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdmin(user.role)) redirect(isTechLead(user.role) ? authPaths.leadHome : authPaths.testerHome);
  return user;
}

export async function requireLeadOrAdmin() {
  const user = await requireUser();
  if (!canManageTeamWork(user.role)) redirect(authPaths.testerHome);
  return user;
}

export async function requireTechLead() {
  const user = await requireUser();
  if (!isTechLead(user.role)) redirect(isAdmin(user.role) ? authPaths.home : authPaths.testerHome);
  return user;
}

// Testers' area. Admins are intentionally allowed: they have every
// tester capability as well as their management features.
export async function requireTester() {
  return requireUser();
}

// Ownership check for user-scoped records. Project/module ownership is
// enforced by the Phase 3 data access layer, not by these redirect helpers.
export async function requireSelfOrAdmin(userId: string) {
  const user = await requireUser();
  if (user.id !== userId && !isAdmin(user.role)) redirect(authPaths.testerHome);
  return user;
}
