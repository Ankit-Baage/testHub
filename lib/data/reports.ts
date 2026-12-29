import "server-only";

import { pool } from "../db";
import { dateOnly } from "./date-only";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

export type ReportStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "CHANGES_REQUESTED";
export type ReportSourceScope = "MANUAL" | "AUTOMATED" | "BOTH";

export type ReportRow = {
  id: number;
  projectId: number;
  projectName: string;
  moduleId: number | null;
  moduleName: string | null;
  authorId: string;
  authorName: string;
  title: string;
  status: ReportStatus;
  isPublished: boolean;
  publishedBy: string | null;
  publishedAt: Date | null;
  latestVersionId: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ReportVersionRow = {
  id: number;
  reportId: number;
  versionNumber: number;
  createdBy: string;
  authorName: string;
  title: string;
  summary: string;
  issues: string;
  observations: string;
  recommendation: string;
  environmentName: string;
  buildVersion: string;
  testingDate: string | null;
  sourceScope: ReportSourceScope;
  totalPassed: number;
  totalFailed: number;
  totalBlocked: number;
  totalSkipped: number;
  submittedAt: Date | null;
  createdAt: Date;
};

export type ReportReviewRow = {
  id: number;
  reportId: number;
  reportVersionId: number;
  reviewerId: string;
  reviewerName: string;
  decision: "APPROVED" | "CHANGES_REQUESTED";
  comment: string;
  createdAt: Date;
};

export type ReportCommentRow = {
  id: number;
  reportId: number;
  reportVersionId: number | null;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Date;
};

function mapReport(row: Record<string, unknown>): ReportRow {
  return {
    id: Number(row.id),
    projectId: Number(row.project_id),
    projectName: String(row.project_name),
    moduleId: row.module_id === null ? null : Number(row.module_id),
    moduleName: row.module_name ? String(row.module_name) : null,
    authorId: String(row.author_id),
    authorName: String(row.author_name),
    title: String(row.title),
    status: row.status as ReportStatus,
    isPublished: Boolean(row.is_published),
    publishedBy: row.published_by === null || row.published_by === undefined ? null : String(row.published_by),
    publishedAt: (row.published_at as Date | null) ?? null,
    latestVersionId: row.latest_version_id === null ? null : Number(row.latest_version_id),
    createdAt: row.created_at as Date,
    updatedAt: row.updated_at as Date,
  };
}

function mapVersion(row: Record<string, unknown>): ReportVersionRow {
  return {
    id: Number(row.id),
    reportId: Number(row.report_id),
    versionNumber: Number(row.version_number),
    createdBy: String(row.created_by),
    authorName: String(row.author_name),
    title: String(row.title),
    summary: String(row.summary ?? ""),
    issues: String(row.issues ?? ""),
    observations: String(row.observations ?? ""),
    recommendation: String(row.recommendation ?? ""),
    environmentName: String(row.environment_name ?? ""),
    buildVersion: String(row.build_version ?? ""),
    testingDate: dateOnly(row.testing_date),
    sourceScope: row.source_scope as ReportSourceScope,
    totalPassed: Number(row.total_passed ?? 0),
    totalFailed: Number(row.total_failed ?? 0),
    totalBlocked: Number(row.total_blocked ?? 0),
    totalSkipped: Number(row.total_skipped ?? 0),
    submittedAt: (row.submitted_at as Date | null) ?? null,
    createdAt: row.created_at as Date,
  };
}

const reportSelect = `
  SELECT r.id, r.project_id, p.name AS project_name, r.module_id, m.name AS module_name,
         r.author_id, u.name AS author_name, r.title, r.status, r.latest_version_id,
         r.is_published, r.published_by, r.published_at,
         r.created_at, r.updated_at
    FROM test_reports r
    JOIN projects p ON p.id = r.project_id
    LEFT JOIN modules m ON m.id = r.module_id
    JOIN users u ON u.id = r.author_id`;

const versionSelect = `
  SELECT v.id, v.report_id, v.version_number, v.created_by, u.name AS author_name,
         v.title, v.summary, v.issues, v.observations, v.recommendation,
         v.environment_name, v.build_version, v.testing_date, v.source_scope,
         v.total_passed, v.total_failed, v.total_blocked, v.total_skipped,
         v.submitted_at, v.created_at
    FROM test_report_versions v
    JOIN users u ON u.id = v.created_by`;

function reportScopeWhere(user: AccessUser, params: unknown[]) {
  params.push(user.id);
  const memberParam = params.length;
  return `WHERE EXISTS (
    SELECT 1 FROM organization_members om
    WHERE om.organization_id = p.organization_id
      AND om.user_id = $${memberParam} AND om.is_active = TRUE
  )`;
}

export async function listReportsForUser(user: AccessUser, filters?: { projectId?: number; status?: string; authorId?: string }): Promise<ReportRow[]> {
  const params: unknown[] = [];
  let where = reportScopeWhere(user, params);
  if (filters?.projectId) { params.push(filters.projectId); where += ` AND r.project_id = $${params.length}`; }
  if (filters?.status) { params.push(filters.status); where += ` AND r.status = $${params.length}`; }
  if (filters?.authorId && isAdmin(user.role)) { params.push(filters.authorId); where += ` AND r.author_id = $${params.length}`; }
  const result = await pool.query(`${reportSelect} ${where} ORDER BY r.updated_at DESC, r.id DESC LIMIT 200`, params);
  return result.rows.map(mapReport);
}

export async function getReportById(user: AccessUser, reportId: number): Promise<ReportRow | null> {
  const params: unknown[] = [];
  let where = reportScopeWhere(user, params);
  params.push(reportId);
  where += ` AND r.id = $${params.length}`;
  const result = await pool.query(`${reportSelect} ${where}`, params);
  const row = result.rows[0];
  return row ? mapReport(row) : null;
}

export async function getReportVersionById(reportId: number, versionId: number): Promise<ReportVersionRow | null> {
  const result = await pool.query(`${versionSelect} WHERE v.report_id = $1 AND v.id = $2`, [reportId, versionId]);
  const row = result.rows[0];
  return row ? mapVersion(row) : null;
}

export async function listReportVersions(reportId: number): Promise<ReportVersionRow[]> {
  const result = await pool.query(`${versionSelect} WHERE v.report_id = $1 ORDER BY v.version_number DESC`, [reportId]);
  return result.rows.map(mapVersion);
}

export async function listReportVersionManualExecutions(versionId: number) {
  const result = await pool.query(
    `SELECT me.id, me.test_case_id, tc.title AS case_title, me.status, me.actual_result, me.completed_at, me.tester_id, u.name AS tester_name
       FROM test_report_manual_executions rme
       JOIN manual_test_executions me ON me.id = rme.manual_execution_id
       JOIN test_cases tc ON tc.id = me.test_case_id
       JOIN users u ON u.id = me.tester_id
      WHERE rme.report_version_id = $1
      ORDER BY me.created_at DESC, me.id DESC`,
    [versionId],
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    testCaseId: Number(r.test_case_id),
    caseTitle: String(r.case_title),
    status: String(r.status),
    actualResult: String(r.actual_result ?? ""),
    completedAt: (r.completed_at as Date | null) ?? null,
    testerId: String(r.tester_id),
    testerName: String(r.tester_name),
  }));
}

