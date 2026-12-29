"use client";

import Link from "next/link";
import {
  createUiColumnHelper,
  DataTable,
  type UiColumnDef,
} from "../../components/ui/DataTable";
import { StatusBadge } from "../../components/ui/StatusBadge";

export type RepoRunRow = {
  id: number;
  sourceType: string;
  repoUrlDisplay: string;
  branch: string;
  status: string;
  requestedByName: string | null;
  duration: string;
  createdAt: string;
};

const helper = createUiColumnHelper<RepoRunRow>();

const columns: UiColumnDef<RepoRunRow>[] = [
  helper.accessor("id", {
    header: "Run",
    cell: (info) => (
      <Link href={`/repo-runs/${info.getValue()}`} className="ui-link font-mono">
        #{info.getValue()}
      </Link>
    ),
  }),
  helper.accessor("repoUrlDisplay", {
    header: "Source",
    enableSorting: false,
    cell: (info) => (
      <div className="flex max-w-[340px] items-center gap-2">
        <span className="ui-badge ui-badge-info shrink-0">
          {info.row.original.sourceType === "LOCAL" ? "LOCAL" : "GIT"}
        </span>
        <span className="truncate text-xs text-ink" title={info.getValue()}>
          {info.getValue()}
        </span>
      </div>
    ),
  }),
  helper.accessor("branch", {
    header: "Branch",
    cell: (info) => (
      <span className="ui-badge ui-badge-neutral">
        {info.row.original.sourceType === "LOCAL" ? "working tree" : info.getValue()}
      </span>
    ),
  }),
  helper.accessor("status", {
    header: "Status",
    cell: (info) => <StatusBadge value={info.getValue()} />,
  }),
  helper.accessor("requestedByName", {
    header: "Requested by",
    cell: (info) => <span className="text-muted">{info.getValue() ?? "â€”"}</span>,
  }),
  helper.accessor("duration", {
    header: "Duration",
    cell: (info) => <span className="text-muted">{info.getValue()}</span>,
  }),
  helper.accessor("createdAt", {
    header: "Created",
    cell: (info) => <span className="font-mono text-xs text-muted">{info.getValue()}</span>,
  }),
];

export function RepoRunsTable({ runs }: { runs: RepoRunRow[] }) {
  return (
    <DataTable
      data={runs}
      columns={columns}
      getRowId={(row) => String(row.id)}
      searchPlaceholder="Search runs by source, branch, status, or requester..."
      emptyTitle="No repository runs yet"
      emptyDescription="Start a run above to execute the Task Management Center gate or a project's own tests."
      caption="Repository test runs"
      enableSearch={runs.length > 0}
    />
  );
}

