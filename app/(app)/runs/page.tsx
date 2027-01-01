import { Suspense } from "react";
import { PlayCircle } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { RecordTable, type RecordColumn } from "../../../components/ui/RecordTable";
import { requireUser } from "../../../lib/auth/session";
import { listRunsForUser } from "../../../lib/data/runs";

export const metadata = { title: "Runs — DevCrew" };

const columns: RecordColumn[] = [
  { key: "label", header: "Run", kind: "link", href: "/runs/{id}", sortKey: "id", subKey: "name" },
  { key: "projectName", header: "Project", kind: "link", href: "/projects/{projectId}" },
  { key: "status", header: "Status", kind: "status" },
  { key: "triggerLabel", header: "Run source", kind: "badge", tone: "info" },
  { key: "commandLabel", header: "Command", kind: "muted" },
  { key: "startedAt", header: "Started", kind: "datetime" },
  { key: "finishedAt", header: "Finished", kind: "datetime" },
];

async function RunsContent() {
  const user = await requireUser();
  const runs = await listRunsForUser(user);
  const workerEnabled = Boolean(process.env.REDIS_URL?.trim());

  return (
    <main className="space-y-6">
      <PageHeader
        title="Automated runs"
        description="Test runs from GitHub Actions, local assignment runners, and queued workers."
        icon={PlayCircle}
      />
      {!workerEnabled && (
        <div className="ui-card ui-card-info p-4 text-sm text-ink">
          <p className="font-semibold">Cloud Serverless Mode</p>
          <p className="mt-1 text-xs text-muted">
            Local assignment runs and GitHub Actions results can be recorded without a server-side worker. Queued project runs still need Redis and a worker.
          </p>
        </div>
      )}
      <div className="animate-enter">
        <RecordTable
          rows={runs.map((run) => ({
            id: run.id,
            label: `#${run.id}`,
            name: run.name,
            projectId: run.projectId,
            projectName: run.projectName,
            status: run.status,
            triggerLabel: run.trigger === "LOCAL" ? "Local" : run.trigger === "WEBHOOK" ? "GitHub Actions" : run.trigger,
            commandLabel: run.commandLabel || "—",
            startedAt: run.startedAt ? run.startedAt.toISOString().slice(0, 19).replace("T", " ") : "—",
            finishedAt: run.finishedAt ? run.finishedAt.toISOString().slice(0, 19).replace("T", " ") : "—",
          }))}
          columns={columns}
          searchPlaceholder="Search runs by project, status, or command..."
          emptyTitle="No runs yet"
          emptyDescription="Queued runs from schedules, webhooks, or project pages will appear here."
          caption="Automated runs"
        />
      </div>
    </main>
  );
}

export default function RunsPage() {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={6} />}>
      <RunsContent />
    </Suspense>
  );
}
