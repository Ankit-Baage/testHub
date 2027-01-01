"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock, Plus, X } from "lucide-react";
import { idleActionState } from "../../../lib/action-state";
import { createProjectAction } from "../../../features/projects/actions";
import { SelectField } from "../../../components/ui/SelectField";
import { TextAreaField } from "../../../components/ui/TextAreaField";
import { TextField } from "../../../components/ui/TextField";
import { projectAssignees, type ProjectAssigneeOption } from "./project-phase-assignees";
import { useToast } from "../../../components/ui/ToastProvider";

export function ProjectCreateModal({ members }: { members: ProjectAssigneeOption[] }) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState("PLANNING");
  const [projectName, setProjectName] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [sourceLocation, setSourceLocation] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const [state, formAction, pending] = useActionState(createProjectAction, idleActionState);
  const { pushToast } = useToast();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(pending);
  const handledStateRef = useRef(state);
  const eligibleMembers = projectAssignees(members);
  const canCreate = Boolean(
    projectName.trim() &&
    projectCode.trim() &&
    phase &&
    sourceType &&
    sourceLocation.trim(),
  );
  useEffect(() => { pendingRef.current = pending; }, [pending]);

  useEffect(() => {
    if (!state.message || handledStateRef.current === state) return;
    handledStateRef.current = state;
    pushToast(state.message, state.ok ? "success" : "error");
    if (!state.ok) return;
    startTransition(() => {
      setOpen(false);
      setProjectName("");
      setProjectCode("");
      setPhase("PLANNING");
      setSourceType("");
      setSourceLocation("");
      setFormVersion((version) => version + 1);
    });
  }, [pushToast, state]);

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

  return (
    <>
      <button ref={triggerRef} type="button" aria-expanded={open} aria-haspopup="dialog" aria-controls="create-project-panel" onClick={() => setOpen(true)} className="ui-btn-secondary flex min-h-11 items-center gap-2">
        <Plus className="h-4 w-4" aria-hidden="true" />
        Create project
      </button>

      {open && createPortal(
        <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
          <section id="create-project-panel" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="create-project-title" tabIndex={-1} className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface p-4 shadow-2xl shadow-slate-950/30 outline-none sm:max-h-[calc(100dvh-2.5rem)] sm:p-6">
            <header className="mb-4 flex shrink-0 items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <h2 id="create-project-title" className="text-lg font-bold text-ink">Create a project</h2>
                <p className="mt-1 text-sm text-muted">Add the project details and connect its source when you’re ready.</p>
              </div>
              <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close create project dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-soft hover:text-ink disabled:opacity-50">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <form key={formVersion} action={formAction} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0.5">
                <fieldset disabled={pending} className="space-y-4 pb-3">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField id="project-name" name="name" label="Project name" required maxLength={120} placeholder="Admin Frontend" value={projectName} onChange={(event) => setProjectName(event.target.value)} />
                    <TextField id="project-code" name="code" label="Project code" required maxLength={40} placeholder="ADMIN-FE" hint="Short unique identifier." value={projectCode} onChange={(event) => setProjectCode(event.target.value)} />
                  </div>
                  <TextAreaField id="project-description" name="description" label="Description" maxLength={2000} rows={3} placeholder="What does this project cover?" />
                  <SelectField name="phase" label="Project phase" value={phase} onValueChange={setPhase} options={[
                    { value: "PLANNING", label: "Planning" },
                    { value: "DESIGN", label: "Design" },
                    { value: "PROGRAMMING", label: "Programming" },
                    { value: "TESTING", label: "Testing" },
                    { value: "COMPLETE", label: "Complete" },
                  ]} />
                  <SelectField name="assigneeId" label="Assign to (optional)" defaultValue="" options={[
                    { value: "", label: eligibleMembers.length ? "Select a team member" : "No active team members available" },
                    ...eligibleMembers.map((member) => ({ value: member.id, label: `${member.name} · ${member.designation || member.role}` })),
                  ]} />
                  {phase === "TESTING" && <p className="-mt-2 text-xs text-muted">This records the project assignee. Create a Testing Assignment separately to choose test types and instructions.</p>}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <SelectField name="sourceType" label="Source type" value={sourceType} onValueChange={setSourceType} options={[
                      { value: "GIT", label: "GitHub / Git URL" },
                      { value: "LOCAL", label: "Local folder" },
                    ]} placeholder="Select a source type" />
                    <TextField id="project-sourceLocation" name="sourceLocation" label="Source location" required={Boolean(sourceType)} maxLength={500} placeholder="Repository URL or local folder" value={sourceLocation} onChange={(event) => setSourceLocation(event.target.value)} hint="Enter the repository URL or local folder path." />
                  </div>
                </fieldset>
              </div>

              <div className="shrink-0 bg-surface pt-3">
                <div className="flex justify-end gap-3 border-t border-line pt-4">
                <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-w-24 disabled:opacity-50">Close</button>
                <button type="submit" disabled={pending || !canCreate} className="ui-btn min-w-36 disabled:cursor-not-allowed disabled:opacity-50">
                  {pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Creating…</> : <>Create project <Check className="h-4 w-4" aria-hidden="true" /></>}
                </button>
              </div>
              </div>
            </form>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
