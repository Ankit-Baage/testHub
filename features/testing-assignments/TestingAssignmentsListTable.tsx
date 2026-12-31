"use client";

import Link from "next/link";
import { GitBranch } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../components/ui/DataTable";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { formatStatus } from "../../lib/data/types";
import type { TestingAssignmentRow } from "../../lib/data/testing-assignments";
import { CloneTestingRepositoryButton } from "./CloneTestingRepositoryButton";
import { TestingAssignmentActions } from "./TestingAssignmentActions";

type Row = { assignment: TestingAssignmentRow; isWorker: boolean };
const helper = createUiColumnHelper<Row>();

export function TestingAssignmentsListTable({
  assignments,
  canReview,
  isTester,
  currentUserId,
}: {
  assignments: TestingAssignmentRow[];
  canReview: boolean;
  isTester: boolean;
  currentUserId: string;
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
          <p className="mt-2 max-w-sm whitespace-pre-wrap text-xs leading-5 text-muted">{assignment.instructions}</p>
        </div>;
      },
    }),
    helper.accessor((row) => `${row.assignment.testerName} ${row.assignment.testerEmail}`, {
      id: "tester",
      header: "Tester",
      cell: ({ row }) => <div className="min-w-36"><p className="font-medium text-ink">{row.original.assignment.testerName}</p><p className="mt-0.5 text-xs text-muted">{row.original.assignment.testerEmail}</p><p className="mt-2 text-xs text-muted">Assigned by {row.original.assignment.assignedByName}</p></div>,
    }),
    helper.accessor((row) => row.assignment.status, {
      id: "status",
      header: "Status",
      cell: ({ row }) => <div className="min-w-32"><StatusBadge value={row.original.assignment.status} label={formatStatus(row.original.assignment.status)} /><p className="mt-2 text-xs text-muted">Due {row.original.assignment.dueDate ?? "Not set"}</p></div>,
    }),
    helper.accessor((row) => row.assignment.latestSubmission?.summary ?? row.assignment.latestRun?.status ?? "No report yet", {
      id: "reportCi",
      header: "Report and CI",
      cell: ({ row }) => {
        const assignment = row.original.assignment;
        return <div className="min-w-40 space-y-2 text-xs">
          {assignment.latestSubmission ? <div><p className="font-semibold text-emerald-700">Tester report submitted</p><p className="mt-1 max-w-60 whitespace-pre-wrap text-muted">{assignment.latestSubmission.summary}</p>{assignment.latestSubmission.reportUrl && <a href={assignment.latestSubmission.reportUrl} target="_blank" rel="noreferrer noopener" className="ui-link mt-1 inline-block">Open report / PR</a>}</div> : <p className="text-muted">No report yet</p>}
          {assignment.latestRun && <div className="border-t border-line pt-2"><Link href={`/runs/${assignment.latestRun.id}`} className="ui-link">CI run #{assignment.latestRun.id}</Link><div className="mt-1"><StatusBadge value={assignment.latestRun.status} /></div></div>}
          {assignment.sourceType === "GIT" && assignment.sourceLocation && <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2"><a href={assignment.sourceLocation} target="_blank" rel="noreferrer noopener" className="ui-link inline-flex items-center gap-1"><GitBranch className="h-3 w-3" aria-hidden="true" />Repository</a><CloneTestingRepositoryButton repoUrl={assignment.sourceLocation} branchName={assignment.branchName} /></div>}
        </div>;
      },
    }),
    helper.display({
      id: "actions",
      header: "Action",
      cell: ({ row }) => <TestingAssignmentActions assignment={row.original.assignment} canReview={canReview} isWorker={row.original.isWorker} />,
    }),
  ];

  return <DataTable
    data={rows}
    columns={columns}
    getRowId={(row) => String(row.assignment.id)}
    caption="Testing assignments"
    searchPlaceholder="Search project, module, tester, or status..."
    emptyTitle="No testing assignments"
    bare
  />;
}
