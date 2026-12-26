import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

export const trendRanges = [7, 30, 90] as const;
export type TrendRange = (typeof trendRanges)[number];

export function parseTrendRange(value: unknown): TrendRange {
  const n = Number(value);
  return trendRanges.includes(n as TrendRange) ? (n as TrendRange) : 30;
}

export type TrendPoint = {
  date: string;
  statuses: Record<string, number>;
  total: number;
};

export type TrendSeries = {
  key: "manualExecutions" | "runs" | "reports";
  title: string;
  statuses: string[];
  points: TrendPoint[];
  totals: Record<string, number>;
  total: number;
};

export type TrendsOverview = {
  scope: "admin" | "tester";
  days: TrendRange;
  projectId: number | null;
  projectName: string | null;
  series: TrendSeries[];
};

const manualStatuses = ["PASS", "FAIL", "BLOCKED", "SKIPPED", "DRAFT"];
const runStatuses = ["PENDING", "QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"];
const reportStatuses = ["DRAFT", "SUBMITTED", "APPROVED", "CHANGES_REQUESTED"];

type TrendRow = { day: string; status: string; count: number };

function buildSeries(
  key: TrendSeries["key"],
  title: string,
  statuses: string[],
  rows: TrendRow[],
  days: TrendRange,
): TrendSeries {
  const byDay = new Map<string, Record<string, number>>();
  for (const row of rows) {
    const day = String(row.day);
    const entry = byDay.get(day) ?? {};
    entry[String(row.status)] = Number(row.count ?? 0);
    byDay.set(day, entry);
  }

  const today = new Date();
  const utcToday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const points: TrendPoint[] = [];
  const totals: Record<string, number> = Object.fromEntries(statuses.map((s) => [s, 0]));

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(utcToday.getTime() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const raw = byDay.get(date) ?? {};
    const counts: Record<string, number> = {};
    let total = 0;
    for (const status of statuses) {
      const count = Number(raw[status] ?? 0);
      counts[status] = count;
      totals[status] += count;
      total += count;
    }
    points.push({ date, statuses: counts, total });
  }

  return {
    key,
    title,
    statuses,
    points,
    totals,
    total: Object.values(totals).reduce((sum, n) => sum + n, 0),
  };
}

export async function getTrendsOverview(
  user: AccessUser,
  options?: { days?: TrendRange; projectId?: number | null },
): Promise<TrendsOverview> {
  const admin = isAdmin(user.role);
  const days = parseTrendRange(options?.days ?? 30);
  const projectId = options?.projectId ?? null;

  const params: unknown[] = [days];
  let u = "";
  if (!admin) {
    params.push(user.id);
    u = `$${params.length}`;
  }
  let p = "";
  if (projectId) {
    params.push(projectId);
    p = `$${params.length}`;
  }

  const dayFilter = `created_at >= now() - ($${1}::int * interval '1 day')`;
  const projectFilter = p ? `AND ${p}` : "";

  const manualScope = admin ? "TRUE" : `me.tester_id = ${u}`;
  const runScope = admin
    ? "TRUE"
    : `(
        EXISTS (SELECT 1 FROM project_assignments pa WHERE pa.project_id = r.project_id AND pa.assignee_id = ${u} AND pa.is_active = TRUE)
        OR EXISTS (SELECT 1 FROM test_assignments ta WHERE ta.project_id = r.project_id AND ta.assignee_id = ${u} AND ta.is_active = TRUE)
      )`;
  const reportScope = admin ? "TRUE" : `r.author_id = ${u}`;

  const [manualRes, runRes, reportRes] = await Promise.all([
    pool.query(
      `SELECT to_char(me.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, me.status, count(*)::int AS count
         FROM manual_test_executions me
        WHERE ${manualScope} AND me.${dayFilter} ${projectFilter ? `AND me.project_id = ${p}` : ""}
        GROUP BY day, me.status`,
      params,
    ),
    pool.query(
      `SELECT to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, r.status, count(*)::int AS count
         FROM test_runs r
        WHERE ${runScope} AND r.${dayFilter} ${projectFilter ? `AND r.project_id = ${p}` : ""}
        GROUP BY day, r.status`,
      params,
    ),
    pool.query(
      `SELECT to_char(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, r.status, count(*)::int AS count
         FROM test_reports r
        WHERE ${reportScope} AND r.${dayFilter} ${projectFilter ? `AND r.project_id = ${p}` : ""}
        GROUP BY day, r.status`,
      params,
    ),
  ]);

  let projectName: string | null = null;
  if (projectId) {
    const projectRes = await pool.query(`SELECT name FROM projects WHERE id = $1`, [projectId]);
    projectName = projectRes.rows[0] ? String(projectRes.rows[0].name) : null;
  }

  return {
    scope: admin ? "admin" : "tester",
    days,
    projectId,
    projectName,
    series: [
      buildSeries("manualExecutions", "Manual executions", manualStatuses, manualRes.rows as TrendRow[], days),
      buildSeries("runs", "Automated runs", runStatuses, runRes.rows as TrendRow[], days),
      buildSeries("reports", "Reports", reportStatuses, reportRes.rows as TrendRow[], days),
    ],
  };
}
