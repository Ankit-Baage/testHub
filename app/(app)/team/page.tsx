import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { Avatar, AvatarStack } from "../../../components/ui/Avatar";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { requireUser } from "../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../config/auth";
import { getUserProfileById } from "../../../lib/auth/users";
import { avatarUrlForUser } from "../../../lib/data/avatar-paths";
import { listAllUsers, listTeamMembersForLead } from "../../../lib/data/team";
import { ActionForm } from "../../../components/ui/ActionForm";
import { createTeamMemberAction } from "../../../features/team/actions";
import { TeamTable } from "../../../features/team/TeamTable";
import { roles } from "../../../config/auth";
import { roleLabel } from "../../../lib/auth/role-labels";

export const metadata = { title: "Team — DevCrew" };

async function TeamContent() {
  const user = await requireUser();
  const orgAdmin = isAdmin(user.role);
  const techLead = isTechLead(user.role);
  if (!orgAdmin && !techLead) redirect("/my-dashboard");
  const [allUsers, adminProfile] = await Promise.all([
    orgAdmin ? listAllUsers() : listTeamMembersForLead(user.id),
    getUserProfileById(user.id),
  ]);
  const members = orgAdmin ? allUsers.filter((person) => person.role !== roles.admin) : allUsers;
  const techLeads = members.filter((user) => user.role === roles.techLead);
  const activeMembers = members.filter((user) => user.isActive);
  const leadName = adminProfile?.name ?? user.name ?? user.email;
  const leadAvatar = adminProfile
    ? avatarUrlForUser(adminProfile.id, adminProfile.avatarPath, adminProfile.updatedAt)
    : null;

  return (
    <>
      <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="ui-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Organization Admin</p>
              <div className="mt-3 flex items-center gap-4">
                <Avatar src={leadAvatar} name={leadName} designation={adminProfile?.designation || "Admin"} size={64} status="active" ringClassName="ring-surface" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-ink">{leadName}</h2>
                    <StatusBadge value="ACTIVE" />
                  </div>
                  <p className="mt-0.5 text-sm text-muted">{adminProfile?.designation || (orgAdmin ? "Admin" : "Tech Lead")}</p>
                  <p className="mt-1 font-mono text-[11px] text-muted">ID #{String(user.id).slice(0, 8)}</p>
                </div>
              </div>
            </div>
            <span className="ui-badge ui-badge-brand">{orgAdmin ? "Admin" : "Tech Lead"}</span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            {orgAdmin
              ? "Manage Tech Lead accounts, team membership, organization access, and oversight across all teams."
              : "Your team members and their active status. Open a member to review their assigned work."}
          </p>
        </div>

        <div className="ui-card p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-muted">Team members</p>
              <h2 className="mt-1 text-lg font-bold text-ink">
                {activeMembers.length} active <span className="font-medium text-muted">/ {members.length} total</span>
              </h2>
            </div>
            <AvatarStack
              people={activeMembers.map((t) => ({
                id: t.id,
                name: t.name,
                src: avatarUrlForUser(t.id, t.avatarPath, t.updatedAt),
                designation: t.designation || roleLabel(t.role),
                status: "active",
              }))}
              size={32}
              ringClassName="ring-surface"
            />
          </div>
          <div className="mt-5 space-y-3">
            {activeMembers.length === 0 ? (
              <p className="text-sm text-muted">No active team members yet. Create a Tech Lead to get started.</p>
            ) : (
              activeMembers.slice(0, 4).map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2">
                  <Avatar
                    src={avatarUrlForUser(t.id, t.avatarPath, t.updatedAt)}
                    name={t.name}
                    designation={t.designation || roleLabel(t.role)}
                    size={32}
                    status="active"
                    ringClassName="ring-surface-2"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{t.name}</p>
                    <p className="truncate text-xs text-muted">{t.designation || roleLabel(t.role)}</p>
                  </div>
                  <StatusBadge value="ACTIVE" />
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {orgAdmin && <section className="ui-card p-6">
        <h2 className="text-sm font-semibold text-ink">Add Tech Lead or team member</h2>
        <p className="mt-1 text-sm text-muted">Create a Tech Lead first. Assign frontend, backend, tester, and designer accounts to a Tech Lead.</p>
        <ActionForm
          action={createTeamMemberAction}
          submitLabel="Create account"
          className="mt-4 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="ui-label">Full name</span>
              <input name="name" required maxLength={120} placeholder="e.g. Alex Rivera" className="ui-input" />
            </label>
            <label className="block text-sm">
              <span className="ui-label">Email</span>
              <input name="email" type="email" required maxLength={254} placeholder="alex@company.com" className="ui-input" />
            </label>
            <label className="block text-sm">
              <span className="ui-label">Role</span>
              <select name="role" required defaultValue="tech_lead" className="ui-input">
                <option value="tech_lead">Tech Lead</option>
                <option value="frontend_engineer">Frontend Engineer</option>
                <option value="backend_engineer">Backend Engineer</option>
                <option value="tester">Tester</option>
                <option value="designer">Designer</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="ui-label">Assign to Tech Lead</span>
              <select name="teamLeadId" defaultValue="" className="ui-input">
                <option value="">Select for team members; leave blank for a Tech Lead</option>
                {techLeads.map((lead) => (
                  <option key={lead.id} value={lead.id}>{lead.name}</option>
                ))}
              </select>
            </label>
          </div>
        </ActionForm>
      </section>}

      <div className="animate-enter space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">All team members</h2>
            <p className="mt-0.5 text-sm text-muted">Review roles and Tech Lead assignments. Deactivate or reactivate access as needed.</p>
          </div>
          <span className="ui-badge ui-badge-neutral">{members.length} members</span>
        </div>
        <TeamTable
          rows={members.map((member) => ({
            id: member.id,
            name: member.name,
            email: member.email,
            avatarUrl: avatarUrlForUser(member.id, member.avatarPath, member.updatedAt),
            designation: member.designation || "",
            role: member.role,
            teamLeadId: member.teamLeadId,
            teamLeadName: member.teamLeadName,
            techLeads: techLeads.map((lead) => ({ id: lead.id, name: lead.name })),
            yearOfJoining: member.yearOfJoining,
            isActive: member.isActive,
            lastLoginAt: member.lastLoginAt ? member.lastLoginAt.toISOString().slice(0, 10) : "—",
          }))}
        />
      </div>
    </>
  );
}

export default function TeamPage() {
  return (
    <main className="space-y-6">
      <PageHeader
        title="Team"
        description="Review team membership, role assignments, and active status."
        icon={Users}
      />
      <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={7} />}>
        <TeamContent />
      </Suspense>
    </main>
  );
}
