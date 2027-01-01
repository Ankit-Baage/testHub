import "server-only";

import { isAdmin, isTechLead } from "../../config/auth";
import { pool } from "../db";
import type { AssignmentExecutionMode, TestingAssignmentStatus, TestingType } from "./types";
import { dateOnly } from "./date-only";

export type TestingAssignmentRow = {
  id: number;
  publicId: number;
  projectId: number;
  projectName: string;
  projectCode: string;
  sourceType: string | null;
  sourceLocation: string | null;
  githubCiConfigured: boolean;
  scope: "PROJECT" | "MODULE";
  moduleId: number | null;
  moduleName: string | null;
  moduleCode: string | null;
  testerId: string;
  testerName: string;
  testerEmail: string;
  testerRole: string;
  leadName: string;
  assignedByName: string;
  testTypes: TestingType[];
  instructions: string;
  branchName: string;
  executionMode: AssignmentExecutionMode;
  dueDate: string | null;
  status: TestingAssignmentStatus;
  createdAt: Date;
  updatedAt: Date;
  latestSubmission: {
    id: number;
    summary: string;
    findings: string;
    reportUrl: string;
    branch: string;
    commitSha: string;
    createdAt: Date;
    isPublished: boolean;
    publishedAt: Date | null;
  } | null;
  latestRun: {
    id: number;
    status: string;
    externalSource: string;
    branch: string;
    commitSha: string;
    reportUrl: string;
    testsTotal: number | null;
    testsPassed: number | null;
    testsFailed: number | null;
    testsSkipped: number | null;
    createdAt: Date;
  } | null;
  latestReview: { decision: string; note: string; createdAt: Date } | null;
};

export type PublishedTestingReportRow = {
  id: number;
  projectId: number;
  moduleId: number | null;
  projectName: string;
  moduleName: string | null;
  scope: "PROJECT" | "MODULE";
  testerName: string;
  summary: string;
  findings: string;
  reportUrl: string;
  branch: string;
  commitSha: string;
  createdAt: Date;
  testTypes: TestingType[];
};

export async function listPublishedTestingReportsForUser(userId: string, projectId?: number): Promise<PublishedTestingReportRow[]> {
  const values: unknown[] = [userId];
  let projectFilter = "";
  if (projectId !== undefined) {
    values.push(projectId);
    projectFilter = `AND p.id = $${values.length}`;
  }
  const result = await pool.query(
    `SELECT s.id, p.id AS project_id, m.id AS module_id, p.name AS project_name, a.scope, m.name AS module_name,
            tester.name AS tester_name, s.summary, s.findings, s.report_url, s.branch,
            s.commit_sha, s.created_at, a.test_types
       FROM testing_assignment_submissions s
       JOIN testing_assignments a ON a.id = s.assignment_id AND a.is_active = TRUE
       JOIN projects p ON p.id = a.project_id AND p.is_active = TRUE
       JOIN organization_members om ON om.organization_id = p.organization_id
         AND om.user_id = $1 AND om.is_active = TRUE
       JOIN users tester ON tester.id = s.submitted_by
       LEFT JOIN modules m ON m.id = a.module_id AND m.project_id = p.id
      WHERE s.is_published = TRUE ${projectFilter}
      ORDER BY s.published_at DESC NULLS LAST, s.created_at DESC, s.id DESC`,
    values,
  );
  return result.rows.map((row) => ({
    id: Number(row.id), projectId: Number(row.project_id), moduleId: row.module_id === null ? null : Number(row.module_id), projectName: String(row.project_name),
    moduleName: row.module_name ? String(row.module_name) : null, scope: row.scope as "PROJECT" | "MODULE",
    testerName: String(row.tester_name), summary: String(row.summary ?? ""), findings: String(row.findings ?? ""),
    reportUrl: String(row.report_url ?? ""), branch: String(row.branch ?? ""), commitSha: String(row.commit_sha ?? ""),
    createdAt: row.created_at as Date, testTypes: (Array.isArray(row.test_types) ? row.test_types : []) as TestingType[],
  }));
}

