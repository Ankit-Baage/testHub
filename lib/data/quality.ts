import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

export type CaseSignalRow = {
  testCaseId: number;
  caseTitle: string;
  projectId: number;
  projectName: string;
  status: string;
  executedAt: Date;
  testerName: string;
};

export type RunSignalRow = {
  id: number;
  name: string;
  projectName: string;
  status: string;
  createdAt: Date;
  finishedAt: Date | null;
  errorSummary: string;
};

export type ReportSignalRow = {
  id: number;
  title: string;
  projectName: string;
  status: string;
  authorName: string;
  updatedAt: Date;
};

export type QualityOverview = {
  scope: "admin" | "tester";
  latestCaseExecutions: CaseSignalRow[];
  attentionCaseExecutions: CaseSignalRow[];
  attentionRuns: RunSignalRow[];
  reportAttention: ReportSignalRow[];
};

export async function getQualityOverview(user: AccessUser): Promise<QualityOverview> {
  const admin = isAdmin(user.role);
  const params: unknown[] = admin ? [] : [user.id];
  const u = "$1";

  const caseVisibility = admin
    ? "TRUE"
    : `(
        EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = tc.project_id AND pa.assignee_id = ${u} AND pa.is_active = TRUE)
        OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.module_id = tc.module_id AND ta.assignee_id = ${u} AND ta.is_active = TRUE)
      )`;
  const executionVisibility = admin ? "TRUE" : `me.tester_id = ${u}`;
  const runVisibility = admin
    ? "TRUE"
    : `(
        EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = r.project_id AND pa.assignee_id = ${u} AND pa.is_active = TRUE)
        OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = r.project_id AND ta.assignee_id = ${u} AND ta.is_active = TRUE)
      )`;
  const reportVisibility = admin ? `r.status = 'SUBMITTED'` : `r.author_id = ${u} AND r.status IN ('CHANGES_REQUESTED', 'DRAFT')`;

  const latestCaseSql = `
    SELECT DISTINCT ON (me.test_case_id)
      me.test_case_id, tc.title AS case_title, tc.project_id, p.name AS project_name,
      me.status, me.created_at AS executed_at, u.name AS tester_name
    FROM manual_test_executions me
    JOIN test_cases tc ON tc.id = me.test_case_id
    JOIN projects p ON p.id = tc.project_id
    JOIN users u ON u.id = me.tester_id
    WHERE tc.is_active = TRUE AND me.is_final = TRUE AND ${caseVisibility} AND ${executionVisibility}
    ORDER BY me.test_case_id, me.created_at DESC, me.id DESC
    LIMIT 50`;

  const attentionCaseSql = `
    SELECT me.test_case_id, tc.title AS case_title, tc.project_id, p.name AS project_name,
           me.status, me.created_at AS executed_at, u.name AS tester_name
    FROM manual_test_executions me
    JOIN test_cases tc ON tc.id = me.test_case_id
    JOIN projects p ON p.id = tc.project_id
    JOIN users u ON u.id = me.tester_id
    WHERE tc.is_active = TRUE AND me.is_final = TRUE AND me.status IN ('FAIL', 'BLOCKED')
      AND ${caseVisibility} AND ${executionVisibility}
    ORDER BY me.created_at DESC, me.id DESC
    LIMIT 20`;

  const attentionRunsSql = `
    SELECT r.id, r.name, p.name AS project_name, r.status, r.created_at, r.finished_at, r.error_summary
    FROM test_runs r
    JOIN projects p ON p.id = r.project_id
    WHERE r.status IN ('FAILED', 'CANCELLED') AND ${runVisibility}
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT 20`;

  const reportSql = `
    SELECT r.id, r.title, p.name AS project_name, r.status, u.name AS author_name, r.updated_at
    FROM test_reports r
    JOIN projects p ON p.id = r.project_id
    JOIN users u ON u.id = r.author_id
    WHERE ${reportVisibility}
    ORDER BY r.updated_at DESC, r.id DESC
    LIMIT 20`;

  const [latestCaseRes, attentionCaseRes, attentionRunsRes, reportRes] = await Promise.all([
    pool.query(latestCaseSql, params),
    pool.query(attentionCaseSql, params),
    pool.query(attentionRunsSql, params),
    pool.query(reportSql, params),
  ]);

  return {
    scope: admin ? "admin" : "tester",
    latestCaseExecutions: latestCaseRes.rows.map((r) => ({
      testCaseId: Number(r.test_case_id),
      caseTitle: String(r.case_title),
      projectId: Number(r.project_id),
      projectName: String(r.project_name),
      status: String(r.status),
      executedAt: r.executed_at as Date,
      testerName: String(r.tester_name),
    })),
    attentionCaseExecutions: attentionCaseRes.rows.map((r) => ({
      testCaseId: Number(r.test_case_id),
      caseTitle: String(r.case_title),
      projectId: Number(r.project_id),
      projectName: String(r.project_name),
      status: String(r.status),
      executedAt: r.executed_at as Date,
      testerName: String(r.tester_name),
    })),
    attentionRuns: attentionRunsRes.rows.map((r) => ({
      id: Number(r.id),
      name: String(r.name ?? ""),
      projectName: String(r.project_name),
      status: String(r.status),
      createdAt: r.created_at as Date,
      finishedAt: (r.finished_at as Date | null) ?? null,
      errorSummary: String(r.error_summary ?? ""),
    })),
    reportAttention: reportRes.rows.map((r) => ({
      id: Number(r.id),
      title: String(r.title),
      projectName: String(r.project_name),
      status: String(r.status),
      authorName: String(r.author_name),
      updatedAt: r.updated_at as Date,
    })),
  };
}
