"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ClipboardPlus, Clock, X } from "lucide-react";
import { SelectField } from "../../../components/ui/SelectField";
import { DatePicker } from "../../../components/ui/DatePicker";
import { ActionStateToast } from "../../../components/ui/ToastProvider";
import { idleActionState } from "../../../lib/action-state";
import { assignmentExecutionModeLabels, assignmentExecutionModes, type AssignmentExecutionMode } from "../../../lib/data/types";
import { createWorkAssignmentAction, updateAssignmentAction } from "./actions";
import type { AssignmentKind } from "./AssignmentAssigneeSelect";

type ProjectOption = { id: number; name: string; code: string };
type ModuleOption = { id: number; name: string; code: string };
type MemberOption = { id: string; name: string; designation: string; role: string };
export type ExistingAssignment = { id: number; kind: AssignmentKind; projectId: number; moduleId: number | null; phase: string; assigneeId: string; executionMode?: AssignmentExecutionMode; dueDate?: string | null };

const departmentOptions = [
  { value: "DESIGN", label: "Design" },
  { value: "FRONTEND", label: "Front end" },
  { value: "BACKEND", label: "Back end" },
  { value: "TESTING", label: "Testing" },
];
const roleByDepartment: Record<string, string> = {
  DESIGN: "designer",
  FRONTEND: "frontend_engineer",
  BACKEND: "backend_engineer",
  TESTING: "tester",
};
const designationByDepartment: Record<string, string> = {
  DESIGN: "designer",
  FRONTEND: "front-end engineer",
  BACKEND: "back-end engineer",
  TESTING: "tester",
};

