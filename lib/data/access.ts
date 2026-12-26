import "server-only";

import { pool } from "../db";
import type { AccessUser, ModuleGrant, ProjectGrant } from "../auth/permissions";
import {
  canAccessModule as evaluateModuleAccess,
  canAccessProject as evaluateProjectAccess,
  visibleProjectIds as evaluateVisibleProjectIds,
} from "../auth/permissions";

export async function loadGrants(userId: string): Promise<{
  projectGrants: ProjectGrant[];
  moduleGrants: ModuleGrant[];
}> {
  const [projects, modules] = await Promise.all([
    pool.query(
      `SELECT project_id, assignee_id
         FROM project_assignments
        WHERE is_active = TRUE AND assignee_id = $1`,
      [userId],
    ),
    pool.query(
      `SELECT module_id, project_id, assignee_id
         FROM test_assignments
        WHERE is_active = TRUE AND assignee_id = $1`,
      [userId],
    ),
  ]);

  return {
    projectGrants: projects.rows.map((row) => ({
      projectId: Number(row.project_id),
      assigneeId: String(row.assignee_id),
    })),
    moduleGrants: modules.rows.map((row) => ({
      moduleId: Number(row.module_id),
      projectId: Number(row.project_id),
      assigneeId: String(row.assignee_id),
    })),
  };
}

export async function loadVisibleProjectIds(user: AccessUser): Promise<number[] | null> {
  if (user.role === "admin") return null;
  const grants = await loadGrants(user.id);
  return evaluateVisibleProjectIds(user, grants.projectGrants, grants.moduleGrants);
}

/** Single-resource check used by pages, route handlers and mutations. */
export async function canAccessProject(
  user: AccessUser,
  projectId: number,
): Promise<boolean> {
  if (user.role === "admin") return true;
  const result = await pool.query(
    `SELECT 1
       FROM project_assignments
      WHERE is_active = TRUE AND project_id = $1 AND assignee_id = $2
      LIMIT 1`,
    [projectId, user.id],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function canAccessModule(
  user: AccessUser,
  input: { moduleId: number; projectId: number },
): Promise<boolean> {
  if (user.role === "admin") return true;
  const grants = await loadGrants(user.id);
  return evaluateModuleAccess(
    user,
    input,
    grants.projectGrants,
    grants.moduleGrants,
  );
}

/** Kept for symmetry with the pure helpers and for callers that already loaded grants. */
export function canAccessProjectWithGrants(
  user: AccessUser,
  projectId: number,
  grants: ProjectGrant[],
) {
  return evaluateProjectAccess(user, projectId, grants);
}
