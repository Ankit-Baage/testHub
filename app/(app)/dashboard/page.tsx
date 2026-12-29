import Link from "next/link";
import { Suspense } from "react";
import { Activity, FolderKanban, Users, Workflow } from "lucide-react";
import { Avatar } from "../../../components/ui/Avatar";
import { StatCard } from "../../../components/ui/StatCard";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireAdmin } from "../../../lib/auth/session";
import { getUserProfileById } from "../../../lib/auth/users";
import { listAllUsers } from "../../../lib/data/team";
import { listOrganizationWorkItems } from "../../../lib/data/assignments";
import { avatarUrlForUser } from "../../../lib/data/avatar-paths";
import { roles } from "../../../config/auth";
import { pool } from "../../../lib/db";
import { getDashboardProjects, getDashboardTeams, projectStatusSlices } from "../../../lib/data/dashboard";
import { ProjectsOverviewCard, TeamsOverviewCard } from "../../../modules/admin/dashboard/DashboardCharts";

export const metadata = { title: "Organization Overview — Task Management Center" };

type LeadOverview = {
  id: string;
  name: string;
  isActive: boolean;
  memberCount: number;
  activeMemberCount: number;
  projectCount: number;
  activeAssignmentCount: number;
};

async function listLeadOverviews(): Promise<LeadOverview[]> {
  const result = await pool.query(
    `SELECT lead.id, lead.name, lead.is_active,
            count(DISTINCT member.id)::int AS member_count,
            count(DISTINCT member.id) FILTER (WHERE member.is_active = TRUE)::int AS active_member_count,
            count(DISTINCT project.id)::int AS project_count,
            count(DISTINCT assignment.id)::int AS active_assignment_count
       FROM users lead
       LEFT JOIN users member ON member.team_lead_id = lead.id AND member.removed_at IS NULL
       LEFT JOIN projects project ON project.tech_lead_id = lead.id AND project.is_active = TRUE
       LEFT JOIN test_assignments assignment ON assignment.project_id = project.id AND assignment.is_active = TRUE
      WHERE lead.role = 'tech_lead' AND lead.removed_at IS NULL
      GROUP BY lead.id, lead.name, lead.is_active
      ORDER BY lead.is_active DESC, lead.name ASC`,
  );
  return result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    isActive: Boolean(row.is_active),
    memberCount: Number(row.member_count),
    activeMemberCount: Number(row.active_member_count),
    projectCount: Number(row.project_count),
    activeAssignmentCount: Number(row.active_assignment_count),
  }));
}