export function AddAssignmentModal({
  projects,
  modulesByProject,
  members,
  phase,
  onPhaseChange,
  assignment,
  buttonLabel = "Add Assignment",
}: {
  projects: ProjectOption[];
  modulesByProject: Record<string, ModuleOption[]>;
  members: MemberOption[];
  phase: string;
  onPhaseChange: (phase: string) => void;
  assignment?: ExistingAssignment;
  buttonLabel?: string;
}) {
  const isEditing = Boolean(assignment);
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [department, setDepartment] = useState(assignment?.phase ?? phase);
  const [assigneeId, setAssigneeId] = useState("");
  const [executionMode, setExecutionMode] = useState<AssignmentExecutionMode>(assignment?.executionMode ?? "LOCAL");
  const [dueDate, setDueDate] = useState(assignment?.dueDate ?? "");
  const action = assignment ? updateAssignmentAction : createWorkAssignmentAction;
  const [state, formAction, pending] = useActionState(action, idleActionState);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(pending);
  const handledStateRef = useRef(state);

  useEffect(() => { pendingRef.current = pending; }, [pending]);
  useEffect(() => {
    if (!state.message || handledStateRef.current === state) return;
    handledStateRef.current = state;
    if (state.ok) setOpen(false);
  }, [state]);
  useEffect(() => {
    if (isEditing) return;
    setDepartment(phase);
    setAssigneeId("");
  }, [isEditing, phase]);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !pendingRef.current) setOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      (previousFocus ?? triggerRef.current)?.focus();
    };
  }, [open]);

  const projectOptions = [
    { value: "", label: projects.length ? "Select a project" : "No projects available" },
    ...projects.map((project) => ({ value: String(project.id), label: `${project.name} - ${project.code}` })),
  ];
  const moduleOptional = isEditing && assignment?.kind !== "MODULE";
  const moduleOptions = [
    { value: "", label: !projectId ? "Choose a project first" : moduleOptional ? "Whole project" : "Select a module" },
    ...(modulesByProject[projectId] ?? []).map((module) => ({ value: String(module.id), label: `${module.name} - ${module.code}` })),
  ];
  const allowedDepartments = assignment?.kind === "TESTING" ? departmentOptions.filter((option) => option.value === "TESTING") : departmentOptions;
  const departmentMembers = members.filter((member) => member.role === roleByDepartment[department]);
  const memberOptions = [
    { value: "", label: departmentMembers.length ? `Select a ${designationByDepartment[department] ?? "team member"}` : `No ${designationByDepartment[department] ?? "team members"} on your team` },
    ...departmentMembers.map((member) => ({ value: member.id, label: `${member.name} - ${member.designation || member.role.replaceAll("_", " ")}` })),
  ];
  const canSubmit = Boolean(projectId && assigneeId && (moduleId || moduleOptional) && !pending);

  function openForm() {
    setProjectId(assignment ? String(assignment.projectId) : "");
    setModuleId(assignment?.moduleId ? String(assignment.moduleId) : "");
    setDepartment(assignment?.phase ?? phase);
    setAssigneeId(assignment?.assigneeId ?? "");
    setExecutionMode(assignment?.executionMode ?? "LOCAL");
    setDueDate(assignment?.dueDate ?? "");
    setOpen(true);
  }

  return <>
    <ActionStateToast state={state} />
    <button ref={triggerRef} type="button" onClick={openForm} className={isEditing ? "ui-btn-secondary min-h-9 px-3 text-xs" : "ui-btn min-h-10 px-4 text-sm"}>
      {isEditing ? "Edit" : <><ClipboardPlus className="h-4 w-4" aria-hidden="true" /> {buttonLabel}</>}
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="assignment-form-title" tabIndex={-1} className="my-auto w-full max-w-2xl overflow-visible rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div><h2 id="assignment-form-title" className="text-lg font-bold text-ink">{isEditing ? `Edit assignment #${assignment?.id}` : "Add assignment"}</h2><p className="mt-1 text-sm text-muted">Choose the department and assign the work to a matching teammate.</p></div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close assignment dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-soft disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>
          <form action={formAction} className="px-5 py-5 sm:px-6">
            {assignment && <><input type="hidden" name="assignmentId" value={assignment.id} /><input type="hidden" name="kind" value={assignment.kind} /></>}
            <fieldset disabled={pending} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField name="projectId" label="Project" required value={projectId} onValueChange={(value) => { setProjectId(value); setModuleId(""); }} options={projectOptions} />
                <SelectField name="moduleId" label="Module" required={!moduleOptional} value={moduleId} onValueChange={setModuleId} options={moduleOptions} disabled={!projectId || assignment?.kind === "PROJECT" || (modulesByProject[projectId]?.length ?? 0) === 0} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField name="phase" label="Department" required value={department} onValueChange={(value) => { setDepartment(value); setAssigneeId(""); onPhaseChange(value); }} options={allowedDepartments} />
                <SelectField name="assigneeId" label="Assign to" required value={assigneeId} onValueChange={setAssigneeId} options={memberOptions} disabled={departmentMembers.length === 0} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
                <SelectField
                  name="executionMode"
                  label="How should this work be completed?"
                  required
                  value={executionMode}
                  onValueChange={(value) => setExecutionMode(value as AssignmentExecutionMode)}
                  options={assignmentExecutionModes.map((value) => ({ value, label: assignmentExecutionModeLabels[value] }))}
                />
                <label className="block text-sm">
                  <span className="ui-label">Due date <span className="font-normal text-muted">(optional)</span></span>
                  <DatePicker name="dueDate" value={dueDate} onChange={setDueDate} disabled={pending} />
                </label>
              </div>
              <p className="-mt-2 text-xs leading-5 text-muted">
                Local run shares a result from the member’s computer. GitHub Actions prepares an assignment branch and records its CI result.
              </p>
            </fieldset>
            <footer className="mt-5 flex justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Close</button>
              <button type="submit" disabled={!canSubmit} className="ui-btn min-h-10 min-w-36 disabled:cursor-not-allowed disabled:opacity-60">{pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving...</> : <>{isEditing ? "Save changes" : "Assign work"} <ArrowRight className="h-4 w-4" aria-hidden="true" /></>}</button>
            </footer>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
