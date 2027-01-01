"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ClipboardCheck, Clock3, X } from "lucide-react";
import { idleActionState } from "../../lib/action-state";
import { createTestingAssignmentAction } from "./actions";
import { SelectField } from "../../components/ui/SelectField";
import { TextAreaField } from "../../components/ui/TextAreaField";
import { ActionStateToast } from "../../components/ui/ToastProvider";
import { assignmentExecutionModeLabels, assignmentExecutionModes, testingTypeLabels, testingTypes, type AssignmentExecutionMode, type TestingType } from "../../lib/data/types";

type Member = { id: string; name: string; designation: string; isSelf?: boolean };
type Project = { id: number; name: string; code: string };
type Module = { id: number; projectId: number; name: string; code: string };

export function TestingAssignmentCreateModal({
  projects,
  modules,
  testers,
  initialProjectId,
  initialModuleId,
  triggerLabel = "Assign testing",
}: {
  projects: Project[];
  modules: Module[];
  testers: Member[];
  initialProjectId?: number | string;
  initialModuleId?: number | string;
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState(initialProjectId === undefined ? "" : String(initialProjectId));
  const [scope, setScope] = useState(initialModuleId === undefined ? "PROJECT" : "MODULE");
  const [executionMode, setExecutionMode] = useState<AssignmentExecutionMode>("LOCAL");
  const [state, formAction, pending] = useActionState(createTestingAssignmentAction, idleActionState);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(pending);
  const handledStateRef = useRef(state);
  useEffect(() => { pendingRef.current = pending; }, [pending]);

  useEffect(() => {
    if (!state.ok || !state.message || handledStateRef.current === state) return;
    handledStateRef.current = state;
    setOpen(false);
  }, [state]);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !pendingRef.current) setOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown);
      (previousFocus ?? trigger)?.focus();
    };
  }, [open]);

  const projectModules = modules.filter((module) => String(module.projectId) === projectId);
  const project = projects.find((item) => String(item.id) === projectId);
  const hasModuleOptions = projectModules.length > 0;
  return <>
    <ActionStateToast state={state} />
    <button ref={triggerRef} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="ui-btn-secondary min-h-9 px-3 text-xs"><ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" /> {triggerLabel}</button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="testing-assignment-title" tabIndex={-1} className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><ClipboardCheck className="h-5 w-5" aria-hidden="true" /></span><div><h2 id="testing-assignment-title" className="text-lg font-bold text-ink">Assign testing</h2><p className="mt-1 text-sm text-muted">Choose the project or module, testing types, and who will do the work.</p></div></div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close testing assignment dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-soft disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>
          <form action={formAction} className="px-5 py-5 sm:px-6">
            <fieldset disabled={pending} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField name="projectId" label="Project" required value={projectId} onValueChange={(value) => { if (value !== projectId) setScope("PROJECT"); setProjectId(value); }} options={[{ value: "", label: "Choose a project" }, ...projects.map((item) => ({ value: String(item.id), label: `${item.name} (${item.code})` }))]} />
                <SelectField name="scope" label="Testing scope" value={scope} onValueChange={setScope} options={[{ value: "PROJECT", label: "Whole project" }, { value: "MODULE", label: "Specific module", disabled: !hasModuleOptions }]} />
                {scope === "MODULE" && <SelectField key={`module-${projectId}`} name="moduleId" label="Module" required defaultValue={initialModuleId === undefined ? "" : String(initialModuleId)} options={[{ value: "", label: "Choose a module" }, ...projectModules.map((item) => ({ value: String(item.id), label: `${item.name} (${item.code})` }))]} />}
                <SelectField name="testerId" label="Assigned to" required defaultValue="" options={[{ value: "", label: testers.length ? "Choose a team member or yourself" : "No active team members" }, ...testers.map((member) => ({ value: member.id, label: `${member.name}${member.isSelf ? " · You (Tech Lead)" : ` · ${member.designation || "Team member"}`}` }))]} />
                <SelectField name="executionMode" label="How should this work be completed?" required value={executionMode} onValueChange={(value) => setExecutionMode(value as AssignmentExecutionMode)} options={assignmentExecutionModes.map((value) => ({ value, label: assignmentExecutionModeLabels[value] }))} />
                <label className="block text-sm"><span className="ui-label">Due date (optional)</span><input type="date" name="dueDate" className="ui-input w-full" /></label>
              </div>
              <p className="-mt-2 text-xs leading-5 text-muted">Local run records a DevQ result from the member’s computer. GitHub Actions prepares an assignment branch and records its CI result.</p>
              <fieldset className="rounded-2xl border border-line bg-surface-2/50 p-4">
                <legend className="px-1 text-sm font-semibold text-ink">Testing types</legend>
                <p className="mb-3 text-xs text-muted">Choose every type requested for this assignment.</p>
                <div className="grid gap-2 sm:grid-cols-2">{testingTypes.map((type: TestingType) => <label key={type} className="flex min-h-10 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink transition hover:border-brand/30 hover:bg-brand-soft/30"><input type="checkbox" name="testTypes" value={type} className="h-4 w-4 accent-indigo-600" />{testingTypeLabels[type]}</label>)}</div>
              </fieldset>
              <TextAreaField id="testing-instructions" name="instructions" label="Instructions" required maxLength={4000} rows={3} placeholder={`What should be checked in ${scope === "MODULE" ? projectModules[0]?.name ?? "this module" : project?.name ?? "this project"}?`} />
            </fieldset>
            <footer className="mt-5 flex justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Close</button>
              <button type="submit" disabled={pending || projects.length === 0 || testers.length === 0} className="ui-btn min-h-10 min-w-36 disabled:cursor-wait disabled:opacity-60">{pending ? <><Clock3 className="h-4 w-4 animate-spin" aria-hidden="true" /> Assigning…</> : <>Create assignment <ArrowRight className="h-4 w-4" aria-hidden="true" /></>}</button>
            </footer>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
