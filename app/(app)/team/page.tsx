import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { SelectField } from "../../../components/ui/SelectField";
import { requireUser } from "../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../config/auth";
import { avatarUrlForUser } from "../../../lib/data/avatar-paths";
import { listAllUsers, listTeamMembersForLead, listTeams } from "../../../lib/data/team";
import { ActionForm } from "../../../components/ui/ActionForm";
import { createTeamMemberAction } from "../../../features/team/actions";
import { TeamTable } from "../../../features/team/TeamTable";
import { roles, type Role } from "../../../config/auth";
import { AdminTeamHierarchy } from "../../../modules/admin/team/AdminTeamHierarchy";

export const metadata = { title: "Team — DevCrew" };

async function TeamContent() {
  const user = await requireUser();
  const orgAdmin = isAdmin(user.role);
  const techLead = isTechLead(user.role);
  if (!orgAdmin && !techLead) redirect("/my-dashboard");

  if (orgAdmin) {
    const [allUsers, teams] = await Promise.all([listAllUsers(), listTeams()]);
    const techLeads = allUsers.filter((person) => person.role === roles.techLead);
    const teamMemberRoles = new Set<Role>([roles.frontendEngineer, roles.backendEngineer, roles.tester, roles.designer]);
    const members = allUsers.filter((person) => teamMemberRoles.has(person.role));
    const withAvatar = (person: (typeof allUsers)[number]) => ({
      ...person,
      avatarUrl: avatarUrlForUser(person.id, person.avatarPath, person.updatedAt),
    });

    return (
      <div className="space-y-6">
        <AdminTeamHierarchy techLeads={techLeads.map(withAvatar)} members={members.map(withAvatar)} teams={teams} />
        <CreateTeamMemberCard techLeads={techLeads} />
      </div>
    );
  }

  const allUsers = await listTeamMembersForLead(user.id);
  const members = allUsers;

  return (
    <>
      <div className="animate-enter space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Team members</h2>
            <p className="mt-0.5 text-sm text-muted">Manage access for people on your team.</p>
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
            isActive: member.isActive,
          }))}
        />
      </div>
    </>
  );
}

function CreateTeamMemberCard({ techLeads }: { techLeads: Awaited<ReturnType<typeof listAllUsers>> }) {
  return (
    <section className="ui-card p-6">
      <h2 className="text-sm font-semibold text-ink">Add Tech Lead or team member</h2>
      <p className="mt-1 text-sm text-muted">Create Tech Leads, then assign frontend, backend, tester, or designer accounts to their teams. New accounts start with temporary password <span className="font-semibold text-ink">Pass@123</span> and must change it at first sign-in.</p>
      <ActionForm action={createTeamMemberAction} submitLabel="Create account" className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="ui-label">Full name</span>
            <input name="name" required maxLength={120} placeholder="e.g. Alex Rivera" className="ui-input" />
          </label>
          <label className="block text-sm">
            <span className="ui-label">Email</span>
            <input name="email" type="email" required maxLength={254} placeholder="alex@company.com" className="ui-input" />
          </label>
          <SelectField
            name="role"
            label="Role"
            required
            defaultValue="tech_lead"
            options={[
              { value: "tech_lead", label: "Tech Lead" },
              { value: "frontend_engineer", label: "Frontend Engineer" },
              { value: "backend_engineer", label: "Backend Engineer" },
              { value: "tester", label: "Tester" },
              { value: "designer", label: "Designer" },
            ]}
          />
          <SelectField
            name="teamLeadId"
            label="Assign to Tech Lead"
            placeholder="Select a Tech Lead, or leave unassigned"
            defaultValue=""
            options={techLeads.map((lead) => ({ value: lead.id, label: lead.name }))}
          />
        </div>
      </ActionForm>
    </section>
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
