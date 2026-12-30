import "server-only";

import { pool } from "../db";
import type { AccessUser } from "../auth/permissions";
import { isAdmin } from "../../config/auth";

export type ProjectStatusSlice = {
  status: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED";
  label: string;
  count: number;
};

export type ProjectDashboardRow = {
  id: number;
  name: string;
  code: string;
  status: string;
  createdAt: Date;
  assignedAt: Date | null;
  techLeadNames: string[];
  totalAssignments: number;
  approvedAssignments: number;
  completionPercent: number;
  progressStatus: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED";
};

export type TeamDashboardMember = {
  id: string;
  name: string;
  designation: string;
  role: string;
  isActive: boolean;
};

export type TeamDashboardRow = {
  lead: TeamDashboardMember;
  members: TeamDashboardMember[];
};

function progressStatus(total: number, approved: number, started: number): "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED" {
  if (total <= 0) return "NOT_STARTED";
  if (approved >= total) return "COMPLETED";
  if (approved > 0 || started > 0) return "IN_PROGRESS";
  return "NOT_STARTED";
}

export async function getDashboardProjects(user: AccessUser): Promise<ProjectDashboardRow[]> {
  const admin = isAdmin(user.role);
  const params: unknown[] = [];
  let where = "WHERE p.is_active = TRUE";
  if (!admin) {
    params.push(user.id);
    where += ` AND (p.tech_lead_id = $1 OR EXISTS (
      SELECT 1 FROM project_assignments pa WHERE pa.project_id = p.id AND pa.assignee_id = $1 AND pa.is_active = TRUE
    ) OR EXISTS (
      SELECT 1 FROM test_assignments ta WHERE ta.project_id = p.id AND ta.assignee_id = $1 AND ta.is_active = TRUE
    ) OR EXISTS (
      SELECT 1 FROM testing_assignments qa WHERE qa.project_id = p.id AND qa.tester_id = $1 AND qa.is_active = TRUE
    ))`;
  }

  const result = await pool.query(
    `SELECT p.id, p.name, p.code, p.status, p.created_at,
            p.tech_lead_id,
            lead.name AS tech_lead_name,
            COALESCE(stats.total_assignments, 0)::int AS total_assignments,
            COALESCE(stats.approved_assignments, 0)::int AS approved_assignments,
            COALESCE(stats.started_assignments, 0)::int AS started_assignments,
            assign_dates.assigned_at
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
         SELECT assignments.project_id, MIN(assignments.created_at) AS assigned_at
           FROM (
             SELECT project_id, created_at, is_active FROM project_assignments
             UNION ALL
             SELECT project_id, created_at, is_active FROM test_assignments
             UNION ALL
             SELECT project_id, created_at, is_active FROM testing_assignments
           ) assignments
          WHERE assignments.is_active = TRUE
          GROUP BY assignments.project_id
       ) assign_dates ON assign_dates.project_id = p.id
       ${where}
       ORDER BY p.created_at DESC, p.id DESC`,
    params,
  );

  return result.rows.map((row) => {
    const total = Number(row.total_assignments ?? 0);
    const approved = Number(row.approved_assignments ?? 0);
    const started = Number(row.started_assignments ?? 0);
    const completionPercent = total > 0 ? Math.round((approved / total) * 100) : 0;
    const pStatus = progressStatus(total, approved, started);
    const techLeadName = row.tech_lead_name ? String(row.tech_lead_name) : null;
    return {
      id: Number(row.id),
      name: String(row.name),
      code: String(row.code),
      status: String(row.status),
      createdAt: row.created_at as Date,
      assignedAt: (row.assigned_at as Date | null) ?? null,
      techLeadNames: techLeadName ? [techLeadName] : [],
      totalAssignments: total,
      approvedAssignments: approved,
      completionPercent,
      progressStatus: pStatus,
    };
  });
}

export async function getDashboardTeams(): Promise<TeamDashboardRow[]> {
  const result = await pool.query(
    `SELECT lead.id AS lead_id, lead.name AS lead_name, lead.is_active AS lead_active,
            COALESCE(NULLIF(lead.designation, ''), 'Tech Lead') AS lead_designation, lead.role AS lead_role,
            member.id AS member_id, member.name AS member_name, member.is_active AS member_active,
            COALESCE(NULLIF(member.designation, ''), member.role) AS member_designation, member.role AS member_role
       FROM users lead
       LEFT JOIN users member
         ON member.team_lead_id = lead.id
        AND member.removed_at IS NULL
        AND member.role IN ('frontend_engineer', 'backend_engineer', 'tester', 'designer')
      WHERE lead.role = 'tech_lead' AND lead.removed_at IS NULL
      ORDER BY lead.is_active DESC, lead.name ASC, member.is_active DESC, member.name ASC`,
  );

  const map = new Map<string, TeamDashboardRow>();
  for (const row of result.rows) {
    const leadId = String(row.lead_id);
    let team = map.get(leadId);
    if (!team) {
      team = {
        lead: {
          id: leadId,
          name: String(row.lead_name),
          designation: String(row.lead_designation ?? "Tech Lead"),
          role: String(row.lead_role),
          isActive: Boolean(row.lead_active),
        },
        members: [],
      };
      map.set(leadId, team);
    }
    if (row.member_id) {
      team.members.push({
        id: String(row.member_id),
        name: String(row.member_name),
        designation: String(row.member_designation ?? ""),
        role: String(row.member_role),
        isActive: Boolean(row.member_active),
      });
    }
  }
  return [...map.values()];
}

export function projectStatusSlices(projects: ProjectDashboardRow[]): ProjectStatusSlice[] {
  const counts = { COMPLETED: 0, IN_PROGRESS: 0, NOT_STARTED: 0 };
  for (const p of projects) counts[p.progressStatus] += 1;
  return [
    { status: "COMPLETED", label: "Completed", count: counts.COMPLETED },
    { status: "IN_PROGRESS", label: "In progress", count: counts.IN_PROGRESS },
    { status: "NOT_STARTED", label: "Not started", count: counts.NOT_STARTED },
  ];
}
