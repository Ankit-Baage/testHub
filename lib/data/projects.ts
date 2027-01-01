import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";
import { isTechLead } from "../../config/auth";
import { loadVisibleProjectIds } from "./access";
import type { ProjectSourceType } from "../projects/source";
import type { ModulePhase, ProjectPhase } from "./types";

export type ProjectRow = {
  id: number;
  name: string;
  code: string;
  description: string;
  status: string;
  phase: ProjectPhase;
  isActive: boolean;
  sourceType: ProjectSourceType | null;
  sourceLocation: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProjectOverviewRow = ProjectRow & {
  assignedAt: Date | null;
  assignedMemberIds: string[];
  assignedMemberNames: string[];
  techLeadNames: string[];
  totalAssignments: number;
  approvedAssignments: number;
  startedAssignments: number;
  completionPercent: number;
};

export type ModuleRow = {
  id: number;
  projectId: number;
  name: string;
  code: string;
  description: string;
  phase: ModulePhase;
  isActive: boolean;
  createdAt: Date;
};

const PROJECT_COLUMNS = `p.id, p.name, p.code, p.description, p.status, p.is_active,
  p.source_type, p.source_location, p.phase, p.created_at, p.updated_at`;

function mapProject(row: Record<string, unknown>): ProjectRow {
  return {
    id: Number(row.id),
    name: String(row.name),
    code: String(row.code),
    description: String(row.description ?? ""),
    status: String(row.status),
    phase: String(row.phase ?? "PLANNING") as ProjectPhase,
    isActive: Boolean(row.is_active),
    sourceType: (row.source_type as ProjectSourceType | null) ?? null,
    sourceLocation: row.source_location ? String(row.source_location) : null,
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

export async function listProjectsForUser(user: AccessUser): Promise<ProjectRow[]> {
  const visible = await loadVisibleProjectIds(user);
  if (visible !== null && visible.length === 0) return [];

  const params: unknown[] = [];
  let where = "WHERE p.is_active = TRUE";
  if (visible !== null) {
    params.push(visible);
    where += ` AND p.id = ANY($${params.length}::bigint[])`;
  }

  const result = await pool.query(
    `SELECT ${PROJECT_COLUMNS}
       FROM projects p
       ${where}
      ORDER BY p.name ASC, p.id ASC`,
    params,
  );
  return result.rows.map(mapProject);
}

export async function listProjectOverviewsForUser(user: AccessUser): Promise<ProjectOverviewRow[]> {
  const visible = await loadVisibleProjectIds(user);
  if (visible !== null && visible.length === 0) return [];

  const params: unknown[] = [];
  let where = "WHERE p.is_active = TRUE";
  if (visible !== null) {
    params.push(visible);
    where += ` AND p.id = ANY($${params.length}::bigint[])`;
  }

  const result = await pool.query(
    `SELECT ${PROJECT_COLUMNS},
            lead.name AS tech_lead_name,
            COALESCE(stats.total_assignments, 0)::int AS total_assignments,
            COALESCE(stats.approved_assignments, 0)::int AS approved_assignments,
            COALESCE(stats.started_assignments, 0)::int AS started_assignments,
            assign_dates.assigned_at,
            COALESCE(assign_dates.assignee_ids, ARRAY[]::text[]) AS assigned_member_ids,
            COALESCE(all_assignees.assignee_names, ARRAY[]::text[]) AS assigned_member_names
       FROM projects p
       LEFT JOIN users lead ON lead.id = p.tech_lead_id
       LEFT JOIN (
         SELECT assignments.project_id,
                COUNT(*) FILTER (WHERE assignments.is_active = TRUE)::int AS total_assignments,
                COUNT(*) FILTER (WHERE assignments.is_active = TRUE AND assignments.status = 'APPROVED')::int AS approved_assignments,
                COUNT(*) FILTER (WHERE assignments.is_active = TRUE AND assignments.status NOT IN ('NOT_STARTED', 'ASSIGNED'))::int AS started_assignments
           FROM (
             SELECT project_id, is_active, status FROM project_assignments
             UNION ALL
             SELECT project_id, is_active, status FROM test_assignments
             UNION ALL
             SELECT project_id, is_active, status FROM testing_assignments
           ) assignments
          GROUP BY assignments.project_id
       ) stats ON stats.project_id = p.id
       LEFT JOIN (
         SELECT assignments.project_id,
                MIN(assignments.created_at) FILTER (WHERE assignments.is_active = TRUE) AS assigned_at,
                ARRAY_AGG(DISTINCT assignments.assignee_id ORDER BY assignments.assignee_id)
                  FILTER (WHERE assignments.is_active = TRUE) AS assignee_ids
           FROM (
             SELECT project_id, created_at, is_active, assignee_id::text AS assignee_id FROM project_assignments
             UNION ALL
             SELECT project_id, created_at, is_active, assignee_id::text AS assignee_id FROM test_assignments
             UNION ALL
             SELECT project_id, created_at, is_active, tester_id::text AS assignee_id FROM testing_assignments
           ) assignments
          GROUP BY assignments.project_id
       ) assign_dates ON assign_dates.project_id = p.id
       LEFT JOIN (
         SELECT assigned.project_id,
                ARRAY_AGG(DISTINCT assigned.assignee_name ORDER BY assigned.assignee_name) AS assignee_names
           FROM (
             SELECT pa.project_id, u.name AS assignee_name
               FROM project_assignments pa JOIN users u ON u.id = pa.assignee_id
              WHERE pa.is_active = TRUE
             UNION ALL
             SELECT ta.project_id, u.name AS assignee_name
               FROM test_assignments ta JOIN users u ON u.id = ta.assignee_id
              WHERE ta.is_active = TRUE
             UNION ALL
             SELECT qa.project_id, u.name AS assignee_name
               FROM testing_assignments qa JOIN users u ON u.id = qa.tester_id
              WHERE qa.is_active = TRUE
           ) assigned
          GROUP BY assigned.project_id
       ) all_assignees ON all_assignees.project_id = p.id
       ${where}
      ORDER BY p.name ASC, p.id ASC`,
    params,
  );

  return result.rows.map((row) => {
    const total = Number(row.total_assignments ?? 0);
    const approved = Number(row.approved_assignments ?? 0);
    const started = Number(row.started_assignments ?? 0);
    const completionPercent = total > 0 ? Math.round((approved / total) * 100) : 0;
    const techLeadName = row.tech_lead_name ? String(row.tech_lead_name) : null;
    return {
      ...mapProject(row),
      assignedAt: (row.assigned_at as Date | null) ?? null,
      assignedMemberIds: Array.isArray(row.assigned_member_ids) ? row.assigned_member_ids.map(String) : [],
      assignedMemberNames: Array.isArray(row.assigned_member_names) ? row.assigned_member_names.map(String) : [],
      techLeadNames: techLeadName ? [techLeadName] : [],
      totalAssignments: total,
      approvedAssignments: approved,
      startedAssignments: started,
      completionPercent,
    };
  });
}

export async function getProjectById(
  user: AccessUser,
  projectId: number,
): Promise<ProjectRow | null> {
  const visible = await loadVisibleProjectIds(user);
  if (visible !== null && !visible.includes(projectId)) return null;

  const result = await pool.query(
    `SELECT id, name, code, description, status, is_active,
            source_type, source_location, phase, created_at, updated_at
       FROM projects
      WHERE id = $1 AND is_active = TRUE`,
    [projectId],
  );
  const row = result.rows[0];
  return row ? mapProject(row) : null;
}

export async function createProject(input: {
  organizationId: number;
  name: string;
  code: string;
  description: string;
  createdBy: string;
  techLeadId?: number | null;
  sourceType?: ProjectSourceType | null;
  sourceLocation?: string | null;
  phase?: ProjectPhase;
}): Promise<ProjectRow> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO projects (organization_id, name, code, description, created_by, tech_lead_id, source_type, source_location, phase)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, name, code, description, status, is_active,
                 source_type, source_location, phase, created_at, updated_at`,
      [
        input.organizationId,
        input.name,
        input.code,
        input.description,
        input.createdBy,
        input.techLeadId ?? null,
        input.sourceType ?? null,
        input.sourceLocation ?? null,
        input.phase ?? "PLANNING",
      ],
    );
    const project = mapProject(result.rows[0]);
    await client.query("COMMIT");
    return project;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function updateProject(input: {
  projectId: number;
  name: string;
  code: string;
  description: string;
  status: string;
  phase?: ProjectPhase;
  sourceType?: ProjectSourceType | null;
  sourceLocation?: string | null;
  updateSource?: boolean;
}): Promise<ProjectRow | null> {
  const result = await pool.query(
    `UPDATE projects
        SET name = $2, code = $3, description = $4, status = $5, phase = $6,
            source_type = CASE WHEN $7 THEN $8 ELSE source_type END,
            source_location = CASE WHEN $7 THEN $9 ELSE source_location END,
            updated_at = now()
      WHERE id = $1 AND is_active = TRUE
      RETURNING id, name, code, description, status, is_active,
                source_type, source_location, phase, created_at, updated_at`,
    [
      input.projectId,
      input.name,
      input.code,
      input.description,
      input.status,
      input.phase ?? "PLANNING",
      Boolean(input.updateSource),
      input.sourceType ?? null,
      input.sourceLocation ?? null,
    ],
  );
  const row = result.rows[0];
  return row ? mapProject(row) : null;
}

export async function listEnvironments(projectId: number) {
  const result = await pool.query(
    `SELECT id, project_id, name, code, description, is_active, created_at
       FROM environments
      WHERE project_id = $1 AND is_active = TRUE
      ORDER BY name ASC, id ASC`,
    [projectId],
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    projectId: Number(row.project_id),
    name: String(row.name),
    code: String(row.code),
    description: String(row.description ?? ""),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
  }));
}

export async function createEnvironment(input: {
  projectId: number;
  name: string;
  code: string;
  description: string;
}) {
  const result = await pool.query(
    `INSERT INTO environments (project_id, name, code, description)
     VALUES ($1, $2, $3, $4)
     RETURNING id, project_id, name, code, description, is_active, created_at`,
    [input.projectId, input.name, input.code, input.description],
  );
  const row = result.rows[0];
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    name: String(row.name),
    code: String(row.code),
    description: String(row.description ?? ""),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
  };
}

export async function listModulesForUser(user: AccessUser, projectId: number) {
  const admin = isAdmin(user.role);
  const techLead = isTechLead(user.role);
  const params: unknown[] = [projectId];
  let access = "";
  const activeOnly = admin || techLead ? "" : "AND m.is_active = TRUE";
  if (techLead) {
    params.push(user.id);
    access = `AND EXISTS (SELECT 1 FROM projects p WHERE p.id = m.project_id AND p.tech_lead_id = $2)`;
  } else if (!admin) {
    params.push(user.id);
    access = `
      AND (
        EXISTS (
          SELECT 1 FROM project_assignments pa
           WHERE pa.project_id = m.project_id
             AND pa.assignee_id = $2
             AND pa.is_active = TRUE
        )
        OR EXISTS (
          SELECT 1 FROM test_assignments ta
           WHERE ta.module_id = m.id
             AND ta.assignee_id = $2
             AND ta.is_active = TRUE
        )
        OR EXISTS (
          SELECT 1 FROM testing_assignments qa
           WHERE qa.project_id = m.project_id AND qa.scope = 'PROJECT'
             AND qa.tester_id = $2 AND qa.is_active = TRUE
        )
        OR EXISTS (
          SELECT 1 FROM testing_assignments qa
           WHERE qa.module_id = m.id AND qa.project_id = m.project_id AND qa.scope = 'MODULE'
             AND qa.tester_id = $2 AND qa.is_active = TRUE
        )
      )`;
  }

  const result = await pool.query(
    `SELECT m.id, m.project_id, m.name, m.code, m.description, m.phase, m.is_active, m.created_at
       FROM modules m
      WHERE m.project_id = $1 ${activeOnly}
      ${access}
      ORDER BY m.created_at ASC, m.id ASC`,
    params,
  );
  return result.rows.map((row) => ({
    id: Number(row.id),
    projectId: Number(row.project_id),
    name: String(row.name),
    code: String(row.code),
    description: String(row.description ?? ""),
    phase: String(row.phase ?? "PLANNING") as ModulePhase,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
  }));
}

export async function createModule(input: {
  projectId: number;
  name: string;
  code: string;
  description: string;
  phase?: ModulePhase;
}) {
  const result = await pool.query(
    `INSERT INTO modules (project_id, name, code, description, phase)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, project_id, name, code, description, phase, is_active, created_at`,
    [input.projectId, input.name, input.code, input.description, input.phase ?? "PLANNING"],
  );
  const row = result.rows[0];
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    name: String(row.name),
    code: String(row.code),
    description: String(row.description ?? ""),
    phase: String(row.phase ?? "PLANNING") as ModulePhase,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
  };
}

export async function updateModule(input: {
  projectId: number;
  moduleId: number;
  name: string;
  code: string;
  description: string;
  phase: ModulePhase;
}) {
  const result = await pool.query(
    `UPDATE modules
        SET name = $3, code = $4, description = $5, phase = $6, updated_at = now()
      WHERE id = $1 AND project_id = $2 AND is_active = TRUE
      RETURNING id, project_id, name, code, description, phase, is_active, created_at`,
    [input.moduleId, input.projectId, input.name, input.code, input.description, input.phase],
  );
  const row = result.rows[0];
  return row ? {
    id: Number(row.id),
    projectId: Number(row.project_id),
    name: String(row.name),
    code: String(row.code),
    description: String(row.description ?? ""),
    phase: String(row.phase ?? "PLANNING") as ModulePhase,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
  } : null;
}

export async function getModuleById(moduleId: number) {
  const result = await pool.query(
    `SELECT id, project_id, name, code, description, phase, is_active, created_at
       FROM modules
      WHERE id = $1 AND is_active = TRUE`,
    [moduleId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    name: String(row.name),
    code: String(row.code),
    description: String(row.description ?? ""),
    phase: String(row.phase ?? "PLANNING") as ModulePhase,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
  };
}
