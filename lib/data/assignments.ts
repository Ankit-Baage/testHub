import "server-only";

import { pool } from "../db";
import { assignmentCompletedStatus, type AssignmentStatus } from "./types";

export type ProjectAssignmentRow = {
  id: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  assigneeId: string;
  assigneeName: string;
  assigneeEmail: string;
  assignedBy: string;
  assignedByName: string;
  status: AssignmentStatus;
  dueDate: string | null;
  note: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ModuleAssignmentRow = {
  id: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  moduleId: number;
  moduleName: string;
  moduleCode: string;
  assigneeId: string;
  assigneeName: string;
  assigneeEmail: string;
  assignedBy: string;
  assignedByName: string;
  status: AssignmentStatus;
  dueDate: string | null;
  note: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function mapProjectAssignment(row: Record<string, unknown>): ProjectAssignmentRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    projectCode: String(row.project_code),
    assigneeId: String(row.assignee_id),
    assigneeName: String(row.assignee_name),
    assigneeEmail: String(row.assignee_email),
    assignedBy: String(row.assigned_by),
    assignedByName: String(row.assigned_by_name),
    status: row.status as AssignmentStatus,
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
    note: String(row.note ?? ""),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

function mapModuleAssignment(row: Record<string, unknown>): ModuleAssignmentRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    projectCode: String(row.project_code),
    moduleId: Number(row.module_id),
    moduleName: String(row.module_name),
    moduleCode: String(row.module_code),
    assigneeId: String(row.assignee_id),
    assigneeName: String(row.assignee_name),
    assigneeEmail: String(row.assignee_email),
    assignedBy: String(row.assigned_by),
    assignedByName: String(row.assigned_by_name),
    status: row.status as AssignmentStatus,
    dueDate: row.due_date ? String(row.due_date).slice(0, 10) : null,
    note: String(row.note ?? ""),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

const projectAssignmentSelect = `
  SELECT pa.id, pa.project_id, p.name AS project_name, p.code AS project_code,
         pa.assignee_id, u.name AS assignee_name, u.email AS assignee_email,
         pa.assigned_by, ab.name AS assigned_by_name,
         pa.status, pa.due_date, pa.note, pa.is_active, pa.created_at, pa.updated_at
    FROM project_assignments pa
    JOIN projects p ON p.id = pa.project_id
    JOIN users u ON u.id = pa.assignee_id
    JOIN users ab ON ab.id = pa.assigned_by`;

const moduleAssignmentSelect = `
  SELECT ta.id, ta.project_id, p.name AS project_name, p.code AS project_code,
         ta.module_id, m.name AS module_name, m.code AS module_code,
         ta.assignee_id, u.name AS assignee_name, u.email AS assignee_email,
         ta.assigned_by, ab.name AS assigned_by_name,
         ta.status, ta.due_date, ta.note, ta.is_active, ta.created_at, ta.updated_at
    FROM test_assignments ta
    JOIN projects p ON p.id = ta.project_id
    JOIN modules m ON m.id = ta.module_id
    JOIN users u ON u.id = ta.assignee_id
    JOIN users ab ON ab.id = ta.assigned_by`;

export async function listProjectAssignmentsForProject(projectId: number) {
  const result = await pool.query(
    `${projectAssignmentSelect}
      WHERE pa.project_id = $1
      ORDER BY pa.is_active DESC, u.name ASC, pa.id DESC`,
    [projectId],
  );
  return result.rows.map(mapProjectAssignment);
}

export async function listModuleAssignmentsForProject(projectId: number) {
  const result = await pool.query(
    `${moduleAssignmentSelect}
      WHERE ta.project_id = $1
      ORDER BY ta.is_active DESC, m.name ASC, u.name ASC, ta.id DESC`,
    [projectId],
  );
  return result.rows.map(mapModuleAssignment);
}

export async function listProjectAssignmentsForUser(userId: number) {
  const result = await pool.query(
    `${projectAssignmentSelect}
      WHERE pa.assignee_id = $1
      ORDER BY pa.is_active DESC,
               CASE pa.status
                 WHEN 'CHANGES_REQUESTED' THEN 1
                 WHEN 'IN_PROGRESS' THEN 2
                 WHEN 'NOT_STARTED' THEN 3
                 WHEN 'SUBMITTED' THEN 4
                 WHEN 'UNDER_REVIEW' THEN 5
                 WHEN 'APPROVED' THEN 6
                 ELSE 7
               END,
               pa.due_date ASC NULLS LAST, pa.id DESC`,
    [userId],
  );
  return result.rows.map(mapProjectAssignment);
}

export async function listModuleAssignmentsForUser(userId: number) {
  const result = await pool.query(
    `${moduleAssignmentSelect}
      WHERE ta.assignee_id = $1
      ORDER BY ta.is_active DESC,
               CASE ta.status
                 WHEN 'CHANGES_REQUESTED' THEN 1
                 WHEN 'IN_PROGRESS' THEN 2
                 WHEN 'NOT_STARTED' THEN 3
                 WHEN 'SUBMITTED' THEN 4
                 WHEN 'UNDER_REVIEW' THEN 5
                 WHEN 'APPROVED' THEN 6
                 ELSE 7
               END,
               ta.due_date ASC NULLS LAST, ta.id DESC`,
    [userId],
  );
  return result.rows.map(mapModuleAssignment);
}

export async function upsertProjectAssignment(input: {
  projectId: number;
  assigneeId: number;
  assignedBy: number;
  status: AssignmentStatus;
  dueDate: string | null;
  note: string;
}) {
  const result = await pool.query(
    `INSERT INTO project_assignments
       (project_id, assignee_id, assigned_by, status, due_date, note, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, TRUE)
     ON CONFLICT (project_id, assignee_id) WHERE is_active = TRUE
     DO UPDATE SET
       assigned_by = EXCLUDED.assigned_by,
       status = EXCLUDED.status,
       due_date = EXCLUDED.due_date,
       note = EXCLUDED.note,
       updated_at = now()
     RETURNING id`,
    [
      input.projectId,
      input.assigneeId,
      input.assignedBy,
      input.status,
      input.dueDate,
      input.note,
    ],
  );
  return Number(result.rows[0].id);
}

export async function upsertModuleAssignment(input: {
  projectId: number;
  moduleId: number;
  assigneeId: number;
  assignedBy: number;
  status: AssignmentStatus;
  dueDate: string | null;
  note: string;
}) {
  const result = await pool.query(
    `INSERT INTO test_assignments
       (scope, project_id, module_id, assignee_id, assigned_by, status, due_date, note, is_active)
     VALUES ('MODULE', $1, $2, $3, $4, $5, $6, $7, TRUE)
     ON CONFLICT (module_id, assignee_id) WHERE is_active = TRUE
     DO UPDATE SET
       assigned_by = EXCLUDED.assigned_by,
       status = EXCLUDED.status,
       due_date = EXCLUDED.due_date,
       note = EXCLUDED.note,
       updated_at = now()
     RETURNING id`,
    [
      input.projectId,
      input.moduleId,
      input.assigneeId,
      input.assignedBy,
      input.status,
      input.dueDate,
      input.note,
    ],
  );
  return Number(result.rows[0].id);
}

export async function updateProjectAssignmentStatus(input: {
  assignmentId: number;
  status: AssignmentStatus;
  dueDate?: string | null;
}) {
  const result = await pool.query(
    `UPDATE project_assignments
        SET status = $2,
            due_date = CASE WHEN $2 = $4 THEN CURRENT_DATE ELSE COALESCE($3::date, due_date) END,
            updated_at = now()
      WHERE id = $1 AND is_active = TRUE
      RETURNING id, project_id, assignee_id`,
    [input.assignmentId, input.status, input.dueDate ?? null, assignmentCompletedStatus],
  );
  return result.rows[0]
    ? {
        id: Number(result.rows[0].id),
        projectId: Number(result.rows[0].project_id),
        assigneeId: String(result.rows[0].assignee_id),
      }
    : null;
}

export async function updateModuleAssignmentStatus(input: {
  assignmentId: number;
  status: AssignmentStatus;
  dueDate?: string | null;
}) {
  const result = await pool.query(
    `UPDATE test_assignments
        SET status = $2,
            due_date = CASE WHEN $2 = $4 THEN CURRENT_DATE ELSE COALESCE($3::date, due_date) END,
            updated_at = now()
      WHERE id = $1 AND is_active = TRUE
      RETURNING id, project_id, module_id, assignee_id`,
    [input.assignmentId, input.status, input.dueDate ?? null, assignmentCompletedStatus],
  );
  return result.rows[0]
    ? {
        id: Number(result.rows[0].id),
        projectId: Number(result.rows[0].project_id),
        moduleId: Number(result.rows[0].module_id),
        assigneeId: String(result.rows[0].assignee_id),
      }
    : null;
}

export async function deactivateProjectAssignment(assignmentId: number) {
  const result = await pool.query(
    `UPDATE project_assignments
        SET is_active = FALSE, updated_at = now()
      WHERE id = $1 AND is_active = TRUE
      RETURNING id, project_id, assignee_id`,
    [assignmentId],
  );
  return result.rows[0]
    ? {
        id: Number(result.rows[0].id),
        projectId: Number(result.rows[0].project_id),
        assigneeId: String(result.rows[0].assignee_id),
      }
    : null;
}

export async function deactivateModuleAssignment(assignmentId: number) {
  const result = await pool.query(
    `UPDATE test_assignments
        SET is_active = FALSE, updated_at = now()
      WHERE id = $1 AND is_active = TRUE
      RETURNING id, project_id, module_id, assignee_id`,
    [assignmentId],
  );
  return result.rows[0]
    ? {
        id: Number(result.rows[0].id),
        projectId: Number(result.rows[0].project_id),
        moduleId: Number(result.rows[0].module_id),
        assigneeId: String(result.rows[0].assignee_id),
      }
    : null;
}

export async function getProjectAssignmentById(assignmentId: number) {
  const result = await pool.query(
    `${projectAssignmentSelect} WHERE pa.id = $1`,
    [assignmentId],
  );
  const row = result.rows[0];
  return row ? mapProjectAssignment(row) : null;
}

export async function getModuleAssignmentById(assignmentId: number) {
  const result = await pool.query(
    `${moduleAssignmentSelect} WHERE ta.id = $1`,
    [assignmentId],
  );
  const row = result.rows[0];
  return row ? mapModuleAssignment(row) : null;
}
