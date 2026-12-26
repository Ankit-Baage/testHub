import { isAdmin } from "../../config/auth";

export type AccessUser = { id: string; role: string };

export type ProjectGrant = { projectId: number; assigneeId: string };
export type ModuleGrant = {
  moduleId: number;
  projectId: number;
  assigneeId: string;
};

export class AuthorizationError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export function assertAdmin(user: AccessUser | null | undefined): AccessUser {
  if (!user || !isAdmin(user.role)) throw new AuthorizationError();
  return user;
}

export function canAccessProject(
  user: AccessUser,
  projectId: number,
  projectGrants: readonly ProjectGrant[],
): boolean {
  if (isAdmin(user.role)) return true;
  return projectGrants.some(
    (grant) => grant.projectId === projectId && grant.assigneeId === user.id,
  );
}

export function canAccessModule(
  user: AccessUser,
  input: {
    moduleId: number;
    projectId: number;
  },
  projectGrants: readonly ProjectGrant[],
  moduleGrants: readonly ModuleGrant[],
): boolean {
  if (isAdmin(user.role)) return true;
  if (canAccessProject(user, input.projectId, projectGrants)) return true;
  return moduleGrants.some(
    (grant) =>
      grant.moduleId === input.moduleId &&
      grant.projectId === input.projectId &&
      grant.assigneeId === user.id,
  );
}

/** `null` means "all projects" (admin). An empty array means no access. */
export function visibleProjectIds(
  user: AccessUser,
  projectGrants: readonly ProjectGrant[],
  moduleGrants: readonly ModuleGrant[],
): number[] | null {
  if (isAdmin(user.role)) return null;
  const ids = new Set<number>();
  for (const grant of projectGrants) {
    if (grant.assigneeId === user.id) ids.add(grant.projectId);
  }
  for (const grant of moduleGrants) {
    if (grant.assigneeId === user.id) ids.add(grant.projectId);
  }
  return [...ids].sort((a, b) => a - b);
}
