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
  deleteCiWebhookConfigAction,
  toggleCiWebhookConfigAction,
} from "./actions";

export type WebhookRow = {
  projectId: number;
  projectName: string;
  sourceName: string;
  allowedEvents: string;
  lastReceivedAt: string;
  lastRunId: number | null;
  isEnabled: boolean;
};

const helper = createUiColumnHelper<WebhookRow>();

export function buildWebhookColumns(admin: boolean): UiColumnDef<WebhookRow>[] {
  const columns: UiColumnDef<WebhookRow>[] = [
    helper.accessor("projectName", {
      header: "Project",
      cell: (info) => (
        <Link href={`/projects/${info.row.original.projectId}`} className="ui-link text-xs">
          {info.getValue()}
        </Link>
      ),
    }),
    helper.accessor("sourceName", {
      header: "Source",
      cell: (info) => <span className="ui-badge ui-badge-neutral">{info.getValue()}</span>,
    }),
    helper.accessor("allowedEvents", {
      header: "Events",
      cell: (info) => <span className="text-muted">{info.getValue()}</span>,
    }),
    helper.accessor("lastReceivedAt", {
      header: "Last received (UTC)",
      cell: (info) => {
        const row = info.row.original;
        return (
          <span className="font-mono text-xs text-muted">
            {info.getValue()}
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
                action={toggleCiWebhookConfigAction}
                submitLabel={row.isEnabled ? "Disable" : "Enable"}
                size="sm"
                className="inline-flex items-center gap-2"
              >
                <input type="hidden" name="projectId" value={row.projectId} />
                <input type="hidden" name="enabled" value={row.isEnabled ? "false" : "true"} />
              </ActionForm>
              <ActionForm
                action={deleteCiWebhookConfigAction}
                submitLabel="Delete"
                variant="danger"
                size="sm"
                className="inline-flex items-center gap-2"
              >
                <input type="hidden" name="projectId" value={row.projectId} />
              </ActionForm>
            </div>
          );
        },
      }),
    );
  }
  return columns;
}

export function WebhooksTable({ rows, admin }: { rows: WebhookRow[]; admin: boolean }) {
  return (
    <DataTable
      data={rows}
      columns={buildWebhookColumns(admin)}
      searchPlaceholder="Search webhooks by project, source, or event..."
      emptyTitle="No webhook configurations visible"
      emptyDescription="Configure a project webhook above to receive verified CI events."
      caption="CI webhook configurations"
      enableSearch={rows.length > 0}
    />
  );
}
