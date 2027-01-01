"use client";

import Link from "next/link";
import { ExternalLink, FolderOpenDot, GitBranch } from "lucide-react";
import {
  createUiColumnHelper,
  DataTable,
  type UiColumnDef,
} from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";

export type ProjectRow = {
  id: number;
  name: string;
  code: string;
  sourceType: string | null;
  sourceLocation: string | null;
  sourceHref: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
};

const helper = createUiColumnHelper<ProjectRow>();

const columns: UiColumnDef<ProjectRow>[] = [
  helper.accessor("id", {
    header: "ID",
    cell: (info) => (
      <span className="font-mono text-xs text-muted">#{info.getValue()}</span>
    ),
  }),
  helper.accessor("name", {
    header: "Name",
    cell: (info) => {
      const row = info.row.original;
      return (
        <div>
          <Link
            href={`/projects/${row.id}`}
            className="font-semibold text-ink no-underline transition-colors hover:text-brand"
          >
            {row.name}
          </Link>
          <div className="mt-1 font-mono text-[11px] text-muted">{row.code}</div>
        </div>
      );
    },
  }),
  helper.accessor("sourceType", {
    header: "Source",
    enableSorting: false,
    cell: (info) => {
      const v = info.getValue();
      if (v === "GIT") {
        return (
          <span className="ui-badge ui-badge-info">
            <GitBranch className="h-3 w-3" aria-hidden="true" />
            GitHub / Git
          </span>
        );
      }
      if (v === "LOCAL") {
        return (
          <span className="ui-badge ui-badge-warning">
            <FolderOpenDot className="h-3 w-3" aria-hidden="true" />
            Local folder
          </span>
        );
      }
      return <span className="text-xs text-muted">Not set</span>;
    },
  }),
  helper.accessor("sourceLocation", {
    header: "GitHub link / local path",
    enableSorting: false,
    cell: (info) => {
      const row = info.row.original;
      const value = info.getValue();
      if (!value) return <span className="text-muted">—</span>;
      const href = row.sourceHref;
      if (row.sourceType === "GIT" && href) {
        return (
          <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex max-w-[360px] items-center gap-1.5 break-all text-brand underline decoration-brand/30 underline-offset-2 hover:decoration-brand"
          >
            <span className="break-all">{value}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        );
      }
      return (
        <span className={`max-w-[360px] break-all text-xs ${row.sourceType === "LOCAL" ? "font-mono text-ink/85" : "text-muted"}`}>
          {value}
        </span>
      );
    },
  }),
  helper.accessor("status", {
    header: "Status",
    cell: (info) => <StatusBadge value={info.getValue()} />,
  }),
  helper.accessor("updatedAt", {
    header: "Last edited on",
    cell: (info) => <span className="text-muted">{info.getValue().slice(0, 10)}</span>,
  }),
  helper.accessor("createdAt", {
    header: "Included on",
    cell: (info) => <span className="text-muted">{info.getValue().slice(0, 10)}</span>,
  }),
];

export function ProjectsTable({ projects }: { projects: ProjectRow[] }) {
  return (
    <DataTable
      data={projects}
      columns={columns}
      getRowId={(row) => String(row.id)}
      searchPlaceholder="Search projects by name, code, or source..."
      emptyTitle="No projects to show"
      emptyDescription="Create a project above to organize modules, test cases, and test runs."
      caption="Projects"
      enableSearch={projects.length > 0}
    />
  );
}