function mapRow(row: Record<string, unknown>): TestingAssignmentRow {
  const submission = row.submission_id === null ? null : {
    id: Number(row.submission_id),
    summary: String(row.submission_summary ?? ""),
    findings: String(row.submission_findings ?? ""),
    reportUrl: String(row.submission_report_url ?? ""),
    branch: String(row.submission_branch ?? ""),
    commitSha: String(row.submission_commit_sha ?? ""),
    createdAt: row.submission_created_at as Date,
    isPublished: Boolean(row.submission_is_published),
    publishedAt: (row.submission_published_at as Date | null) ?? null,
  };
  const run = row.run_id === null ? null : {
    id: Number(row.run_id),
    status: String(row.run_status),
    externalSource: String(row.run_external_source ?? ""),
    branch: String(row.run_branch ?? ""),
    commitSha: String(row.run_commit_sha ?? ""),
    reportUrl: String(row.run_report_url ?? ""),
    testsTotal: row.run_tests_total === null ? null : Number(row.run_tests_total),
    testsPassed: row.run_tests_passed === null ? null : Number(row.run_tests_passed),
    testsFailed: row.run_tests_failed === null ? null : Number(row.run_tests_failed),
    testsSkipped: row.run_tests_skipped === null ? null : Number(row.run_tests_skipped),
    createdAt: row.run_created_at as Date,
  };
  const review = row.review_decision === null ? null : {
    decision: String(row.review_decision),
    note: String(row.review_note ?? ""),
    createdAt: row.review_created_at as Date,
  };
  return {
    id: Number(row.id),
    publicId: Number(row.public_id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    projectCode: String(row.project_code),
    sourceType: row.source_type ? String(row.source_type) : null,
    sourceLocation: row.source_location ? String(row.source_location) : null,
    githubCiConfigured: Boolean(row.github_ci_configured),
    scope: row.scope as "PROJECT" | "MODULE",
    moduleId: row.module_id === null ? null : Number(row.module_id),
    moduleName: row.module_name ? String(row.module_name) : null,
    moduleCode: row.module_code ? String(row.module_code) : null,
    testerId: String(row.tester_id),
    testerName: String(row.tester_name),
    testerEmail: String(row.tester_email),
    testerRole: String(row.tester_role ?? ""),
    leadName: String(row.lead_name),
    assignedByName: String(row.assigned_by_name),
    testTypes: (Array.isArray(row.test_types) ? row.test_types : []) as TestingType[],
    instructions: String(row.instructions ?? ""),
    branchName: String(row.branch_name ?? ""),
    executionMode: String(row.execution_mode ?? "LOCAL") as AssignmentExecutionMode,
    dueDate: dateOnly(row.due_date),
    status: row.status as TestingAssignmentStatus,
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
    latestSubmission: submission,
    latestRun: run,
    latestReview: review,
  };
}

const queryBase = `
    SELECT a.id, registry.id AS public_id, a.project_id, p.name AS project_name, p.code AS project_code,
         p.source_type, p.source_location,
         EXISTS (
           SELECT 1 FROM activity_log ci_setup
            WHERE ci_setup.entity_type = 'project' AND ci_setup.entity_id = p.id
              AND ci_setup.action = 'project.github_ci_configured'
         ) AS github_ci_configured,
         a.scope, a.module_id, m.name AS module_name,
         m.code AS module_code, a.tester_id, tester.name AS tester_name, tester.email AS tester_email, tester.role AS tester_role,
         lead.name AS lead_name, assigned_by.name AS assigned_by_name, a.test_types, a.execution_mode,
         a.instructions, a.branch_name, a.due_date, a.status, a.created_at, a.updated_at,
         submission.id AS submission_id, submission.summary AS submission_summary,
         submission.findings AS submission_findings, submission.report_url AS submission_report_url,
         submission.branch AS submission_branch, submission.commit_sha AS submission_commit_sha,
         submission.created_at AS submission_created_at, submission.is_published AS submission_is_published,
         submission.published_at AS submission_published_at,
         run.id AS run_id, run.status AS run_status, run.external_source AS run_external_source,
         run.branch AS run_branch,
         run.commit_sha AS run_commit_sha, run.report_url AS run_report_url,
         run.tests_total AS run_tests_total, run.tests_passed AS run_tests_passed,
         run.tests_failed AS run_tests_failed, run.tests_skipped AS run_tests_skipped,
         run.created_at AS run_created_at,
         review.decision AS review_decision, review.note AS review_note, review.created_at AS review_created_at
    FROM testing_assignments a
       JOIN assignment_registry registry ON registry.source_kind = 'TESTING' AND registry.source_id = a.id
    JOIN projects p ON p.id = a.project_id
    LEFT JOIN modules m ON m.id = a.module_id AND m.project_id = a.project_id
    JOIN users tester ON tester.id = a.tester_id
    JOIN users lead ON lead.id = p.tech_lead_id
    JOIN users assigned_by ON assigned_by.id = a.assigned_by
    LEFT JOIN LATERAL (
      SELECT s.* FROM testing_assignment_submissions s
       WHERE s.assignment_id = a.id ORDER BY s.created_at DESC, s.id DESC LIMIT 1
    ) submission ON TRUE
    LEFT JOIN LATERAL (
      SELECT r.* FROM test_runs r
       WHERE r.testing_assignment_id = a.id ORDER BY r.created_at DESC, r.id DESC LIMIT 1
    ) run ON TRUE
    LEFT JOIN LATERAL (
      SELECT r.* FROM testing_assignment_reviews r
       WHERE r.assignment_id = a.id ORDER BY r.created_at DESC, r.id DESC LIMIT 1
    ) review ON TRUE`;

export async function listTestingAssignmentsForUser(
  user: { id: string; role: string },
  projectId?: number,
): Promise<TestingAssignmentRow[]> {
  const values: unknown[] = [];
  let where = "WHERE a.is_active = TRUE";
  if (isAdmin(user.role)) {
    // Admin has read-only organization oversight.
  } else if (isTechLead(user.role)) {
    values.push(user.id);
    where += ` AND p.tech_lead_id = $${values.length}`;
  } else {
    values.push(user.id);
    where += ` AND a.tester_id = $${values.length}`;
  }
  if (projectId !== undefined) {
    values.push(projectId);
    where += ` AND a.project_id = $${values.length}`;
  }
  const result = await pool.query(
    `${queryBase} ${where}
     ORDER BY CASE a.status WHEN 'CHANGES_REQUESTED' THEN 1 WHEN 'ASSIGNED' THEN 2
       WHEN 'IN_PROGRESS' THEN 3 WHEN 'UNDER_REVIEW' THEN 4 WHEN 'APPROVED' THEN 5 ELSE 6 END,
       a.due_date ASC NULLS LAST, a.updated_at DESC, a.id DESC`,
    values,
  );
  return result.rows.map(mapRow);
}

