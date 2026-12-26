"use client";

import Link from "next/link";
import {
  createUiColumnHelper,
  DataTable,
  type UiColumnDef,
} from "../../components/ui/DataTable";
import { StatusBadge } from "../../components/ui/StatusBadge";

export type TestCaseRow = {
  id: number;
  title: string;
  projectId: number;
  projectName: string;
  moduleName: string;
  testType: string;
  priority: string;
  status: string;
  isPublished: boolean;
  updatedAt: string;
};

const helper = createUiColumnHelper<TestCaseRow>();

const columns: UiColumnDef<TestCaseRow>[] = [
  helper.accessor("title", {
    header: "Title",
    cell: (info) => (
      <Link
        href={`/test-cases/${info.row.original.id}`}
        className="font-semibold text-brand no-underline transition-colors hover:text-brand-strong hover:underline"
      >
        {info.getValue()}
      </Link>
    ),
  }),
  helper.accessor("projectName", {
    header: "Project",
    cell: (info) => (
      <Link
        href={`/projects/${info.row.original.projectId}`}
        className="ui-link text-xs"
      >
        {info.getValue()}
      </Link>
    ),
  }),
  helper.accessor("moduleName", {
    header: "Module",
    cell: (info) => <span className="text-muted">{info.getValue()}</span>,
  }),
  helper.accessor("testType", {
    header: "Type",
    cell: (info) => <span className="ui-badge ui-badge-neutral">{info.getValue()}</span>,
  }),
  helper.accessor("priority", {
    header: "Priority",
    cell: (info) => {
      const value = info.getValue().toUpperCase();
      const tone = value === "HIGH" || value === "CRITICAL" ? "ui-badge-danger" : "ui-badge-warning";
      return <span className={`ui-badge ${tone}`}>{info.getValue()}</span>;
    },
  }),
  helper.accessor("status", {
    header: "Status",
    cell: (info) => <StatusBadge value={info.getValue()} />,
  }),
  helper.accessor("isPublished", {
    header: "Sharing",
    cell: (info) => (
      <StatusBadge
        value={info.getValue() ? "APPROVED" : "DRAFT"}
        label={info.getValue() ? "Published" : "Team work"}
      />
    ),
  }),
  helper.accessor("updatedAt", {
    header: "Updated",
    cell: (info) => <span className="text-muted">{info.getValue()}</span>,
  }),
];

export function TestCasesTable({ cases }: { cases: TestCaseRow[] }) {
  return (
    <DataTable
      data={cases}
      columns={columns}
      getRowId={(row) => String(row.id)}
      searchPlaceholder="Search test cases by title, project, or module..."
      emptyTitle="No test cases found"
      emptyDescription="Create test cases inside a project to start building your coverage."
      caption="Test cases"
      enableSearch={cases.length > 0}
    />
  );
}
