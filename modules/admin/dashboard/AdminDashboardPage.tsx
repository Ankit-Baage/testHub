import Link from "next/link";
import { Suspense } from "react";
import { Activity, FolderKanban, Users, Workflow } from "lucide-react";
import { StatCard } from "../../../components/ui/StatCard";
import { RecordTable } from "../../../components/ui/RecordTable";
import { ProjectsOverviewCard } from "../../../components/dashboard/ProjectsOverviewCard";
import { requireAdmin } from "../../../lib/auth/session";
import { getUserProfileById } from "../../../lib/auth/users";
import { listAllUsers } from "../../../lib/data/team";
import { listOrganizationWorkItems } from "../../../lib/data/assignments";
import { roles } from "../../../config/auth";
import { pool } from "../../../lib/db";
import { getDashboardProjects, getDashboardTeams, projectStatusSlices } from "../../../lib/data/dashboard";
import { TeamsOverviewCard } from "../../../modules/admin/dashboard/DashboardCharts";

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

  const displayName = profile?.name?.trim() || admin.name?.trim() || admin.email;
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
        <div className="relative">
          <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">Welcome back, {displayName}</h1>
          <p className="mt-2 text-sm text-white/75">Track project progress, team capacity, and delivery across the organization.</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ProjectsOverviewCard projects={dashboardProjects} slices={slices} />
        <TeamsOverviewCard teams={teams} />
      </div>

      <section aria-label="Organization summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tech Leads" value={activeLeads} hint={`${leads.length} total`} href="/team" icon={Users} tone="brand" />
        <StatCard label="Team Members" value={activeMembers} hint={`${teamMembers.length} total`} href="/team" icon={Users} tone="success" />
        <StatCard label="Projects" value={dashboardProjects.length} hint={`${completedProjects} completed`} href="/projects" icon={FolderKanban} tone="info" />
        <StatCard label="Open Assignments" value={activeWork} hint={`${workItems.length} active assignments`} href="/work" icon={Workflow} tone="warning" />
      </section>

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
        ) : <RecordTable
          bare
          caption="Tech Lead overview"
          rows={leads.map((lead) => ({ id: lead.id, name: lead.name, status: lead.isActive ? "ACTIVE" : "INACTIVE", team: `${lead.activeMemberCount} active / ${lead.memberCount} total`, projects: lead.projectCount, openWork: lead.activeAssignmentCount }))}
          columns={[{ key: "name", header: "Tech Lead", kind: "link", href: "/team/{id}" }, { key: "status", header: "Status", kind: "status" }, { key: "team", header: "Team" }, { key: "projects", header: "Projects", kind: "mono" }, { key: "openWork", header: "Open work", kind: "mono" }]}
        />}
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
        ) : <RecordTable
          bare
          caption="Current team work"
          rows={workItems.slice(0, 8).map((item) => ({ id: item.id, projectId: item.projectId, projectName: item.projectName, module: `${item.moduleName} (${item.moduleCode})`, techLead: item.techLeadName || "Unassigned", member: item.assigneeName, status: item.status, runId: item.latestRunId ?? "", hasRun: item.latestRunId !== null, runLabel: item.latestRunId ? `Run #${item.latestRunId}` : "No run yet", runStatus: item.latestRunStatus || "" }))}
          columns={[{ key: "projectName", header: "Project / module", kind: "link", href: "/projects/{projectId}", subKey: "module" }, { key: "techLead", header: "Tech Lead" }, { key: "member", header: "Assigned member" }, { key: "status", header: "Assignment", kind: "status" }, { key: "runLabel", header: "Latest run", kind: "link", href: "/runs/{runId}", hrefKey: "hasRun", subKey: "runStatus" }]}
        />}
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