export async function listReportVersionRuns(versionId: number) {
  const result = await pool.query(
    `SELECT tr.id, tr.name, tr.status, tr.command_label, tr.environment_name, tr.started_at, tr.finished_at, tr.summary
       FROM test_report_runs rr
       JOIN test_runs tr ON tr.id = rr.run_id
      WHERE rr.report_version_id = $1
      ORDER BY tr.created_at DESC, tr.id DESC`,
    [versionId],
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name ?? ""),
    status: String(r.status),
    commandLabel: String(r.command_label ?? ""),
    environmentName: String(r.environment_name ?? ""),
    startedAt: (r.started_at as Date | null) ?? null,
    finishedAt: (r.finished_at as Date | null) ?? null,
    summary: String(r.summary ?? ""),
  }));
}

export async function listReportReviews(reportId: number): Promise<ReportReviewRow[]> {
  const result = await pool.query(
    `SELECT rr.id, rr.report_id, rr.report_version_id, rr.reviewer_id, u.name AS reviewer_name, rr.decision, rr.comment, rr.created_at
       FROM report_reviews rr JOIN users u ON u.id = rr.reviewer_id
      WHERE rr.report_id = $1 ORDER BY rr.created_at DESC, rr.id DESC`,
    [reportId],
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    reportId: Number(r.report_id),
    reportVersionId: Number(r.report_version_id),
    reviewerId: String(r.reviewer_id),
    reviewerName: String(r.reviewer_name),
    decision: r.decision as ReportReviewRow["decision"],
    comment: String(r.comment ?? ""),
    createdAt: r.created_at as Date,
  }));
}

