import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { ArrowRightLeft, Briefcase, CalendarDays, Mail, ShieldCheck, UserRound, Users } from "lucide-react";
import { Avatar } from "../../../../components/ui/Avatar";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { ActionForm } from "../../../../components/ui/ActionForm";
import { SelectField } from "../../../../components/ui/SelectField";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin, isTechLead, roles } from "../../../../config/auth";
import { getUserById, listTeamMembersForLead, listTechLeads } from "../../../../lib/data/team";
import { avatarUrlForUser } from "../../../../lib/data/avatar-paths";
import {
  listModuleAssignmentsForUser,
  listProjectAssignmentsForUser,
} from "../../../../lib/data/assignments";
import { formatStatus } from "../../../../lib/data/types";
import { roleLabel } from "../../../../lib/auth/role-labels";
import { assignUserToTechLeadAction, removeTeamMemberFromProfileAction, setUserActiveAction } from "../../../../features/team/actions";

export const metadata = { title: "Team Member — DevCrew" };

type Props = { params: Promise<{ id: string }> };

async function TeamMemberContent({ params }: Props) {
  const { id } = await params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) notFound();

  const viewer = await requireUser();
  const member = await getUserById(userId);
  if (!member) notFound();
  const isOwnTeamMember = isTechLead(viewer.role) && member.teamLeadId === viewer.id;
  if (!isAdmin(viewer.role) && viewer.id !== String(userId) && !isOwnTeamMember) {
    redirect("/my-dashboard");
  }

  const admin = isAdmin(viewer.role);
  const [projectAssignments, moduleAssignments, techLeads, leadMembers] = await Promise.all([
    listProjectAssignmentsForUser(userId),
    listModuleAssignmentsForUser(userId),
    admin && member.role !== roles.techLead ? listTechLeads() : Promise.resolve([]),
    admin && member.role === roles.techLead ? listTeamMembersForLead(member.id) : Promise.resolve([]),
  ]);

  const outstanding = [...projectAssignments, ...moduleAssignments].filter(
    (a) => a.isActive && !["APPROVED"].includes(a.status),
  ).length;
  const avatarUrl = avatarUrlForUser(member.id, member.avatarPath, member.updatedAt);
  const openAssignments = [...projectAssignments, ...moduleAssignments].filter(
    (assignment) => assignment.isActive && assignment.status !== "APPROVED",
  ).length;
  const activeLeadOptions = techLeads
    .filter((lead) => lead.isActive)
    .map((lead) => ({ value: lead.id, label: lead.name, description: lead.email }));
  const currentLeadIsAvailable = activeLeadOptions.some((lead) => lead.value === member.teamLeadId);

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">
            <Link
              href={isAdmin(viewer.role) || isTechLead(viewer.role) ? "/team" : "/my-dashboard"}
              className="ui-link"
            >
              {isAdmin(viewer.role) || isTechLead(viewer.role) ? "Team" : "My dashboard"}
            </Link>{" "}
            / {member.name}
          </p>
        </div>
        {viewer.id === member.id && (
          <Link href="/profile" className="ui-btn-secondary text-xs">
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            Edit my profile
          </Link>
        )}
      </div>

      <section className="ui-card flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <Avatar src={avatarUrl} name={member.name} designation={member.designation || roleLabel(member.role)} size="xl" shape="circle" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="ui-title">{member.name}</h1>
            <StatusBadge value={member.isActive ? "ACTIVE" : "INACTIVE"} />
            <span className="ui-badge ui-badge-neutral">{roleLabel(member.role)}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-4 w-4" aria-hidden="true" />
              {member.email}
            </span>
            {member.designation && (
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
                {member.designation}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Joined TestHub {member.createdAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
            </span>
            {member.yearOfJoining && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Employment start year {member.yearOfJoining}
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ui-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted">
            Project assignments
          </div>
          <div className="mt-2 text-3xl font-bold text-ink tabular-nums">
            {projectAssignments.length}
          </div>
        </div>
        <div className="ui-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted">
            Module assignments
          </div>
          <div className="mt-2 text-3xl font-bold text-ink tabular-nums">
            {moduleAssignments.length}
          </div>
        </div>
        <div className="ui-card p-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted">
            Outstanding (not approved)
          </div>
          <div className="mt-2 text-3xl font-bold text-ink tabular-nums">{outstanding}</div>
        </div>
      </div>

      {admin && member.role !== roles.admin && (
        <section className="ui-card overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line px-5 py-4 sm:px-6">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-soft text-brand">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ink">Team and access</h2>
              <p className="mt-0.5 text-xs text-muted">Manage this person’s team membership and account access.</p>
            </div>
          </div>

          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
            {member.role === roles.techLead ? (
              <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Users className="h-4 w-4 text-brand" aria-hidden="true" />
                  Team ownership
                </div>
                <p className="mt-2 text-sm leading-6 text-muted">
                  This Tech Lead has {leadMembers.length} team member{leadMembers.length === 1 ? "" : "s"}. You can deactivate the lead at any time. Reassign all members before removing the lead.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <ArrowRightLeft className="h-4 w-4 text-brand" aria-hidden="true" />
                  Team Lead assignment
                </div>
                <p className="mt-2 text-xs leading-5 text-muted">Choose another active Tech Lead to transfer this member directly, or select Unassigned. Existing project and module work stays assigned to this member.</p>
                <ActionForm action={assignUserToTechLeadAction} submitLabel="Save assignment" className="mt-4 space-y-3">
                  <input type="hidden" name="userId" value={member.id} />
                  <SelectField
                    name="teamLeadId"
                    label="Tech Lead"
                    defaultValue={currentLeadIsAvailable ? member.teamLeadId ?? "" : ""}
                    options={[
                      { value: "", label: "Unassigned" },
                      ...activeLeadOptions,
                    ]}
                  />
                </ActionForm>
                {member.teamLeadId && !currentLeadIsAvailable && (
                  <p className="mt-2 text-xs text-warning">The current Tech Lead is inactive or unavailable. Choose an active Tech Lead or leave this member unassigned.</p>
                )}
              </div>
            )}

            <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
                Account access
              </div>
              {openAssignments > 0 && (
                <p className="mt-2 text-xs leading-5 text-warning">
                  {openAssignments} open assignment{openAssignments === 1 ? "" : "s"} will remain in this person’s history if access is deactivated.
                </p>
              )}
              {member.role === roles.techLead && leadMembers.length > 0 && (
                <p className="mt-2 text-xs leading-5 text-warning">
                  Deactivating this Tech Lead keeps their {leadMembers.length} member{leadMembers.length === 1 ? "" : "s"} linked until you reassign them.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <ActionForm
                  action={setUserActiveAction}
                  submitLabel={member.isActive ? "Deactivate" : "Activate"}
                  variant={member.isActive ? "danger" : "secondary"}
                  size="sm"
                  confirmMessage={member.isActive ? `Deactivate ${member.name}? Their history will remain available.` : undefined}
                  className="inline-flex"
                >
                  <input type="hidden" name="userId" value={member.id} />
                  <input type="hidden" name="active" value={member.isActive ? "false" : "true"} />
                </ActionForm>
                <ActionForm
                  action={removeTeamMemberFromProfileAction}
                  submitLabel="Remove person"
                  variant="danger"
                  size="sm"
                  confirmMessage={member.role === roles.techLead
                    ? `Remove ${member.name}? Their team must be reassigned first.`
                    : `Remove ${member.name}? Their current assignments will be deactivated and their history preserved.`}
                  className="inline-flex"
                  hideSubmitButton
                >
                  <input type="hidden" name="userId" value={member.id} />
                  <button
                    type="submit"
                    disabled={member.role === roles.techLead && leadMembers.length > 0}
                    className="ui-btn-danger min-h-9 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Remove person
                  </button>
                </ActionForm>
              </div>
              {member.role === roles.techLead && leadMembers.length > 0 && (
                <p className="mt-2 text-xs text-muted">Reassign the team members before removing this Tech Lead.</p>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="ui-card overflow-hidden">
        <div className="border-b border-line px-6 py-4">
          <h2 className="text-sm font-semibold text-ink">Project assignment history</h2>
        </div>
        {projectAssignments.length === 0 ? (
          <div className="p-6">
            <p className="ui-empty mt-0">No project assignments.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead className="border-b border-line bg-surface-2">
                <tr>
                  <th className="ui-th pl-6">Project</th>
                  <th className="ui-th">Status</th>
                  <th className="ui-th">Due</th>
                  <th className="ui-th">Active</th>
                  <th className="ui-th pr-6">Assigned by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {projectAssignments.map((a) => (
                  <tr key={a.id}>
                    <td className="ui-td pl-6">
                      <Link href={`/projects/${a.projectId}`} className="ui-link font-medium">
                        {a.projectName}
                      </Link>
                    </td>
                    <td className="ui-td">
                      <StatusBadge value={a.status} label={formatStatus(a.status)} />
                    </td>
                    <td className="ui-td tabular-nums">{a.dueDate ?? "—"}</td>
                    <td className="ui-td"><StatusBadge value={a.isActive ? "ACTIVE" : "INACTIVE"} /></td>
                    <td className="ui-td pr-6">{a.assignedByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ui-card overflow-hidden">
        <div className="border-b border-line px-6 py-4">
          <h2 className="text-sm font-semibold text-ink">Module assignment history</h2>
        </div>
        {moduleAssignments.length === 0 ? (
          <div className="p-6">
            <p className="ui-empty mt-0">No module assignments.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-table">
              <thead className="border-b border-line bg-surface-2">
                <tr>
                  <th className="ui-th pl-6">Module</th>
                  <th className="ui-th">Project</th>
                  <th className="ui-th">Status</th>
                  <th className="ui-th">Due</th>
                  <th className="ui-th">Active</th>
                  <th className="ui-th pr-6">Assigned by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {moduleAssignments.map((a) => (
                  <tr key={a.id}>
                    <td className="ui-td pl-6 font-medium text-ink">{a.moduleName}</td>
                    <td className="ui-td">
                      <Link href={`/projects/${a.projectId}`} className="ui-link">
                        {a.projectName}
                      </Link>
                    </td>
                    <td className="ui-td">
                      <StatusBadge value={a.status} label={formatStatus(a.status)} />
                    </td>
                    <td className="ui-td tabular-nums">{a.dueDate ?? "—"}</td>
                    <td className="ui-td"><StatusBadge value={a.isActive ? "ACTIVE" : "INACTIVE"} /></td>
                    <td className="ui-td pr-6">{a.assignedByName}</td>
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

export default function TeamMemberPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <main className="space-y-6">
          <div className="ui-card h-36 animate-pulse" />
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="ui-card h-28 animate-pulse" />
            ))}
          </div>
          <div className="ui-card h-64 animate-pulse" />
        </main>
      }
    >
      <TeamMemberContent params={params} />
    </Suspense>
  );
}
