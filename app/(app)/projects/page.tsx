import { Suspense } from "react";
import { FolderKanban } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { requireUser } from "../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../config/auth";
import { listProjectOverviewsForUser } from "../../../lib/data/projects";
import { ProjectsOverviewTable } from "../../../features/projects/ProjectsOverviewTable";
import { ProjectCreateModal } from "../../../modules/lead/projects/ProjectCreateModal";
import { listAssignableTeamMembers } from "../../../lib/data/team";

export const metadata = { title: "Projects — DevCrew" };

function fmtDate(value: Date | null): string {
  if (!value) return "";
  return value.toISOString().slice(0, 10);
}

async function ProjectsContent() {
  const user = await requireUser();
  const admin = isAdmin(user.role);
  const techLead = isTechLead(user.role);
  const [projects, assignableMembers] = await Promise.all([
    listProjectOverviewsForUser(user),
    techLead ? listAssignableTeamMembers(user) : Promise.resolve([]),
  ]);
  const members = [
    ...assignableMembers.map((member) => ({ id: member.id, name: member.name, designation: member.designation, role: member.role })),
    ...(techLead ? [{ id: user.id, name: user.name ?? "Tech Lead", designation: "Tech Lead", role: "tech_lead" }] : []),
  ];

  return (
    <>
      <PageHeader
        title="Projects"
        description={
          admin
            ? "Projects across the organization. Track assignment, team lead ownership, and completion."
            : "Your projects, module planning, and delivery progress."
        }
        icon={FolderKanban}
        actions={techLead ? <ProjectCreateModal members={members} /> : undefined}
      />

      <section className="animate-enter space-y-3">
        <div>
          <h2 className="text-base font-bold text-ink">{admin ? "All projects" : "Assigned projects"}</h2>
          <p className="mt-0.5 text-sm text-muted">{techLead ? "Review project progress, edit details, add modules, or manage assignments." : "ID, team lead, completion, and assignment date. Open a project for modules, runs, and reports."}</p>
        </div>
        <ProjectsOverviewTable
          projects={projects.map((project) => ({
            id: project.id,
            name: project.name,
            code: project.code,
            status: project.status,
            phase: project.phase,
            assignedMemberIds: project.assignedMemberIds,
            assignedMemberNames: project.assignedMemberNames,
            assignedAt: fmtDate(project.assignedAt ?? project.createdAt),
            techLeadNames: project.techLeadNames,
            startedAssignments: project.startedAssignments,
            completionPercent: project.completionPercent,
            description: project.description,
            sourceType: project.sourceType,
            sourceLocation: project.sourceLocation,
          }))}
          isTechLead={techLead}
          members={members}
        />
      </section>
    </>
  );
}

export default function ProjectsPage() {
  return (
    <main className="space-y-6">
      <Suspense fallback={<ConnectivityFallback variant="table" rows={4} cols={5} />}>
        <ProjectsContent />
      </Suspense>
    </main>
  );
}

