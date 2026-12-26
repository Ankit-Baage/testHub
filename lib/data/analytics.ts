import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

type StatusCount = { status: string; count: number };

export type AnalyticsOverview = {
  scope: "admin" | "tester";
  projects: number;
  modules: number;
  testCases: number;
  manualExecutions: { total: number; byStatus: StatusCount[]; last30Days: number };
  runs: { total: number; byStatus: StatusCount[]; last30Days: number };
  reports: { total: number; byStatus: StatusCount[]; last30Days: number };
};

function mapStatusRows(rows: Record<string, unknown>[]): StatusCount[] {
  return rows.map((r) => ({ status: String(r.status), count: Number(r.count ?? 0) }));
}

export async function getAnalyticsOverview(user: AccessUser): Promise<AnalyticsOverview> {
  const admin = isAdmin(user.role);
  const params: unknown[] = [];
  const userParam = () => {
    params.push(user.id);
    return `$${params.length}`;
  };

  // Scope clauses
  let projectWhere = "WHERE p.is_active = TRUE";
  let moduleWhere = "WHERE m.is_active = TRUE";
  let caseWhere = "WHERE tc.is_active = TRUE";
  let manualWhere = "WHERE TRUE";
  let runWhere = "WHERE TRUE";
  let reportWhere = "WHERE TRUE";

  if (!admin) {
    const u = userParam();
    projectWhere += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = p.id AND pa.assignee_id = ${u} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = p.id AND ta.assignee_id = ${u} AND ta.is_active = TRUE)
    )`;
    moduleWhere += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = m.project_id AND pa.assignee_id = ${u} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.module_id = m.id AND ta.assignee_id = ${u} AND ta.is_active = TRUE)
    )`;
    caseWhere += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = tc.project_id AND pa.assignee_id = ${u} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.module_id = tc.module_id AND ta.assignee_id = ${u} AND ta.is_active = TRUE)
    )`;
    // Manual executions: tester sees own executions only (matches existing behavior).
    manualWhere += ` AND me.tester_id = ${u}`;
    // Runs: visible by project assignment (matches existing runs scope).
    runWhere += ` AND (
      EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = r.project_id AND pa.assignee_id = ${u} AND pa.is_active = TRUE)
      OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = r.project_id AND ta.assignee_id = ${u} AND ta.is_active = TRUE)
    )`;
    reportWhere += ` AND r.author_id = ${u}`;
  }

  const [projectsRes, modulesRes, casesRes, manualByStatusRes, manualRecentRes, runByStatusRes, runRecentRes, reportByStatusRes, reportRecentRes] = await Promise.all([
    pool.query(`SELECT count(*)::int AS count FROM projects p ${projectWhere}`, params),
    pool.query(`SELECT count(*)::int AS count FROM modules m ${moduleWhere}`, params),
    pool.query(`SELECT count(*)::int AS count FROM test_cases tc ${caseWhere}`, params),
    pool.query(`SELECT me.status, count(*)::int AS count FROM manual_test_executions me ${manualWhere} GROUP BY me.status ORDER BY me.status`, params),
    pool.query(`SELECT count(*)::int AS count FROM manual_test_executions me ${manualWhere} AND me.created_at >= now() - interval '30 days'`, params),
    pool.query(`SELECT r.status, count(*)::int AS count FROM test_runs r ${runWhere} GROUP BY r.status ORDER BY r.status`, params),
    pool.query(`SELECT count(*)::int AS count FROM test_runs r ${runWhere} AND r.created_at >= now() - interval '30 days'`, params),
    pool.query(`SELECT r.status, count(*)::int AS count FROM test_reports r ${reportWhere} GROUP BY r.status ORDER BY r.status`, params),
    pool.query(`SELECT count(*)::int AS count FROM test_reports r ${reportWhere} AND r.created_at >= now() - interval '30 days'`, params),
  ]);

  const manualByStatus = mapStatusRows(manualByStatusRes.rows);
  const runByStatus = mapStatusRows(runByStatusRes.rows);
  const reportByStatus = mapStatusRows(reportByStatusRes.rows);

  return {
    scope: admin ? "admin" : "tester",
    projects: Number(projectsRes.rows[0]?.count ?? 0),
    modules: Number(modulesRes.rows[0]?.count ?? 0),
    testCases: Number(casesRes.rows[0]?.count ?? 0),
    manualExecutions: {
      total: manualByStatus.reduce((s, r) => s + r.count, 0),
      byStatus: manualByStatus,
      last30Days: Number(manualRecentRes.rows[0]?.count ?? 0),
    },
    runs: {
      total: runByStatus.reduce((s, r) => s + r.count, 0),
      byStatus: runByStatus,
      last30Days: Number(runRecentRes.rows[0]?.count ?? 0),
    },
    reports: {
      total: reportByStatus.reduce((s, r) => s + r.count, 0),
      byStatus: reportByStatus,
      last30Days: Number(reportRecentRes.rows[0]?.count ?? 0),
    },
  };
}
