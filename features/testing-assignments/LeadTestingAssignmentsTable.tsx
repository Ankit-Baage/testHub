"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { createUiColumnHelper, DataTable, type UiColumnDef } from "../../components/ui/DataTable";
import { SelectField } from "../../components/ui/SelectField";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { formatStatus } from "../../lib/data/types";
import type { TestingAssignmentRow } from "../../lib/data/testing-assignments";
import { DevqShareCommandButton } from "../devq/DevqShareCommandButton";
import { assignmentDetailHref } from "../../lib/data/assignment-route";

const column = createUiColumnHelper<TestingAssignmentRow>();

const columns: UiColumnDef<TestingAssignmentRow>[] = [
  column.accessor((assignment) => `${assignment.projectName} ${assignment.projectCode}`, {
    id: "project",
    header: "Project",
    cell: ({ row }) => <div className="min-w-40">
      <span className="block text-sm font-semibold text-ink">{row.original.projectName}</span>
      <span className="mt-1 block font-mono text-xs text-muted">{row.original.projectCode}</span>
    </div>,
  }),
  column.accessor((assignment) => assignment.scope === "MODULE"
    ? `${assignment.moduleName ?? ""} ${assignment.moduleCode ?? ""}`
    : "Whole project Project-level", {
    id: "scope",
    header: "Module / scope",
    cell: ({ row }) => <div className="min-w-36">
      <span className="block text-sm font-medium text-ink">{row.original.scope === "MODULE" ? row.original.moduleName : "Whole project"}</span>
      <span className="mt-1 block font-mono text-xs text-muted">{row.original.scope === "MODULE" ? row.original.moduleCode : "Project-level"}</span>
    </div>,
  }),
  column.accessor((assignment) => `${assignment.testerName} ${assignment.testerEmail}`, {
    id: "assignee",
    header: "Assigned to",
    cell: ({ row }) => <div className="min-w-36">
      <span className="block text-sm font-medium text-ink">{row.original.testerName}</span>
      <span className="mt-1 block text-xs text-muted">{row.original.testerEmail}</span>
    </div>,
  }),
  column.accessor((assignment) => assignment.dueDate ?? "", {
    id: "dueDate",
    header: "Due date",
    cell: ({ row }) => <span className="whitespace-nowrap text-sm text-ink">{row.original.dueDate ?? "Not set"}</span>,
  }),
  column.accessor("status", {
    header: "Status",
    cell: ({ row }) => <StatusBadge value={row.original.status} label={formatStatus(row.original.status)} />,
  }),
  column.display({
    id: "actions",
    header: "Actions",
    cell: ({ row }) => <div className="flex flex-wrap items-center gap-2">{!row.original.githubCiConfigured && <DevqShareCommandButton projectCode={row.original.projectCode} moduleCode={row.original.scope === "MODULE" ? row.original.moduleCode : null} compact />}<Link href={assignmentDetailHref(row.original.publicId)} className="ui-link inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap text-xs font-semibold no-underline">
      View assignment <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Link></div>,
  }),
];

export function LeadTestingAssignmentsTable({ assignments }: { assignments: TestingAssignmentRow[] }) {
  const [projectDraft, setProjectDraft] = useState("");
  const [moduleDraft, setModuleDraft] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");

  const projects = [...new Map(assignments.map((assignment) => [assignment.projectId, {
    id: assignment.projectId,
    name: assignment.projectName,
    code: assignment.projectCode,
  }])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const moduleAssignments = assignments.filter((assignment) => assignment.scope === "MODULE" && assignment.moduleId !== null);
  const modules = [...new Map(moduleAssignments
    .filter((assignment) => !projectDraft || String(assignment.projectId) === projectDraft)
    .map((assignment) => [assignment.moduleId!, {
      id: assignment.moduleId!,
      projectId: assignment.projectId,
      name: assignment.moduleName ?? "Module",
      code: assignment.moduleCode ?? "",
    }])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const filteredAssignments = assignments.filter((assignment) =>
    (!projectFilter || String(assignment.projectId) === projectFilter)
    && (!moduleFilter || String(assignment.moduleId) === moduleFilter));

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProjectFilter(projectDraft);
    setModuleFilter(moduleDraft);
  }

  const toolbar = <form onSubmit={applyFilters} className="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-end">
    <div className="min-w-0 flex-1 sm:min-w-44">
      <SelectField
        name="assignmentProjectFilter"
        label="Project"
        value={projectDraft}
        onValueChange={(value) => { setProjectDraft(value); setModuleDraft(""); }}
        placeholder="All projects"
        options={[{ value: "", label: "All projects" }, ...projects.map((project) => ({ value: String(project.id), label: `${project.name} (${project.code})` }))]}
      />
    </div>
    <div className="min-w-0 flex-1 sm:min-w-44">
      <SelectField
        name="assignmentModuleFilter"
        label="Module"
        value={moduleDraft}
        onValueChange={setModuleDraft}
        placeholder={projectDraft ? "All modules in project" : "All modules"}
        options={[{ value: "", label: projectDraft ? "All modules in project" : "All modules" }, ...modules.map((module) => ({ value: String(module.id), label: `${module.name} (${module.code})` }))]}
      />
    </div>
    <button type="submit" className="ui-btn-secondary min-h-10 justify-center px-4">Apply</button>
  </form>;

  return <DataTable
    data={filteredAssignments}
    columns={columns}
    getRowId={(assignment) => String(assignment.id)}
    getRowHref={(assignment) => assignmentDetailHref(assignment.publicId)}
    getRowLabel={(assignment) => `Open testing assignment ${assignment.publicId}: ${assignment.projectName}, ${assignment.scope === "MODULE" ? assignment.moduleName : "whole project"}`}
    searchPlaceholder="Search project, module, tester, or status..."
    emptyTitle="No assignments match these filters"
    emptyDescription="Try another project or module filter, or clear the filters to see all testing assignments."
    caption="Team testing assignments"
    toolbar={toolbar}
    bare
  />;
}
