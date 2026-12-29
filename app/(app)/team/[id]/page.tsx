import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { Briefcase, CalendarDays, Mail, UserRound } from "lucide-react";
import { Avatar } from "../../../../components/ui/Avatar";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { requireUser } from "../../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../../config/auth";
import { getUserById } from "../../../../lib/data/team";
import { avatarUrlForUser } from "../../../../lib/data/avatar-paths";
import {
  listModuleAssignmentsForUser,
  listProjectAssignmentsForUser,
} from "../../../../lib/data/assignments";
import { formatStatus } from "../../../../lib/data/types";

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

  const [projectAssignments, moduleAssignments] = await Promise.all([
    listProjectAssignmentsForUser(userId),
    listModuleAssignmentsForUser(userId),
  ]);

  const outstanding = [...projectAssignments, ...moduleAssignments].filter(
    (a) => a.isActive && !["APPROVED"].includes(a.status),
  ).length;
  const avatarUrl = avatarUrlForUser(member.id, member.avatarPath, member.updatedAt);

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
        <Avatar src={avatarUrl} name={member.name} designation={member.designation || member.role} size="xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="ui-title">{member.name}</h1>
            <StatusBadge value={member.isActive ? "ACTIVE" : "INACTIVE"} />
            <span className="ui-badge ui-badge-neutral">{member.role}</span>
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
            {member.yearOfJoining && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                Joined {member.yearOfJoining}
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
