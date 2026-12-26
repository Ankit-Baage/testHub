import Link from "next/link";
import { Suspense } from "react";
import { CalendarClock } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { ConnectivityFallback } from "../../../components/ui/ConnectivityFallback";
import { SchedulesTable } from "../../../features/schedules/SchedulesTable";
import { requireUser } from "../../../lib/auth/session";
import { isAdmin } from "../../../config/auth";
import { listProjectsForUser } from "../../../lib/data/projects";
import { canAccessProject } from "../../../lib/data/access";
import { listSchedulesForUser, scheduleIntervalMinutes } from "../../../lib/data/schedules";
import { getAllowedRunCommands } from "../../../lib/queue/runs";
import { ActionForm } from "../../../components/ui/ActionForm";
import { SelectField } from "../../../components/ui/SelectField";
import { TextField } from "../../../components/ui/TextField";
import { createScheduleAction } from "../../../features/schedules/actions";

export const metadata = { title: "Schedules — TestHub" };

type Props = { searchParams: Promise<{ projectId?: string }> };

function formatDate(value: Date | null): string {
  return value ? value.toISOString().slice(0, 19).replace("T", " ") : "—";
}

async function SchedulesContent({ searchParams }: Props) {
  const user = await requireUser();
  const admin = isAdmin(user.role);
  const sp = await searchParams;
  const requestedProjectId = sp.projectId && /^\d+$/.test(sp.projectId) ? Number(sp.projectId) : null;
  const projectId = requestedProjectId && (await canAccessProject(user, requestedProjectId))
    ? requestedProjectId
    : null;

  const [projects, schedules] = await Promise.all([
    listProjectsForUser(user),
    listSchedulesForUser(user, projectId ?? undefined),
  ]);
  const allowedCommands = admin ? getAllowedRunCommands() : [];
  const workerEnabled = Boolean(process.env.REDIS_URL?.trim());

  return (
    <main className="space-y-6">
      <PageHeader
        title="Scheduled runs"
        description="Scheduled runs trigger allowlisted test suites or CI webhook pipelines."
        icon={CalendarClock}
      />
      {!workerEnabled && (
        <div className="ui-card ui-card-info p-4 text-sm text-ink">
          <p className="font-semibold">Cloud Serverless Mode</p>
          <p className="mt-1 text-xs text-muted">
            For recurring automated tests on Vercel, schedule a GitHub Actions <code className="rounded bg-surface px-1 py-0.5">cron</code> workflow that posts results to <code className="rounded bg-surface px-1 py-0.5">/api/webhooks/ci</code>.
          </p>
        </div>
      )}

      <section className="ui-card p-4">
        <h2 className="font-medium">Filters</h2>
        <form className="mt-3 flex flex-wrap items-end gap-3" method="get">
          <div className="min-w-[240px]">
            <SelectField
              name="projectId"
              label="Project"
              defaultValue={projectId ? String(projectId) : ""}
              options={[
                { value: "", label: "All visible projects" },
                ...projects.map((p) => ({ value: String(p.id), label: p.name })),
              ]}
            />
          </div>
          <button type="submit" className="ui-btn-secondary">Apply</button>
          <Link href="/runs" className="px-2 py-2 text-sm text-muted underline">Run history</Link>
        </form>
      </section>

      {admin && (
        <section className="ui-card p-4">
          <h2 className="font-medium">Add schedule</h2>
          {allowedCommands.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No commands are allowlisted. Set TESTHUB_ALLOWED_RUN_COMMANDS on the server first.
            </p>
          ) : (
            <ActionForm action={createScheduleAction} submitLabel="Add schedule" className="mt-3 grid gap-3 sm:grid-cols-2">
              <SelectField
                name="projectId"
                label="Project"
                defaultValue={projects[0] ? String(projects[0].id) : ""}
                options={projects.map((p) => ({ value: String(p.id), label: p.name }))}
                required
              />
              <TextField id="schedule-name" name="name" label="Name" required maxLength={120} placeholder="e.g. Nightly smoke" />
              <SelectField
                name="commandLabel"
                label="Allowlisted command"
                defaultValue={allowedCommands[0]?.label ?? ""}
                options={allowedCommands.map((c) => ({ value: c.label, label: c.label }))}
                hint="Only server-allowlisted commands can be scheduled."
                required
              />
              <SelectField
                name="intervalMinutes"
                label="Repeat every"
                defaultValue={String(scheduleIntervalMinutes[0] ?? 60)}
                options={scheduleIntervalMinutes.map((m) => ({ value: String(m), label: `${m} minute(s)` }))}
                required
              />
              <TextField id="schedule-env" name="environmentName" label="Environment (optional)" maxLength={120} placeholder="local" />
            </ActionForm>
          )}
        </section>
      )}

      <div className="animate-enter">
        <SchedulesTable
          admin={admin}
          rows={schedules.map((s) => ({
            id: s.id,
            name: s.name,
            projectId: s.projectId,
            projectName: s.projectName,
            intervalMinutes: s.intervalMinutes,
            commandLabel: s.commandLabel,
            environmentName: s.environmentName,
            lastError: s.lastError,
            nextRunAt: formatDate(s.nextRunAt),
            lastRunAt: formatDate(s.lastRunAt),
            lastRunId: s.lastRunId,
            isEnabled: s.isEnabled,
          }))}
        />
      </div>

      <section className="ui-card p-4 text-sm text-muted">
        <h2 className="font-semibold text-ink">Notes</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Schedules are stored locally and processed only while the separate worker is running.</li>
          <li>Each occurrence creates a real run record with trigger SCHEDULED, linked to its schedule.</li>
          <li>A schedule is disabled automatically if its command is no longer server-allowlisted.</li>
          <li>Admins can cancel a queued/running scheduled run from its run detail page.</li>
        </ul>
      </section>
    </main>
  );
}

export default function SchedulesPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ConnectivityFallback variant="table" rows={5} cols={7} />}>
      <SchedulesContent searchParams={searchParams} />
    </Suspense>
  );
}
