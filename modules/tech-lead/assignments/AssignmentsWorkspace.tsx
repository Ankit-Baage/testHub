"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import { PageHeader } from "../../../components/ui/PageHeader";
import { AddAssignmentModal } from "./AddAssignmentModal";
import { AssignmentsTable, type AssignmentCategory, type AssignmentListItem } from "./AssignmentsTable";
import type { AssignmentMember } from "./AssignmentAssigneeSelect";

type ProjectOption = { id: number; name: string; code: string };
type ModuleOption = { id: number; name: string; code: string };

export function AssignmentsWorkspace({
  rows,
  projects,
  modulesByProject,
  members,
}: {
  rows: AssignmentListItem[];
  projects: ProjectOption[];
  modulesByProject: Record<string, ModuleOption[]>;
  members: AssignmentMember[];
}) {
  const [phase, setPhase] = useState<AssignmentCategory>("DESIGN");
  return <main className="space-y-6">
    <PageHeader
      title="Assignments"
      description="Manage module work across design, frontend, backend, and testing."
      icon={ClipboardList}
      actions={<AddAssignmentModal projects={projects} modulesByProject={modulesByProject} members={members} phase={phase} onPhaseChange={(value) => setPhase(value as AssignmentCategory)} />}
    />
    <AssignmentsTable rows={rows} members={members} selectedPhase={phase} onSelectPhase={setPhase} projects={projects} modulesByProject={modulesByProject} />
  </main>;
}
