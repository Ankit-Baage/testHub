"use client";

import Link from "next/link";
import { ArrowUpRight, GitBranch, LaptopMinimal, UserRound } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../../components/ui/DataTable";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { formatStatus, moduleAssignmentPhaseLabels } from "../../../lib/data/types";
import type { ModuleAssignmentRow } from "../../../lib/data/assignments";
import type { RunRow } from "../../../lib/data/runs";
import type { RepoRunRow } from "../../../lib/data/repo-runs";

const workHelper = createUiColumnHelper<ModuleAssignmentRow>();
const runHelper = createUiColumnHelper<RunRow>();
const repoRunHelper = createUiColumnHelper<RepoRunRow>();

export function ModuleWorkAssignmentsTable({ rows }: { rows: ModuleAssignmentRow[] }) {
  const columns: UiColumnDef<ModuleAssignmentRow>[] = [
    workHelper.accessor("phase", {
      header: "Work phase",
      cell: ({ row }) => <span className="font-medium text-ink">{moduleAssignmentPhaseLabels[row.original.phase]}</span>,
    }),
    workHelper.accessor("assigneeName", {
      header: "Assigned to",
      cell: ({ row }) => <div><p className="font-medium text-ink">{row.original.assigneeName}</p><p className="mt-0.5 text-xs text-muted">{row.original.assigneeEmail}</p></div>,
    }),
    workHelper.accessor("status", {
      header: "Status",
      cell: ({ getValue, row }) => <div className="space-y-1"><StatusBadge value={getValue()} label={formatStatus(getValue())} />{!row.original.isActive && <p className="text-[11px] text-muted">Inactive assignment</p>}</div>,
    }),
    workHelper.accessor("dueDate", { header: "Due date", cell: ({ getValue }) => getValue() ?? "Not set" }),
    workHelper.accessor("updatedAt", { header: "Last updated", cell: ({ getValue }) => getValue().toISOString().slice(0, 10) }),
  ];

  return <DataTable data={rows} columns={columns} getRowId={(row) => String(row.id)} caption="Module work assignments" searchPlaceholder="Search phase, assignee, or status..." emptyTitle="No work assignments yet" emptyDescription="Design, frontend, and backend work assigned to this module will appear here." bare />;
}

export function ModuleTestRunsTable({ rows }: { rows: RunRow[] }) {
  const columns: UiColumnDef<RunRow>[] = [
    runHelper.accessor("createdAt", { header: "Run date", cell: ({ getValue }) => getValue().toISOString().slice(0, 16).replace("T", " ") }),
    runHelper.accessor("trigger", {
      header: "Source",
      cell: ({ row }) => <span className="inline-flex items-center gap-1.5 text-sm text-ink">{row.original.trigger === "LOCAL" ? <LaptopMinimal className="h-3.5 w-3.5 text-brand" aria-hidden="true" /> : <GitBranch className="h-3.5 w-3.5 text-brand" aria-hidden="true" />}{row.original.trigger === "LOCAL" ? "Local" : row.original.externalSource ? "CI" : formatStatus(row.original.trigger)}</span>,
    }),
    runHelper.accessor("triggeredByName", {
      header: "Started by",
      cell: ({ getValue }) => <span className="inline-flex items-center gap-1.5 text-sm text-ink"><UserRound className="h-3.5 w-3.5 text-muted" aria-hidden="true" />{getValue() || "Unknown"}</span>,
    }),
    runHelper.accessor("status", {
      header: "Result",
      cell: ({ row }) => <div className="space-y-1"><StatusBadge value={row.original.status} label={formatStatus(row.original.status)} />{row.original.testsTotal !== null && <p className="text-xs text-muted">{row.original.testsPassed ?? 0} passed · {row.original.testsFailed ?? 0} failed · {row.original.testsSkipped ?? 0} skipped</p>}</div>,
    }),
    runHelper.display({
      id: "view",
      header: "Details",
      cell: ({ row }) => <Link href={`/runs/${row.original.id}`} className="ui-btn-secondary min-h-9 px-3 text-xs no-underline">View run <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>,
    }),
  ];

  return <DataTable data={rows} columns={columns} getRowId={(row) => String(row.id)} caption="Module local and CI test runs" searchPlaceholder="Search test run, result, or source..." emptyTitle="No local or CI runs yet" emptyDescription="Runs linked to this module will appear here." bare />;
}

export function ModuleRepositoryRunsTable({ rows }: { rows: RepoRunRow[] }) {
  const columns: UiColumnDef<RepoRunRow>[] = [
    repoRunHelper.accessor("createdAt", { header: "Run date", cell: ({ getValue }) => getValue().toISOString().slice(0, 16).replace("T", " ") }),
    repoRunHelper.accessor("sourceType", {
      header: "Source",
      cell: ({ row }) => <span className="inline-flex items-center gap-1.5 text-sm text-ink">{row.original.sourceType === "LOCAL" ? <LaptopMinimal className="h-3.5 w-3.5 text-brand" aria-hidden="true" /> : <GitBranch className="h-3.5 w-3.5 text-brand" aria-hidden="true" />}{row.original.sourceType === "LOCAL" ? "Local repository" : "Git repository"}</span>,
    }),
    repoRunHelper.accessor("branch", { header: "Branch", cell: ({ getValue }) => <span className="font-mono text-xs text-muted">{getValue() || "—"}</span> }),
    repoRunHelper.accessor("status", {
      header: "Result",
      cell: ({ row }) => <div className="space-y-1"><StatusBadge value={row.original.status} label={formatStatus(row.original.status)} />{row.original.testsTotal !== null && <p className="text-xs text-muted">{row.original.testsPassed ?? 0} passed · {row.original.testsFailed ?? 0} failed · {row.original.testsSkipped ?? 0} skipped</p>}</div>,
    }),
    repoRunHelper.display({
      id: "view",
      header: "Details",
      cell: ({ row }) => <Link href={`/repo-runs/${row.original.id}`} className="ui-btn-secondary min-h-9 px-3 text-xs no-underline">View run <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>,
    }),
  ];

  return <DataTable data={rows} columns={columns} getRowId={(row) => String(row.id)} caption="Module repository test runs" searchPlaceholder="Search branch or result..." emptyTitle="No repository runs yet" emptyDescription="Runs started from the project repository controls will appear here." bare />;
}
