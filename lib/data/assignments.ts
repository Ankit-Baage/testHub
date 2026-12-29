import "server-only";

import { pool } from "../db";
import { assignmentCompletedStatus, type AssignmentStatus, type ModuleAssignmentPhase, type ProjectPhase } from "./types";
import { dateOnly } from "./date-only";

export type ProjectAssignmentRow = {
  id: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  projectSourceType: string | null;
  projectSourceLocation: string | null;
  phase: ProjectPhase;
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
  projectSourceType: string | null;
  projectSourceLocation: string | null;
  moduleId: number;
  moduleName: string;
  moduleCode: string;
  phase: ModuleAssignmentPhase;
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

export type OrganizationWorkItemRow = {
  id: number;
  projectId: number;
  projectName: string;
  moduleId: number;
  moduleName: string;
  moduleCode: string;
  assigneeId: string;
  assigneeName: string;
  techLeadName: string | null;
  assignedByName: string;
  status: AssignmentStatus;
  dueDate: string | null;
  updatedAt: Date;
  latestRunId: number | null;
  latestRunStatus: string | null;
  latestBranch: string;
  latestCommitSha: string;
  latestPullRequestUrl: string;
  latestReportUrl: string;
  latestGateStatus: string;
  latestSuiteStatus: string;
  latestTestsTotal: number | null;
  latestTestsPassed: number | null;
  latestTestsFailed: number | null;
  latestTestsSkipped: number | null;
};

export async function listOrganizationWorkItems(user: { id: string; role: string }): Promise<OrganizationWorkItemRow[]> {
  const result = await pool.query(
    `SELECT ta.id, ta.project_id, p.name AS project_name, ta.module_id, m.name AS module_name, m.code AS module_code,
            ta.assignee_id, u.name AS assignee_name, lead.name AS tech_lead_name,
            ab.name AS assigned_by_name, ta.status, ta.due_date, ta.updated_at,
            tr.id AS latest_run_id, tr.status AS latest_run_status, tr.branch AS latest_branch,
            tr.commit_sha AS latest_commit_sha, tr.pull_request_url AS latest_pull_request_url,
            tr.report_url AS latest_report_url, tr.minimum_gate_status AS latest_gate_status,
            tr.test_suite_status AS latest_suite_status, tr.tests_total AS latest_tests_total,
            tr.tests_passed AS latest_tests_passed, tr.tests_failed AS latest_tests_failed,
            tr.tests_skipped AS latest_tests_skipped
       FROM test_assignments ta
       JOIN projects p ON p.id = ta.project_id
       JOIN modules m ON m.id = ta.module_id
       JOIN users u ON u.id = ta.assignee_id
       JOIN users ab ON ab.id = ta.assigned_by
       LEFT JOIN users lead ON lead.id = p.tech_lead_id
       JOIN organization_members om ON om.organization_id = p.organization_id AND om.user_id = $1 AND om.is_active = TRUE
       LEFT JOIN LATERAL (
         SELECT r.* FROM test_runs r WHERE r.assignment_id = ta.id ORDER BY r.created_at DESC, r.id DESC LIMIT 1
       ) tr ON TRUE
      WHERE ta.is_active = TRUE
        AND (
          $2 = 'admin'
          OR ($2 = 'tech_lead' AND p.tech_lead_id = $1)
          OR ($2 NOT IN ('admin', 'tech_lead') AND ta.assignee_id = $1)
        )
      ORDER BY CASE ta.status WHEN 'CHANGES_REQUESTED' THEN 1 WHEN 'IN_PROGRESS' THEN 2 WHEN 'NOT_STARTED' THEN 3
               WHEN 'SUBMITTED' THEN 4 WHEN 'UNDER_REVIEW' THEN 5 WHEN 'APPROVED' THEN 6 ELSE 7 END,
               ta.due_date ASC NULLS LAST, ta.updated_at DESC`,
    [user.id, user.role],
  );
  return result.rows.map((r) => ({
    id: Number(r.id), projectId: Number(r.project_id), projectName: String(r.project_name),
    moduleId: Number(r.module_id), moduleName: String(r.module_name), moduleCode: String(r.module_code),
    assigneeId: String(r.assignee_id), assigneeName: String(r.assignee_name),
    techLeadName: r.tech_lead_name ? String(r.tech_lead_name) : null,
    assignedByName: String(r.assigned_by_name),
    status: r.status as AssignmentStatus, dueDate: dateOnly(r.due_date),
    updatedAt: r.updated_at as Date, latestRunId: r.latest_run_id === null ? null : Number(r.latest_run_id),
    latestRunStatus: r.latest_run_status === null ? null : String(r.latest_run_status),
    latestBranch: String(r.latest_branch ?? ""), latestCommitSha: String(r.latest_commit_sha ?? ""),
    latestPullRequestUrl: String(r.latest_pull_request_url ?? ""), latestReportUrl: String(r.latest_report_url ?? ""),
    latestGateStatus: String(r.latest_gate_status ?? ""), latestSuiteStatus: String(r.latest_suite_status ?? ""),
    latestTestsTotal: r.latest_tests_total === null ? null : Number(r.latest_tests_total),
    latestTestsPassed: r.latest_tests_passed === null ? null : Number(r.latest_tests_passed),
    latestTestsFailed: r.latest_tests_failed === null ? null : Number(r.latest_tests_failed),
    latestTestsSkipped: r.latest_tests_skipped === null ? null : Number(r.latest_tests_skipped),
  }));
}

function mapProjectAssignment(row: Record<string, unknown>): ProjectAssignmentRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    projectCode: String(row.project_code),
    projectSourceType: row.project_source_type ? String(row.project_source_type) : null,
    projectSourceLocation: row.project_source_location ? String(row.project_source_location) : null,
    phase: String(row.phase ?? "PLANNING") as ProjectPhase,
    assigneeId: String(row.assignee_id),
    assigneeName: String(row.assignee_name),
    assigneeEmail: String(row.assignee_email),
    assignedBy: String(row.assigned_by),
    assignedByName: String(row.assigned_by_name),
    status: row.status as AssignmentStatus,
    dueDate: dateOnly(row.due_date),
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
    projectSourceType: row.project_source_type ? String(row.project_source_type) : null,
    projectSourceLocation: row.project_source_location ? String(row.project_source_location) : null,
    moduleId: Number(row.module_id),
    moduleName: String(row.module_name),
    moduleCode: String(row.module_code),
    phase: String(row.phase ?? "TESTING") as ModuleAssignmentPhase,
    assigneeId: String(row.assignee_id),
    assigneeName: String(row.assignee_name),
    assigneeEmail: String(row.assignee_email),
    assignedBy: String(row.assigned_by),
    assignedByName: String(row.assigned_by_name),
    status: row.status as AssignmentStatus,
    dueDate: dateOnly(row.due_date),
    note: String(row.note ?? ""),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

const projectAssignmentSelect = `
  SELECT pa.id, pa.project_id, p.name AS project_name, p.code AS project_code,
         p.source_type AS project_source_type, p.source_location AS project_source_location,
         pa.assignee_id, u.name AS assignee_name, u.email AS assignee_email,
         pa.phase, pa.assigned_by, ab.name AS assigned_by_name,
         pa.status, pa.due_date, pa.note, pa.is_active, pa.created_at, pa.updated_at
    FROM project_assignments pa
    JOIN projects p ON p.id = pa.project_id
    JOIN users u ON u.id = pa.assignee_id
    JOIN users ab ON ab.id = pa.assigned_by`;

const moduleAssignmentSelect = `
  SELECT ta.id, ta.project_id, p.name AS project_name, p.code AS project_code,
         p.source_type AS project_source_type, p.source_location AS project_source_location,
         ta.module_id, m.name AS module_name, m.code AS module_code, ta.phase,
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
  phase: ProjectPhase;
}) {
  const result = await pool.query(
    `INSERT INTO project_assignments
       (project_id, assignee_id, assigned_by, status, due_date, note, is_active, phase)
     VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7)
     ON CONFLICT (project_id, assignee_id, phase) WHERE is_active = TRUE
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
      input.phase,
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
  phase: ModuleAssignmentPhase;
}) {
  const result = await pool.query(
    `INSERT INTO test_assignments
       (scope, project_id, module_id, assignee_id, assigned_by, status, due_date, note, is_active, phase)
     VALUES ('MODULE', $1, $2, $3, $4, $5, $6, $7, TRUE, $8)
     ON CONFLICT (module_id, assignee_id, phase) WHERE is_active = TRUE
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
      input.phase,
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
