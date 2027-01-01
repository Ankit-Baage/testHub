import "server-only";

import { pool } from "../db";
import { assignmentCompletedStatus, type AssignmentExecutionMode, type AssignmentStatus, type ModuleAssignmentPhase, type WorkAssignmentPhase } from "./types";
import { dateOnly } from "./date-only";

export type ProjectAssignmentRow = {
  id: number;
  publicId: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  projectSourceType: string | null;
  projectSourceLocation: string | null;
  phase: WorkAssignmentPhase;
  executionMode: AssignmentExecutionMode;
  branchName: string;
  assigneeId: string;
  assigneeName: string;
  assigneeEmail: string;
  assigneeRole: string;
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
  publicId: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  projectSourceType: string | null;
  projectSourceLocation: string | null;
  moduleId: number;
  moduleName: string;
  moduleCode: string;
  phase: ModuleAssignmentPhase;
  executionMode: AssignmentExecutionMode;
  branchName: string;
  assigneeId: string;
  assigneeName: string;
  assigneeEmail: string;
  assigneeRole: string;
  assignedBy: string;
  assignedByName: string;
  status: AssignmentStatus;
  dueDate: string | null;
  note: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ModuleDepartmentAssignmentRow = {
  id: number;
  publicId: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  projectSourceType: string | null;
  projectSourceLocation: string | null;
  moduleId: number;
  moduleName: string;
  moduleCode: string;
  department: WorkAssignmentPhase;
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


const MODULE_DEPARTMENT_ASSIGNMENT_SELECT = `
  SELECT a.id, registry.id AS public_id, a.project_id, p.name AS project_name, p.code AS project_code,
         p.source_type AS project_source_type, p.source_location AS project_source_location,
         a.module_id, m.name AS module_name, m.code AS module_code, a.department,
         a.assignee_id, u.name AS assignee_name, u.email AS assignee_email,
         a.assigned_by, lead.name AS assigned_by_name, a.status, a.due_date, a.note,
         a.is_active, a.created_at, a.updated_at
    FROM module_department_assignments a
    JOIN assignment_registry registry ON registry.source_kind = 'DEPARTMENT' AND registry.source_id = a.id
    JOIN projects p ON p.id = a.project_id
    JOIN modules m ON m.id = a.module_id AND m.project_id = a.project_id
    LEFT JOIN users u ON u.id = a.assignee_id
    JOIN users lead ON lead.id = a.assigned_by`;

function mapModuleDepartmentAssignment(row: Record<string, unknown>): ModuleDepartmentAssignmentRow {
  return {
    id: Number(row.id),
    publicId: Number(row.public_id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    projectCode: String(row.project_code),
    projectSourceType: row.project_source_type ? String(row.project_source_type) : null,
    projectSourceLocation: row.project_source_location ? String(row.project_source_location) : null,
    moduleId: Number(row.module_id),
    moduleName: String(row.module_name),
    moduleCode: String(row.module_code),
    department: String(row.department) as WorkAssignmentPhase,
    assigneeId: row.assignee_id == null ? "" : String(row.assignee_id),
    assigneeName: row.assignee_name == null ? "" : String(row.assignee_name),
    assigneeEmail: row.assignee_email == null ? "" : String(row.assignee_email),
    assignedBy: String(row.assigned_by),
    assignedByName: String(row.assigned_by_name),
    status: String(row.status) as AssignmentStatus,
    dueDate: dateOnly(row.due_date),
    note: String(row.note ?? ""),
    isActive: Boolean(row.is_active),
    createdAt: new Date(String(row.created_at)),
    updatedAt: new Date(String(row.updated_at)),
  };
}

export async function listModuleDepartmentAssignmentsForProject(projectId: number): Promise<ModuleDepartmentAssignmentRow[]> {
  const result = await pool.query(
    `${MODULE_DEPARTMENT_ASSIGNMENT_SELECT}
      WHERE a.project_id = $1 AND a.is_active = TRUE
      ORDER BY m.created_at ASC, a.created_at ASC, a.id ASC`,
    [projectId],
  );
  return result.rows.map((row) => mapModuleDepartmentAssignment(row as Record<string, unknown>));
}

export async function listModuleDepartmentAssignmentsForUser(userId: number): Promise<ModuleDepartmentAssignmentRow[]> {
  const result = await pool.query(
    `${MODULE_DEPARTMENT_ASSIGNMENT_SELECT}
      WHERE a.assignee_id = $1 AND a.is_active = TRUE AND p.is_active = TRUE AND m.is_active = TRUE
      ORDER BY a.updated_at DESC, a.id DESC`,
    [userId],
  );
  return result.rows.map((row) => mapModuleDepartmentAssignment(row as Record<string, unknown>));
}

export async function getModuleDepartmentAssignmentById(assignmentId: number): Promise<ModuleDepartmentAssignmentRow | null> {
  const result = await pool.query(
    `${MODULE_DEPARTMENT_ASSIGNMENT_SELECT} WHERE a.id = $1 AND a.is_active = TRUE LIMIT 1`,
    [assignmentId],
  );
  const row = result.rows[0] as Record<string, unknown> | undefined;
  return row ? mapModuleDepartmentAssignment(row) : null;
}

export type OrganizationWorkItemRow = {
  id: number;
  publicId: number;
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
  executionMode: AssignmentExecutionMode;
  assignmentBranch: string;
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
    `SELECT ta.id, registry.id AS public_id, ta.project_id, p.name AS project_name, ta.module_id, m.name AS module_name, m.code AS module_code,
            ta.assignee_id, u.name AS assignee_name, lead.name AS tech_lead_name,
            ta.execution_mode, ta.branch_name AS assignment_branch,
            ab.name AS assigned_by_name, ta.status, ta.due_date, ta.updated_at,
            tr.id AS latest_run_id, tr.status AS latest_run_status, tr.branch AS latest_branch,
            tr.commit_sha AS latest_commit_sha, tr.pull_request_url AS latest_pull_request_url,
            tr.report_url AS latest_report_url, tr.minimum_gate_status AS latest_gate_status,
            tr.test_suite_status AS latest_suite_status, tr.tests_total AS latest_tests_total,
            tr.tests_passed AS latest_tests_passed, tr.tests_failed AS latest_tests_failed,
            tr.tests_skipped AS latest_tests_skipped
       FROM test_assignments ta
       JOIN assignment_registry registry ON registry.source_kind = 'MODULE' AND registry.source_id = ta.id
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
    id: Number(r.id), publicId: Number(r.public_id), projectId: Number(r.project_id), projectName: String(r.project_name),
    moduleId: Number(r.module_id), moduleName: String(r.module_name), moduleCode: String(r.module_code),
    assigneeId: String(r.assignee_id), assigneeName: String(r.assignee_name),
    techLeadName: r.tech_lead_name ? String(r.tech_lead_name) : null,
    assignedByName: String(r.assigned_by_name),
    status: r.status as AssignmentStatus, dueDate: dateOnly(r.due_date),
    executionMode: String(r.execution_mode ?? "LOCAL") as AssignmentExecutionMode,
    assignmentBranch: String(r.assignment_branch ?? ""),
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
    publicId: Number(row.public_id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    projectCode: String(row.project_code),
    projectSourceType: row.project_source_type ? String(row.project_source_type) : null,
    projectSourceLocation: row.project_source_location ? String(row.project_source_location) : null,
    phase: String(row.phase ?? "PLANNING") as WorkAssignmentPhase,
    executionMode: String(row.execution_mode ?? "LOCAL") as AssignmentExecutionMode,
    branchName: String(row.branch_name ?? ""),
    assigneeId: String(row.assignee_id),
    assigneeName: String(row.assignee_name),
    assigneeEmail: String(row.assignee_email),
    assigneeRole: String(row.assignee_role ?? ""),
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
    publicId: Number(row.public_id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    projectCode: String(row.project_code),
    projectSourceType: row.project_source_type ? String(row.project_source_type) : null,
    projectSourceLocation: row.project_source_location ? String(row.project_source_location) : null,
    moduleId: Number(row.module_id),
    moduleName: String(row.module_name),
    moduleCode: String(row.module_code),
    phase: String(row.phase ?? "TESTING") as ModuleAssignmentPhase,
    executionMode: String(row.execution_mode ?? "LOCAL") as AssignmentExecutionMode,
    branchName: String(row.branch_name ?? ""),
    assigneeId: String(row.assignee_id),
    assigneeName: String(row.assignee_name),
    assigneeEmail: String(row.assignee_email),
    assigneeRole: String(row.assignee_role ?? ""),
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
  SELECT pa.id, registry.id AS public_id, pa.project_id, p.name AS project_name, p.code AS project_code,
         p.source_type AS project_source_type, p.source_location AS project_source_location,
         pa.assignee_id, u.name AS assignee_name, u.email AS assignee_email, u.role AS assignee_role,
         pa.phase, pa.execution_mode, pa.branch_name, pa.assigned_by, ab.name AS assigned_by_name,
         pa.status, pa.due_date, pa.note, pa.is_active, pa.created_at, pa.updated_at
    FROM project_assignments pa
    JOIN assignment_registry registry ON registry.source_kind = 'PROJECT' AND registry.source_id = pa.id
    JOIN projects p ON p.id = pa.project_id
    JOIN users u ON u.id = pa.assignee_id
    JOIN users ab ON ab.id = pa.assigned_by`;

const moduleAssignmentSelect = `
  SELECT ta.id, registry.id AS public_id, ta.project_id, p.name AS project_name, p.code AS project_code,
         p.source_type AS project_source_type, p.source_location AS project_source_location,
         ta.module_id, m.name AS module_name, m.code AS module_code, ta.phase,
         ta.assignee_id, u.name AS assignee_name, u.email AS assignee_email, u.role AS assignee_role,
         ta.execution_mode, ta.branch_name, ta.assigned_by, ab.name AS assigned_by_name,
         ta.status, ta.due_date, ta.note, ta.is_active, ta.created_at, ta.updated_at
    FROM test_assignments ta
    JOIN assignment_registry registry ON registry.source_kind = 'MODULE' AND registry.source_id = ta.id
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
  phase: WorkAssignmentPhase;
  executionMode?: AssignmentExecutionMode;
}) {
  const result = await pool.query(
    `INSERT INTO project_assignments
       (project_id, assignee_id, assigned_by, status, due_date, note, is_active, phase, execution_mode)
     VALUES ($1, $2, $3, $4, $5, $6, TRUE, $7, $8)
     ON CONFLICT (project_id, assignee_id, phase) WHERE is_active = TRUE
     DO UPDATE SET
       assigned_by = EXCLUDED.assigned_by,
       status = EXCLUDED.status,
       due_date = EXCLUDED.due_date,
       note = EXCLUDED.note,
       execution_mode = EXCLUDED.execution_mode,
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
      input.executionMode ?? "LOCAL",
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
  executionMode?: AssignmentExecutionMode;
}) {
  const result = await pool.query(
    `INSERT INTO test_assignments
       (scope, project_id, module_id, assignee_id, assigned_by, status, due_date, note, is_active, phase, execution_mode)
     VALUES ('MODULE', $1, $2, $3, $4, $5, $6, $7, TRUE, $8, $9)
     ON CONFLICT (module_id, assignee_id, phase) WHERE is_active = TRUE
     DO UPDATE SET
       assigned_by = EXCLUDED.assigned_by,
       status = EXCLUDED.status,
       due_date = EXCLUDED.due_date,
       note = EXCLUDED.note,
       execution_mode = EXCLUDED.execution_mode,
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
      input.executionMode ?? "LOCAL",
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

export type AssignmentReference = {
  publicId: number;
  sourceKind: "PROJECT" | "MODULE" | "TESTING" | "DEPARTMENT";
  sourceId: number;
};

export async function getAssignmentReferenceById(publicId: number): Promise<AssignmentReference | null> {
  const result = await pool.query(
    `SELECT id, source_kind, source_id FROM assignment_registry WHERE id = $1 LIMIT 1`,
    [publicId],
  );
  const row = result.rows[0];
  return row ? {
    publicId: Number(row.id),
    sourceKind: String(row.source_kind) as AssignmentReference["sourceKind"],
    sourceId: Number(row.source_id),
  } : null;
}

export async function getAssignmentReferenceId(sourceKind: AssignmentReference["sourceKind"], sourceId: number): Promise<number | null> {
  const result = await pool.query(
    `SELECT id FROM assignment_registry WHERE source_kind = $1 AND source_id = $2 LIMIT 1`,
    [sourceKind, sourceId],
  );
  return result.rows[0] ? Number(result.rows[0].id) : null;
}
