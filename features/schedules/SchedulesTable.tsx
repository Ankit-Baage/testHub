"use client";

import Link from "next/link";
import {
  createUiColumnHelper,
  DataTable,
  type UiColumnDef,
} from "../../components/ui/DataTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ActionForm } from "../../components/ui/ActionForm";
import {
  deleteScheduleAction,
  toggleScheduleAction,
} from "./actions";

export type ScheduleRow = {
  id: number;
  name: string;
  projectId: number;
  projectName: string;
  intervalMinutes: number;
  commandLabel: string | null;
  environmentName: string | null;
  lastError: string | null;
  nextRunAt: string;
  lastRunAt: string;
  lastRunId: number | null;
  isEnabled: boolean;
};

const helper = createUiColumnHelper<ScheduleRow>();

export function buildScheduleColumns(admin: boolean): UiColumnDef<ScheduleRow>[] {
  const columns: UiColumnDef<ScheduleRow>[] = [
    helper.accessor("name", {
      header: "Schedule",
      cell: (info) => {
        const row = info.row.original;
        return (
          <div className="max-w-[280px]">
            <span className="font-semibold text-ink">#{row.id} {row.name}</span>
            <span className="mt-0.5 block text-xs text-muted">
              {row.commandLabel || "—"}{row.environmentName ? ` · ${row.environmentName}` : ""}
            </span>
            {row.lastError && <span className="mt-1 block text-xs font-medium text-danger">{row.lastError}</span>}
          </div>
        );
      },
    }),
    helper.accessor("projectName", {
      header: "Project",
      cell: (info) => (
        <Link href={`/projects/${info.row.original.projectId}`} className="ui-link text-xs">
          {info.getValue()}
        </Link>
      ),
    }),
    helper.accessor("intervalMinutes", {
      header: "Interval",
      cell: (info) => <span className="text-muted">{info.getValue()} min</span>,
    }),
    helper.accessor("nextRunAt", {
      header: "Next run (UTC)",
      cell: (info) => <span className="font-mono text-xs text-muted">{info.getValue()}</span>,
    }),
    helper.accessor("lastRunAt", {
      header: "Last run",
      cell: (info) => {
        const row = info.row.original;
        return row.lastRunAt === "—" ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="font-mono text-xs text-muted">
            {row.lastRunAt}
            {row.lastRunId && <> · <Link href={`/runs/${row.lastRunId}`} className="ui-link">#{row.lastRunId}</Link></>}
          </span>
        );
      },
    }),
    helper.accessor("isEnabled", {
      header: "Status",
      cell: (info) => <StatusBadge value={info.getValue() ? "ENABLED" : "DISABLED"} />,
    }),
  ];

  if (admin) {
    columns.push(
      helper.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex flex-wrap items-center gap-2">
              <ActionForm
                action={toggleScheduleAction}
                submitLabel={row.isEnabled ? "Disable" : "Enable"}
                size="sm"
                className="inline-flex items-center gap-2"
              >
                <input type="hidden" name="scheduleId" value={row.id} />
                <input type="hidden" name="enabled" value={row.isEnabled ? "false" : "true"} />
              </ActionForm>
              <ActionForm
                action={deleteScheduleAction}
                submitLabel="Delete"
                variant="danger"
                size="sm"
                className="inline-flex items-center gap-2"
              >
                <input type="hidden" name="scheduleId" value={row.id} />
              </ActionForm>
            </div>
          );
        },
      }),
    );
  }

  return columns;
}

export function SchedulesTable({ rows, admin }: { rows: ScheduleRow[]; admin: boolean }) {
  return (
    <DataTable
      data={rows}
      columns={buildScheduleColumns(admin)}
      searchPlaceholder="Search schedules by name, project, or command..."
      emptyTitle="No schedules visible"
      emptyDescription="Add a schedule above to enqueue recurring real runs."
      caption="Scheduled runs"
      enableSearch={rows.length > 0}
    />
  );
}
