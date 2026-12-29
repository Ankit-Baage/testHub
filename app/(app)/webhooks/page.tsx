import Link from "next/link";
import { Suspense } from "react";
import { Webhook } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { WebhooksTable } from "../../../features/webhooks/WebhooksTable";
import { requireUser } from "../../../lib/auth/session";
import { isAdmin } from "../../../config/auth";
import { listProjectsForUser } from "../../../lib/data/projects";
import { canAccessProject } from "../../../lib/data/access";
import { listCiWebhookConfigsForUser } from "../../../lib/data/webhooks";
import { ciWebhookEvents } from "../../../lib/webhooks/payload";
import { ActionForm } from "../../../components/ui/ActionForm";
import { SelectField } from "../../../components/ui/SelectField";
import { TextField } from "../../../components/ui/TextField";
import { upsertCiWebhookConfigAction } from "../../../features/webhooks/actions";

export const metadata = { title: "Webhooks — DevCrew" };

type Props = { searchParams: Promise<{ projectId?: string }> };

function formatDate(value: Date | null): string {
  return value ? value.toISOString().slice(0, 19).replace("T", " ") : "—";
}

async function WebhooksContent({ searchParams }: Props) {
  const user = await requireUser();
  const admin = isAdmin(user.role);
  const sp = await searchParams;
  const requestedProjectId = sp.projectId && /^\d+$/.test(sp.projectId) ? Number(sp.projectId) : null;
  const projectId = requestedProjectId && (await canAccessProject(user, requestedProjectId))
    ? requestedProjectId
    : null;

  const [projects, configs] = await Promise.all([
    listProjectsForUser(user),
    listCiWebhookConfigsForUser(user, projectId ?? undefined),
  ]);

  return (
    <main className="space-y-6">
      <PageHeader
        title="CI webhooks"
        description="Inbound webhooks create real run records from verified CI events. No outbound CI calls, no inferred test results, and no session-based access to the webhook endpoint."
        icon={Webhook}
      />

      <section className="ui-card p-4">
        <h2 className="font-medium">Filters</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3" method="get">
          <div className="min-w-[240px]">
            <SelectField
              name="projectId"
              label="Project"
              defaultValue={projectId ? String(projectId) : ""}
              options={[{ value: "", label: "All visible projects" }, ...projects.map((p) => ({ value: String(p.id), label: p.name }))]}
            />
          </div>
          <button type="submit" className="ui-btn-secondary">Apply</button>
          <Link href="/runs" className="px-2 py-2 text-sm text-muted underline">Run history</Link>
        </form>
      </section>

      {admin && (
        <section className="ui-card p-4">
          <h2 className="font-medium">Configure a project webhook</h2>
          <p className="mt-1 text-sm text-muted">
            Send POST requests to <code>/api/webhooks/ci</code> with header{" "}
            <code>x-testhub-webhook-secret</code> and a JSON body: projectId, source, event,
            externalId, and optional runName, testingAssignmentId, actor, branch, commitSha, pullRequestUrl,
            reportUrl, minimumGateStatus, testSuiteStatus, and test counts. The secret comes from server environment only.
          </p>
          {projects.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Create a project first.</p>
          ) : (
            <ActionForm action={upsertCiWebhookConfigAction} submitLabel="Save config" className="mt-3 grid gap-3 sm:grid-cols-2">
              <SelectField
                name="projectId"
                label="Project"
                defaultValue={projects[0] ? String(projects[0].id) : ""}
                options={projects.map((p) => ({ value: String(p.id), label: p.name }))}
                required
              />
              <TextField id="webhook-source" name="sourceName" label="Expected source" required maxLength={80} placeholder="github-actions" hint="Must match the 'source' value sent by CI." />
              <fieldset className="sm:col-span-2">
                <legend className="ui-label">Accepted events</legend>
                <div className="flex flex-wrap gap-4">
                  {ciWebhookEvents.map((event) => (
                    <label key={event} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="events" value={event} defaultChecked={event !== "RUN_CANCELLED"} />
                      {event}
                    </label>
                  ))}
                </div>
              </fieldset>
            </ActionForm>
          )}
        </section>
      )}

      <div className="animate-enter">
        <WebhooksTable
          admin={admin}
          rows={configs.map((c) => ({
            projectId: c.projectId,
            projectName: c.projectName,
            sourceName: c.sourceName,
            allowedEvents: c.allowedEvents.join(", ") || "—",
            lastReceivedAt: formatDate(c.lastReceivedAt),
            lastRunId: c.lastRunId,
            isEnabled: c.isEnabled,
          }))}
        />
      </div>

      <section className="ui-card p-4 text-sm text-muted">
        <h2 className="font-semibold text-ink">Notes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>The same project/source/event replay returns the original run instead of creating a duplicate.</li>
          <li>Runs created here have trigger WEBHOOK and report statuses only; no local command is executed and no test results are invented.</li>
          <li>Failed secret attempts are rate limited. Project-linked run results are shared with all active members of that organization.</li>
        </ul>
      </section>
    </main>
  );
}

export default function WebhooksPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={4} cols={6} />}>
      <WebhooksContent searchParams={searchParams} />
    </Suspense>
  );
}
