import { Suspense } from "react";
import { FolderKanban } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { requireUser } from "../../../lib/auth/session";
import { isAdmin, isTechLead } from "../../../config/auth";
import { listProjectOverviewsForUser } from "../../../lib/data/projects";
import { createProjectAction } from "../../../features/projects/actions";
import { ActionForm } from "../../../components/ui/ActionForm";
import { SelectField } from "../../../components/ui/SelectField";
import { TextAreaField } from "../../../components/ui/TextAreaField";
import { TextField } from "../../../components/ui/TextField";
import { ProjectsOverviewTable } from "../../../features/projects/ProjectsOverviewTable";

export const metadata = { title: "Projects — Task Management Center" };

function fmtDate(value: Date | null): string {
  if (!value) return "";
  return value.toISOString().slice(0, 10);
}

async function ProjectsContent() {
  const user = await requireUser();
  const admin = isAdmin(user.role);
  const techLead = isTechLead(user.role);
  const projects = await listProjectOverviewsForUser(user);

  return (
    <>
      <PageHeader
        title="Projects"
        description={
          admin
            ? "Projects across the organization. Track assignment, team lead ownership, and completion."
            : "Projects assigned to you. Track progress, team lead ownership, and completion."
        }
        icon={FolderKanban}
      />

      {techLead && (
        <section className="ui-card p-4">
          <h2 className="font-medium text-ink">Create project</h2>
          <p className="mt-1 text-sm text-muted">
            Add the project source now (GitHub URL or local folder) so runs and reports can be linked to it.
          </p>
          <ActionForm action={createProjectAction} submitLabel="Create project" className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField id="project-name" name="name" label="Name" required maxLength={120} placeholder="Admin Frontend" />
              <TextField id="project-code" name="code" label="Code" required maxLength={40} placeholder="ADMIN-FE" hint="Short unique identifier used in tables and URLs." />
            </div>
            <TextAreaField id="project-description" name="description" label="Description" maxLength={2000} rows={2} placeholder="What this project covers" />
            <div className="grid gap-3 sm:grid-cols-3">
              <SelectField
                name="sourceType"
                label="Source type"
                defaultValue=""
                options={[
                  { value: "", label: "No source yet" },
                  { value: "GIT", label: "GitHub / Git URL" },
                  { value: "LOCAL", label: "Local folder" },
                ]}
              />
              <div className="sm:col-span-2">
                <TextField
                  id="project-sourceLocation"
                  name="sourceLocation"
                  label="Source location"
                  maxLength={500}
                  placeholder="https://github.com/org/repo.git or E:\\office__project\\admin-frontend"
                  hint="Optional. Used to link repo/local runs and reports to this project."
                />
              </div>
            </div>
          </ActionForm>
        </section>
      )}

      <section className="animate-enter space-y-3">
        <div>
          <h2 className="text-base font-bold text-ink">{admin ? "All projects" : "Assigned projects"}</h2>
          <p className="mt-0.5 text-sm text-muted">ID, team lead, completion, and assignment date. Open a project for modules, runs, and reports.</p>
        </div>
        <ProjectsOverviewTable
          projects={projects.map((project) => ({
            id: project.id,
            name: project.name,
            code: project.code,
            status: project.status,
            assignedAt: fmtDate(project.assignedAt ?? project.createdAt),
            techLeadNames: project.techLeadNames,
            completionPercent: project.completionPercent,
          }))}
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
