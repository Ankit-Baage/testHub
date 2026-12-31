"use client";

import { createUiColumnHelper, DataTable, type UiColumnDef } from "./DataTable";
import { StatusBadge } from "./StatusBadge";
import Link from "next/link";

export type ReportSourceRow = {
  id: number;
  label: string;
  status: string;
  detail: string;
  auxiliary?: string;
  checked?: boolean;
  href?: string;
};

const helper = createUiColumnHelper<ReportSourceRow>();

export function ReportSourceTable({
  rows,
  mode,
  fieldName,
  selectable = false,
}: {
  rows: ReportSourceRow[];
  mode: "manual" | "automated";
  fieldName?: "manualExecutionIds" | "runIds";
  selectable?: boolean;
}) {
  const columns: UiColumnDef<ReportSourceRow>[] = [
    ...(selectable ? [helper.display({
      id: "include",
      header: "Include",
      enableSorting: false,
      cell: ({ row }) => <input
        type="checkbox"
        name={fieldName}
        value={row.original.id}
        defaultChecked={row.original.checked}
        aria-label={`Include ${row.original.label}`}
        className="h-4 w-4 accent-brand"
      />,
    })] : []),
    helper.accessor("label", {
      header: mode === "manual" ? "Case" : "Run",
      cell: ({ row, getValue }) => row.original.href
        ? <Link href={row.original.href} className="ui-link font-medium">{getValue()}</Link>
        : getValue(),
    }),
    helper.accessor("status", {
      header: "Status",
      cell: ({ getValue }) => <StatusBadge value={getValue()} />,
    }),
    helper.accessor("detail", {
      header: mode === "manual" ? "Completed" : "Command",
      cell: ({ getValue }) => <span className="text-muted">{getValue() || "—"}</span>,
    }),
    helper.accessor("auxiliary", {
      header: mode === "manual" ? "Tester" : "Finished",
      cell: ({ getValue }) => <span className="text-muted">{getValue() || "—"}</span>,
    }),
  ];

  return <DataTable
    data={rows}
    columns={columns}
    getRowId={(row) => String(row.id)}
    caption={mode === "manual" ? "Manual test executions" : "Automated test runs"}
    enableSearch={false}
    emptyTitle={mode === "manual" ? "No manual executions" : "No automated runs"}
    bare
  />;
}