async function AdminDashboardContent() {
  const admin = await requireAdmin();
  const [profile, users, workItems, leads, dashboardProjects, teams] = await Promise.all([
    getUserProfileById(admin.id),
    listAllUsers(),
    listOrganizationWorkItems({ id: admin.id, role: admin.role }),
    listLeadOverviews(),
    getDashboardProjects(admin),
    getDashboardTeams(),
  ]);

  const displayName = profile?.name ?? admin.name ?? admin.email;
  const avatarUrl = profile ? avatarUrlForUser(profile.id, profile.avatarPath, profile.updatedAt) : null;
  const activeLeads = leads.filter((lead) => lead.isActive).length;
  const teamMembers = users.filter((user) => user.role !== roles.admin);
  const activeMembers = teamMembers.filter((member) => member.isActive).length;
  const slices = projectStatusSlices(dashboardProjects);
  const completedProjects = slices.find((s) => s.status === "COMPLETED")?.count ?? 0;
  const activeWork = workItems.filter((item) => item.status !== "APPROVED").length;

  return (
    <main className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night p-6 text-white shadow-xl shadow-brand-navy-deep/15 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand/25 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-accent/15 blur-3xl" />
        <div className="relative flex items-center gap-4">
          <Avatar src={avatarUrl} name={displayName} designation="Admin" size={64} className="ring-2 ring-white/25" />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-sky">Organization oversight</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">Welcome back, {displayName}</h1>
            <p className="mt-2 text-sm text-white/75">Track project progress, team capacity, and delivery across the organization.</p>
          </div>
        </div>
      </section>

      <section aria-label="Organization summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tech Leads" value={activeLeads} hint={`${leads.length} total`} href="/team" icon={Users} tone="brand" />
        <StatCard label="Team Members" value={activeMembers} hint={`${teamMembers.length} total`} href="/team" icon={Users} tone="success" />
        <StatCard label="Projects" value={dashboardProjects.length} hint={`${completedProjects} completed`} href="/projects" icon={FolderKanban} tone="info" />
        <StatCard label="Open Assignments" value={activeWork} hint={`${workItems.length} active assignments`} href="/work" icon={Workflow} tone="warning" />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <ProjectsOverviewCard projects={dashboardProjects} slices={slices} />
        <TeamsOverviewCard teams={teams} />
      </div>

      <section className="ui-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-semibold text-ink">Tech Lead overview</h2>
            <p className="mt-0.5 text-xs text-muted">Team capacity and assigned project activity</p>
          </div>
          <Link href="/team" className="ui-link text-xs">Manage people</Link>
        </div>
        {leads.length === 0 ? (
          <p className="p-5 text-sm text-muted">No Tech Leads have been added yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead className="bg-soft text-left text-muted">
                <tr><th className="px-4 py-3">Tech Lead</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Team</th><th className="px-4 py-3">Projects</th><th className="px-4 py-3">Open work</th></tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-t">
                    <td className="px-4 py-3"><Link href={`/team/${lead.id}`} className="font-semibold text-ink no-underline hover:text-brand">{lead.name}</Link></td>
                    <td className="px-4 py-3"><StatusBadge value={lead.isActive ? "ACTIVE" : "INACTIVE"} /></td>
                    <td className="px-4 py-3 text-sm">{lead.activeMemberCount} active <span className="text-muted">/ {lead.memberCount} total</span></td>
                    <td className="px-4 py-3 text-sm tabular-nums">{lead.projectCount}</td>
                    <td className="px-4 py-3 text-sm tabular-nums">{lead.activeAssignmentCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-semibold text-ink">Current team work</h2>
            <p className="mt-0.5 text-xs text-muted">Read-only view of assignment status and latest test run</p>
          </div>
          <Link href="/work" className="ui-link inline-flex items-center gap-1 text-xs"><Activity className="h-3.5 w-3.5" aria-hidden="true" />View all</Link>
        </div>
        {workItems.length === 0 ? (
          <p className="p-5 text-sm text-muted">No active assignments are available to review.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead className="bg-soft text-left text-muted">
                <tr><th className="px-4 py-3">Project / module</th><th className="px-4 py-3">Tech Lead</th><th className="px-4 py-3">Assigned member</th><th className="px-4 py-3">Assignment</th><th className="px-4 py-3">Latest run</th></tr>
              </thead>
              <tbody>
                {workItems.slice(0, 8).map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-4 py-3"><Link href={`/projects/${item.projectId}`} className="font-semibold text-ink no-underline hover:text-brand">{item.projectName}</Link><div className="text-xs text-muted">{item.moduleName} ({item.moduleCode})</div></td>
                    <td className="px-4 py-3 text-sm">{item.techLeadName || "Unassigned"}</td>
                    <td className="px-4 py-3 text-sm">{item.assigneeName}</td>
                    <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                    <td className="px-4 py-3 text-sm">{item.latestRunId ? <><Link href={`/runs/${item.latestRunId}`} className="ui-link">Run #{item.latestRunId}</Link><div className="mt-1"><StatusBadge value={item.latestRunStatus || "UNKNOWN"} /></div></> : <span className="text-muted">No run yet</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminDashboardContent />
    </Suspense>
  );
}

function AdminDashboardSkeleton() {
  return (
    <main className="space-y-6" aria-label="Loading organization overview" aria-busy="true">
      <div className="relative h-40 animate-pulse overflow-hidden rounded-3xl bg-gradient-to-br from-brand-navy-deep via-brand-navy to-brand-night p-6 sm:h-44">
        <div className="mt-6 h-3 w-40 rounded bg-white/15" />
        <div className="mt-3 h-7 w-72 max-w-full rounded bg-white/20" />
        <div className="mt-3 h-3 w-96 max-w-full rounded bg-white/10" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => <div key={item} className="ui-card h-32 animate-pulse" />)}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="ui-card h-72 animate-pulse" />
        <div className="ui-card h-72 animate-pulse" />
      </div>
      <div className="ui-card h-64 animate-pulse" />
    </main>
  );
}
