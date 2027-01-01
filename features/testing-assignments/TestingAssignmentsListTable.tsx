"use client";

import Link from "next/link";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../components/ui/DataTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { formatStatus } from "../../lib/data/types";
import type { TestingAssignmentRow } from "../../lib/data/testing-assignments";
import { CloneTestingRepositoryButton } from "./CloneTestingRepositoryButton";
import { TestingAssignmentActions } from "./TestingAssignmentActions";
import { DevqShareCommandButton } from "../devq/DevqShareCommandButton";

type Row = { assignment: TestingAssignmentRow; isWorker: boolean };
const helper = createUiColumnHelper<Row>();

export function TestingAssignmentsListTable({
  assignments,
  canReview,
  isTester,
  currentUserId,
  showActions = true,
  showRepositoryControls = true,
  summaryOnly = false,
}: {
  assignments: TestingAssignmentRow[];
  canReview: boolean;
  isTester: boolean;
  currentUserId: string;
  showActions?: boolean;
  showRepositoryControls?: boolean;
  summaryOnly?: boolean;
}) {
  const rows = assignments.map((assignment) => ({
    assignment,
    isWorker: isTester || assignment.testerId === currentUserId,
  }));
  const columns: UiColumnDef<Row>[] = [
    helper.accessor((row) => `${row.assignment.projectName} ${row.assignment.projectCode} ${row.assignment.moduleName ?? ""} ${row.assignment.moduleCode ?? ""}`, {
      id: "scope",
      header: "Project / scope",
      cell: ({ row }) => {
        const assignment = row.original.assignment;
        return <div className="min-w-48">
          <p className="font-semibold text-ink">{assignment.projectName}</p>
          <p className="mt-0.5 font-mono text-xs text-muted">{assignment.projectCode}</p>
          <p className="mt-2 text-sm text-ink">{assignment.scope === "PROJECT" ? "Whole project" : assignment.moduleName}</p>
          {assignment.scope === "MODULE" && <p className="font-mono text-xs text-muted">{assignment.moduleCode}</p>}
          {!summaryOnly && <p className="mt-2 max-w-sm whitespace-pre-wrap text-xs leading-5 text-muted">{assignment.instructions}</p>}
        </div>;
      },
    }),
    helper.accessor((row) => row.assignment.status, {
      id: "status",
      header: "Status",
      cell: ({ row }) => <div className="min-w-32"><StatusBadge value={row.original.assignment.status} label={formatStatus(row.original.assignment.status)} /><p className="mt-2 text-xs text-muted">Due {row.original.assignment.dueDate ?? "Not set"}</p></div>,
    }),
    helper.accessor((row) => row.assignment.latestSubmission?.summary ?? row.assignment.latestRun?.status ?? "No report yet", {
      id: "reportCi",
      header: "Latest run",
      cell: ({ row }) => {
        const assignment = row.original.assignment;
        if (!assignment.latestRun) return <span className="text-sm text-muted">Not run yet</span>;
        const method = assignment.latestRun.externalSource === "testhub-local" ? "Local" : "GitHub Actions";
        return <div className="min-w-36 space-y-1.5 text-xs">
          <p className="font-semibold text-ink">{method}</p>
          <Link href={`/runs/${assignment.latestRun.id}`} className="ui-link">Run #{assignment.latestRun.id}</Link>
          <StatusBadge value={assignment.latestRun.status} />
        </div>;
      },
    }),
    ...(showActions ? [helper.display({
      id: "actions",
      header: "Action",
      cell: ({ row }) => <div className="flex flex-wrap items-center gap-2">
        {showRepositoryControls && row.original.assignment.sourceType === "GIT" && row.original.assignment.sourceLocation && <CloneTestingRepositoryButton repoUrl={row.original.assignment.sourceLocation} branchName={row.original.assignment.branchName} githubCiConfigured={row.original.assignment.githubCiConfigured} />}
        {!row.original.assignment.githubCiConfigured && row.original.isWorker && <DevqShareCommandButton projectCode={row.original.assignment.projectCode} moduleCode={row.original.assignment.scope === "MODULE" ? row.original.assignment.moduleCode : null} compact />}
        <TestingAssignmentActions assignment={row.original.assignment} canReview={canReview} isWorker={row.original.isWorker} showLocalRun={row.original.assignment.githubCiConfigured} />
      </div>,
    })] : []),
  ];

  return <DataTable
    data={rows}
    columns={columns}
    getRowId={(row) => String(row.assignment.id)}
    caption="Testing assignments"
    searchPlaceholder="Search project, module, or status..."
    emptyTitle="No testing assignments"
    bare
  />;
}
