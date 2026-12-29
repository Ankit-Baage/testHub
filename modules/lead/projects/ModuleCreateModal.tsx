"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock, Layers3, Plus, X } from "lucide-react";
import { idleActionState } from "../../../lib/action-state";
import { createModuleAction } from "../../../features/projects/actions";
import { TextAreaField } from "../../../components/ui/TextAreaField";
import { TextField } from "../../../components/ui/TextField";
import { SelectField } from "../../../components/ui/SelectField";
import { StatusAlert } from "../../../components/ui/StatusAlert";

export function ModuleCreateModal({ projectId }: { projectId: number }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(createModuleAction, idleActionState);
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
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pendingRef.current) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      (previousFocus ?? trigger)?.focus();
    };
  }, [open]);

  return <>
    <button ref={triggerRef} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="ui-btn-secondary min-h-10">
      <Plus className="h-4 w-4" aria-hidden="true" /> Add module
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={`create-module-title-${projectId}`} tabIndex={-1} className="my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><Layers3 className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <h2 id={`create-module-title-${projectId}`} className="text-lg font-bold text-ink">Add module</h2>
                <p className="mt-1 text-sm text-muted">Add a module to this project. You can assign it to team members afterward.</p>
              </div>
            </div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close add module dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-soft hover:text-ink disabled:opacity-50">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>
          <form action={formAction} className="px-5 py-5 sm:px-6">
            <input type="hidden" name="projectId" value={projectId} />
            <fieldset disabled={pending} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField id={`module-name-${projectId}`} name="name" label="Module name" required maxLength={120} placeholder="Authentication" />
                <TextField id={`module-code-${projectId}`} name="code" label="Module code" required maxLength={40} placeholder="AUTH" hint="Short unique identifier." />
              </div>
              <SelectField name="phase" label="Module phase" defaultValue="PLANNING" options={[
                { value: "PLANNING", label: "Planning" },
                { value: "DESIGN", label: "Design" },
                { value: "PROGRAMMING", label: "Programming" },
                { value: "TESTING", label: "Testing" },
                { value: "COMPLETE", label: "Complete" },
              ]} />
              <TextAreaField id={`module-description-${projectId}`} name="description" label="Description (optional)" maxLength={2000} rows={3} placeholder="What does this module cover?" />
            </fieldset>
            {state.message && <StatusAlert tone={state.ok ? "success" : "error"} className="mt-4">{state.message}</StatusAlert>}
            <footer className="mt-5 flex justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Close</button>
              <button type="submit" disabled={pending} className="ui-btn min-h-10 min-w-32 disabled:cursor-wait disabled:opacity-60">
                {pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Adding…</> : <>Add module <Check className="h-4 w-4" aria-hidden="true" /></>}
              </button>
            </footer>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
