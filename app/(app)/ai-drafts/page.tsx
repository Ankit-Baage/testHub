import { Suspense } from "react";
import { Sparkles } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { RecordTable, type RecordColumn } from "../../../components/ui/RecordTable";
import { requireUser } from "../../../lib/auth/session";
import { listProjectsForUser } from "../../../lib/data/projects";
import { canAccessProject } from "../../../lib/data/access";
import { listAiDraftsForUser } from "../../../lib/data/ai-drafts";
import { aiDraftStatuses, type AiDraftStatus } from "../../../lib/ai/types";
import { readAiConfig } from "../../../lib/ai/config";
import { ActionForm } from "../../../components/ui/ActionForm";
import { SelectField } from "../../../components/ui/SelectField";
import { TextField } from "../../../components/ui/TextField";
import { generateAiDraftAction } from "../../../features/ai-drafts/actions";

export const metadata = { title: "AI drafts — TestHub" };

type Props = { searchParams: Promise<{ projectId?: string; status?: string }> };

function formatDate(value: Date): string {
  return value.toISOString().slice(0, 19).replace("T", " ");
}

const columns: RecordColumn[] = [
  { key: "title", header: "Draft", kind: "link", href: "/ai-drafts/{id}", subKey: "meta" },
  { key: "projectName", header: "Project", kind: "link", href: "/projects/{projectId}" },
  { key: "model", header: "Model", kind: "muted" },
  { key: "status", header: "Status", kind: "status" },
  { key: "createdAt", header: "Created", kind: "datetime" },
  { key: "createdBy", header: "Created by", kind: "muted" },
];

async function AiDraftsContent({ searchParams }: Props) {
  const user = await requireUser();
  const sp = await searchParams;
  const requestedProjectId = sp.projectId && /^\d+$/.test(sp.projectId) ? Number(sp.projectId) : null;
  const projectId = requestedProjectId && (await canAccessProject(user, requestedProjectId))
    ? requestedProjectId
    : null;
  const status = aiDraftStatuses.includes(sp.status as AiDraftStatus)
    ? (sp.status as AiDraftStatus)
    : undefined;

  const [projects, drafts] = await Promise.all([
    listProjectsForUser(user),
    listAiDraftsForUser(user, { projectId: projectId ?? undefined, status }),
  ]);
  const aiReady = Boolean(readAiConfig());

  return (
    <main className="space-y-6">
      <PageHeader
        title="AI-assisted test drafts"
        description="Drafts are generated from real project records by a local model. They are not active test cases, no test is executed, and nothing changes until an admin approves a draft."
        icon={Sparkles}
      />

      <section className="ui-card p-4">
        <h2 className="font-medium">Generate drafts</h2>
        {projects.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Create a project first.</p>
        ) : (
          <>
            {!aiReady && (
              <p className="ui-card ui-card-warning mt-2 p-3 text-sm">
                Local AI is not configured. Set <code>TESTHUB_AI_BASE_URL</code> to a loopback
                endpoint and <code>TESTHUB_AI_MODEL</code> in the server environment before generating.
              </p>
            )}
            <ActionForm
              action={generateAiDraftAction}
              submitLabel="Generate drafts"
              pendingLabel="Generating..."
              className="mt-3 grid gap-3 sm:grid-cols-3"
            >
              <SelectField
                name="projectId"
                label="Project"
                defaultValue={projects[0] ? String(projects[0].id) : ""}
                options={projects.map((p) => ({ value: String(p.id), label: `${p.name} (${p.code})` }))}
                required
              />
              <SelectField
                name="maxDrafts"
                label="Number of drafts"
                defaultValue="2"
                options={[
                  { value: "1", label: "1 draft" },
                  { value: "2", label: "2 drafts" },
                  { value: "3", label: "3 drafts" },
                ]}
              />
              <div className="sm:col-span-3">
                <TextField
                  id="ai-focus"
                  name="focus"
                  label="Focus (human request, not a verified fact)"
                  maxLength={2000}
                  placeholder="e.g. checkout validation edge cases"
                  hint="Optional guidance for the local model. Facts still come from real project records."
                />
              </div>
            </ActionForm>
          </>
        )}
      </section>

      <section className="ui-card p-4">
        <h2 className="font-medium">Filters</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3" method="get">
          <div className="min-w-[240px]">
            <SelectField name="projectId" label="Project" defaultValue={projectId ? String(projectId) : ""} options={[{ value: "", label: "All visible projects" }, ...projects.map((p) => ({ value: String(p.id), label: p.name }))]} />
          </div>
          <div className="min-w-[200px]">
            <SelectField name="status" label="Status" defaultValue={status ?? ""} options={[{ value: "", label: "All statuses" }, ...aiDraftStatuses.map((s) => ({ value: s, label: s }))]} />
          </div>
          <button type="submit" className="ui-btn-secondary">Apply</button>
        </form>
      </section>

      <section className="animate-enter space-y-3">
        <h2 className="text-base font-bold text-ink">Drafts ({drafts.length})</h2>
        <RecordTable
          rows={drafts.map((draft) => ({
            id: draft.id,
            title: draft.title,
            meta: `${draft.moduleName || "No module"}${draft.approvedTestCaseId ? ` · Approved as case #${draft.approvedTestCaseId}` : ""}`,
            projectId: draft.projectId,
            projectName: draft.projectName,
            model: draft.model || "—",
            status: draft.status,
            createdAt: formatDate(draft.createdAt),
            createdBy: draft.createdByName || String(draft.createdBy),
          }))}
          columns={columns}
          searchPlaceholder="Search drafts by title, project, model, or status..."
          emptyTitle="No drafts visible"
          emptyDescription="Generated drafts await review before becoming active test cases."
          caption="AI drafts"
        />
      </section>

      <section className="ui-card p-4 text-sm text-muted">
        <h2 className="font-semibold text-ink">Boundaries</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Only local loopback model endpoints are accepted; project context is never sent to a remote service.</li>
          <li>Verified database facts and AI suggestions are stored and displayed separately.</li>
          <li>Approval creates a new case only; existing approved cases are never changed automatically.</li>
          <li>Generation, editing, approval, and rejection are all recorded in the audit trail.</li>
        </ul>
      </section>
    </main>
  );
}

export default function AiDraftsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={6} />}>
      <AiDraftsContent searchParams={searchParams} />
    </Suspense>
  );
}
