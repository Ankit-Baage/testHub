"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock, ExternalLink, Pencil, X } from "lucide-react";
import { idleActionState } from "../../../lib/action-state";
import { updateProjectAction } from "../../../features/projects/actions";
import { SelectField } from "../../../components/ui/SelectField";
import { TextAreaField } from "../../../components/ui/TextAreaField";
import { StatusAlert } from "../../../components/ui/StatusAlert";
import { projectAssigneesForPhase, type ProjectAssigneeOption } from "./project-phase-assignees";

type ProjectInfo = {
  id: number;
  name: string;
  code: string;
  status: string;
  phase: string;
  assignedMemberIds: string[];
  description: string | null;
  sourceType: string | null;
  sourceLocation: string | null;
};

export function ProjectEditModal({ project, members }: { project: ProjectInfo; members: ProjectAssigneeOption[] }) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState(project.phase);
  const [state, formAction, pending] = useActionState(updateProjectAction, idleActionState);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(pending);
  const handledStateRef = useRef(state);
  useEffect(() => { pendingRef.current = pending; }, [pending]);
  const eligibleMembers = projectAssigneesForPhase(phase, members);
  const currentAssignees = project.assignedMemberIds.map((id) => members.find((member) => member.id === id)?.name).filter((name): name is string => Boolean(name));

  useEffect(() => {
    if (!state.ok || !state.message || handledStateRef.current === state) return;
    handledStateRef.current = state;
    setOpen(false);
  }, [state]);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !pendingRef.current) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      (previouslyFocused ?? trigger)?.focus();
    };
  }, [open]);

  const sourceLabel = project.sourceType === "GIT" ? "GitHub / Git" : project.sourceType === "LOCAL" ? "Local folder" : "Not configured";

  return <>
    <button ref={triggerRef} type="button" aria-haspopup="dialog" onClick={() => { setPhase(project.phase); setOpen(true); }} className="ui-btn-secondary px-3 py-1.5 text-xs">
      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={`project-info-title-${project.id}`} tabIndex={-1} className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none sm:max-h-[calc(100dvh-2.5rem)]">
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 id={`project-info-title-${project.id}`} className="text-lg font-bold text-ink">Project info</h2>
              <p className="mt-1 text-sm text-muted">Details and source configured for this project.</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close project info dialog" className="grid h-9 w-9 place-items-center rounded-xl border border-line text-muted transition hover:bg-soft hover:text-ink disabled:opacity-50">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            <form id={`edit-project-form-${project.id}`} action={formAction} className="space-y-5">
              <input type="hidden" name="projectId" value={project.id} />
              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Project name</p>
                  <p className="mt-1.5 break-words text-base font-semibold text-ink">{project.name}</p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Project code</p>
                  <p className="mt-1.5 break-all font-mono text-sm font-medium text-ink">{project.code}</p>
                </div>
                <div>
                  <SelectField name="phase" label="Project phase" value={phase} onValueChange={setPhase} options={[
                    { value: "PLANNING", label: "Planning" },
                    { value: "DESIGN", label: "Design" },
                    { value: "PROGRAMMING", label: "Programming" },
                    { value: "TESTING", label: "Testing" },
                    { value: "COMPLETE", label: "Complete" },
                  ]} />
              </div>
              <div className="sm:col-span-2">
                <SelectField key={phase} name="assigneeId" label="Assign to (optional)" defaultValue="" options={[
                  { value: "", label: phase === "COMPLETE" ? "No assignment for completed work" : phase === "TESTING" ? "Assign testing from Testing Assignments" : eligibleMembers.length ? "Select a team member" : "No team members match this phase" },
                  ...eligibleMembers.map((member) => ({ value: member.id, label: `${member.name} · ${member.designation || member.role}` })),
                ]} />
                {phase === "TESTING" && <p className="mt-1.5 text-xs text-muted">Create a Testing Assignment to choose the tester, test types, and instructions.</p>}
                <p className="mt-1.5 text-xs text-muted">Current assignees: {currentAssignees.length ? currentAssignees.join(", ") : "None"}. Selecting someone adds them to this project phase.</p>
              </div>
              <div>
                  <SelectField name="status" label="Status" defaultValue={project.status} options={[
                    { value: "ACTIVE", label: "Active" },
                    { value: "ARCHIVED", label: "Archived" },
                  ]} />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Source type</p>
                  <p className="mt-1.5 text-sm font-medium text-ink">{sourceLabel}</p>
                </div>
                <div className="sm:col-span-2">
                  <TextAreaField id={`edit-project-description-${project.id}`} name="description" label="Description" maxLength={2000} rows={3} defaultValue={project.description ?? ""} placeholder="Description is not currently available." />
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Source location</p>
                  <p className="mt-1.5 break-all text-sm text-ink">
                    {project.sourceLocation ? project.sourceType === "GIT" ? (
                      <a href={project.sourceLocation} target="_blank" rel="noreferrer noopener" className="inline-flex items-start gap-2 text-brand underline decoration-brand/30 underline-offset-2">
                        <span>{project.sourceLocation}</span><ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    ) : <span className="font-mono">{project.sourceLocation}</span> : <span className="text-muted">No source location configured.</span>}
                  </p>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface-2/50 p-4 text-sm">
                <p className="font-semibold text-ink">Project source is fixed</p>
                <p className="mt-1 text-muted">The source type and repository or folder location cannot be changed after the project is created.</p>
              </div>
              {state.message && <StatusAlert tone={state.ok ? "success" : "error"}>{state.message}</StatusAlert>}
            </form>
          </div>

          <footer className="shrink-0 border-t border-line px-5 py-4 sm:px-6">
            <div className="flex justify-end gap-3">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Cancel</button>
              <button type="submit" form={`edit-project-form-${project.id}`} disabled={pending} className="ui-btn min-h-10 min-w-36 disabled:cursor-wait disabled:opacity-60">
                {pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Updating…</> : <>Update status <Check className="h-4 w-4" aria-hidden="true" /></>}
              </button>
            </div>
          </footer>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