export async function listReportComments(reportId: number): Promise<ReportCommentRow[]> {
  const result = await pool.query(
    `SELECT c.id, c.report_id, c.report_version_id, c.author_id, u.name AS author_name, c.body, c.created_at
       FROM report_comments c JOIN users u ON u.id = c.author_id
      WHERE c.report_id = $1 ORDER BY c.created_at ASC, c.id ASC`,
    [reportId],
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    reportId: Number(r.report_id),
    reportVersionId: r.report_version_id === null ? null : Number(r.report_version_id),
    authorId: String(r.author_id),
    authorName: String(r.author_name),
    body: String(r.body),
    createdAt: r.created_at as Date,
  }));
}

export async function listEligibleManualExecutions(user: AccessUser, projectId: number, moduleId?: number | null) {
  const params: unknown[] = [projectId];
  let where = `WHERE me.project_id = $1 AND me.is_final = TRUE`;
  params.push(user.id);
  where += ` AND EXISTS (
    SELECT 1 FROM projects p JOIN organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = me.project_id AND om.user_id = $${params.length} AND om.is_active = TRUE
  )`;
  if (moduleId) {
    params.push(moduleId);
    where += ` AND me.module_id = $${params.length}`;
  }
  const result = await pool.query(
    `SELECT me.id, me.test_case_id, tc.title AS case_title, me.status, me.actual_result, me.completed_at
       FROM manual_test_executions me
       JOIN test_cases tc ON tc.id = me.test_case_id
      ${where}
      ORDER BY me.created_at DESC, me.id DESC
      LIMIT 200`,
    params,
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    testCaseId: Number(r.test_case_id),
    caseTitle: String(r.case_title),
    status: String(r.status) as "PASS" | "FAIL" | "BLOCKED" | "SKIPPED" | "DRAFT",
    actualResult: String(r.actual_result ?? ""),
    completedAt: (r.completed_at as Date | null) ?? null,
  }));
}

export async function listEligibleRuns(user: AccessUser, projectId: number) {
  const params: unknown[] = [projectId, user.id];
  const where = `WHERE r.project_id = $1 AND EXISTS (
    SELECT 1 FROM projects p
    JOIN organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = r.project_id AND om.user_id = $2 AND om.is_active = TRUE
  )`;
  const result = await pool.query(
    `SELECT r.id, r.name, r.status, r.command_label, r.environment_name, r.started_at, r.finished_at
       FROM test_runs r
      ${where}
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT 100`,
    params,
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name ?? ""),
    status: String(r.status),
    commandLabel: String(r.command_label ?? ""),
    environmentName: String(r.environment_name ?? ""),
    startedAt: (r.started_at as Date | null) ?? null,
    finishedAt: (r.finished_at as Date | null) ?? null,
  }));
}

export async function setReportPublished(input: {
  reportId: number;
  published: boolean;
  publishedBy: string;
}): Promise<boolean> {
  const result = await pool.query(
    `UPDATE test_reports
        SET is_published = $2,
            published_by = CASE WHEN $2 THEN $3 ELSE NULL END,
            published_at = CASE WHEN $2 THEN now() ELSE NULL END,
            updated_at = now()
      WHERE id = $1
      RETURNING id`,
    [input.reportId, input.published, input.publishedBy],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function getManualExecutionsByIdsForAuthor(authorId: string, projectId: number, ids: number[]) {
  if (ids.length === 0) return [];
  const result = await pool.query(
    `SELECT id, status
       FROM manual_test_executions
      WHERE id = ANY($1::bigint[]) AND project_id = $2 AND tester_id = $3 AND is_final = TRUE`,
    [ids, projectId, authorId],
  );
  return result.rows.map((r) => ({ id: Number(r.id), status: String(r.status) }));
}

export async function getRunsByIdsForProject(projectId: number, ids: number[]) {
  if (ids.length === 0) return [];
  const result = await pool.query(
    `SELECT id, status FROM test_runs WHERE id = ANY($1::bigint[]) AND project_id = $2`,
    [ids, projectId],
  );
  return result.rows.map((r) => ({ id: Number(r.id), status: String(r.status) }));
}

export type CreateReportInput = {
  projectId: number;
  moduleId: number | null;
  authorId: string;
  title: string;
  summary: string;
  issues: string;
  observations: string;
  recommendation: string;
  environmentName: string;
  buildVersion: string;
  testingDate: string | null;
  sourceScope: ReportSourceScope;
  manualExecutionIds: number[];
  runIds: number[];
  submit: boolean;
};

function computeTotals(statuses: string[]) {
  const totals = { totalPassed: 0, totalFailed: 0, totalBlocked: 0, totalSkipped: 0 };
  for (const s of statuses) {
    if (s === "PASS") totals.totalPassed++;
    else if (s === "FAIL") totals.totalFailed++;
    else if (s === "BLOCKED") totals.totalBlocked++;
    else if (s === "SKIPPED") totals.totalSkipped++;
  }
  return totals;
}

export async function createReport(input: CreateReportInput): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const reportRes = await client.query(
      `INSERT INTO test_reports (project_id, module_id, author_id, title, status)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [input.projectId, input.moduleId, input.authorId, input.title, input.submit ? "SUBMITTED" : "DRAFT"],
    );
    const reportId = Number(reportRes.rows[0].id);

    const execRows = input.manualExecutionIds.length > 0
      ? (await client.query(
          `SELECT id, status FROM manual_test_executions
            WHERE id = ANY($1::bigint[]) AND project_id = $2 AND tester_id = $3 AND is_final = TRUE`,
          [input.manualExecutionIds, input.projectId, input.authorId],
        )).rows
      : [];
    const validExecIds = execRows.map((r) => Number(r.id));
    const totals = computeTotals(execRows.map((r) => String(r.status)));

    const runRows = input.runIds.length > 0
      ? (await client.query(`SELECT id FROM test_runs WHERE id = ANY($1::bigint[]) AND project_id = $2`, [input.runIds, input.projectId])).rows
      : [];
    const validRunIds = runRows.map((r) => Number(r.id));

    const versionRes = await client.query(
      `INSERT INTO test_report_versions
        (report_id, version_number, created_by, title, summary, issues, observations, recommendation,
         environment_name, build_version, testing_date, source_scope,
         total_passed, total_failed, total_blocked, total_skipped, submitted_at)
       VALUES ($1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, CASE WHEN $16 THEN now() ELSE NULL END)
       RETURNING id`,
      [reportId, input.authorId, input.title, input.summary, input.issues, input.observations, input.recommendation,
       input.environmentName, input.buildVersion, input.testingDate, input.sourceScope,
       totals.totalPassed, totals.totalFailed, totals.totalBlocked, totals.totalSkipped, input.submit],
    );
    const versionId = Number(versionRes.rows[0].id);

    for (const execId of validExecIds) {
      await client.query(
        `INSERT INTO test_report_manual_executions (report_version_id, manual_execution_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [versionId, execId],
      );
    }
    for (const runId of validRunIds) {
      await client.query(
        `INSERT INTO test_report_runs (report_version_id, run_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [versionId, runId],
      );
    }

    await client.query(`UPDATE test_reports SET latest_version_id=$2, updated_at=now() WHERE id=$1`, [reportId, versionId]);
    await client.query("COMMIT");
    return reportId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function createReportVersion(input: Omit<CreateReportInput, "projectId" | "moduleId"> & { reportId: number; projectId: number; }): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const reportRes = await client.query(`SELECT id, author_id, status FROM test_reports WHERE id=$1 FOR UPDATE`, [input.reportId]);
    const report = reportRes.rows[0];
    if (!report) throw new Error("Report not found.");
    if (String(report.author_id) !== input.authorId) throw new Error("Forbidden.");

    const vRes = await client.query(`SELECT COALESCE(MAX(version_number), 0) AS max_v FROM test_report_versions WHERE report_id=$1`, [input.reportId]);
    const nextVersion = Number(vRes.rows[0].max_v) + 1;

    const execRows = input.manualExecutionIds.length > 0
      ? (await client.query(
          `SELECT id, status FROM manual_test_executions
            WHERE id = ANY($1::bigint[]) AND project_id = $2 AND tester_id = $3 AND is_final = TRUE`,
          [input.manualExecutionIds, input.projectId, input.authorId],
        )).rows
      : [];
    const validExecIds = execRows.map((r) => Number(r.id));
    const totals = computeTotals(execRows.map((r) => String(r.status)));

    const runRows = input.runIds.length > 0
      ? (await client.query(`SELECT id FROM test_runs WHERE id = ANY($1::bigint[]) AND project_id = $2`, [input.runIds, input.projectId])).rows
      : [];
    const validRunIds = runRows.map((r) => Number(r.id));

    const versionRes = await client.query(
      `INSERT INTO test_report_versions
        (report_id, version_number, created_by, title, summary, issues, observations, recommendation,
         environment_name, build_version, testing_date, source_scope,
         total_passed, total_failed, total_blocked, total_skipped, submitted_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16, CASE WHEN $17 THEN now() ELSE NULL END)
       RETURNING id`,
      [input.reportId, nextVersion, input.authorId, input.title, input.summary, input.issues, input.observations, input.recommendation,
       input.environmentName, input.buildVersion, input.testingDate, input.sourceScope,
       totals.totalPassed, totals.totalFailed, totals.totalBlocked, totals.totalSkipped, input.submit],
    );
    const versionId = Number(versionRes.rows[0].id);

    for (const execId of validExecIds) {
      await client.query(`INSERT INTO test_report_manual_executions (report_version_id, manual_execution_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [versionId, execId]);
    }
    for (const runId of validRunIds) {
      await client.query(`INSERT INTO test_report_runs (report_version_id, run_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [versionId, runId]);
    }

    const nextStatus = input.submit ? "SUBMITTED" : "DRAFT";
    await client.query(`UPDATE test_reports SET title=$2, status=$3, latest_version_id=$4, updated_at=now() WHERE id=$1`, [input.reportId, input.title, nextStatus, versionId]);
    await client.query("COMMIT");
    return versionId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function reviewReport(input: { reportId: number; versionId: number; reviewerId: string; decision: "APPROVED" | "CHANGES_REQUESTED"; comment: string; }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const reportRes = await client.query(`SELECT id, status, latest_version_id FROM test_reports WHERE id=$1 FOR UPDATE`, [input.reportId]);
    const report = reportRes.rows[0];
    if (!report) throw new Error("Report not found.");
    if (Number(report.latest_version_id) !== input.versionId) throw new Error("Only the latest version can be reviewed.");
    if (String(report.status) !== "SUBMITTED") throw new Error("Only submitted reports can be reviewed.");

    await client.query(
      `INSERT INTO report_reviews (report_id, report_version_id, reviewer_id, decision, comment)
       VALUES ($1,$2,$3,$4,$5)`,
      [input.reportId, input.versionId, input.reviewerId, input.decision, input.comment],
    );
    await client.query(`UPDATE test_reports SET status=$2, updated_at=now() WHERE id=$1`, [input.reportId, input.decision]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function addReportComment(input: { reportId: number; versionId: number | null; authorId: string; body: string; }) {
  await pool.query(
    `INSERT INTO report_comments (report_id, report_version_id, author_id, body) VALUES ($1,$2,$3,$4)`,
    [input.reportId, input.versionId, input.authorId, input.body],
  );
}
