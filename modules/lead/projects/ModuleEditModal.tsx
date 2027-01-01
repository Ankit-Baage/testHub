"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock, Pencil, X } from "lucide-react";
import { idleActionState } from "../../../lib/action-state";
import { updateModuleAction } from "../../../features/projects/actions";
import { TextAreaField } from "../../../components/ui/TextAreaField";
import { TextField } from "../../../components/ui/TextField";
import { SelectField } from "../../../components/ui/SelectField";
import { ActionStateToast } from "../../../components/ui/ToastProvider";

type ModuleMember = { id: string; name: string; designation: string; role: string };
type ModuleInfo = { id: number; projectId: number; name: string; code: string; description: string; phase: string };
const roleLabels: Record<string, string> = {
  tech_lead: "Tech Lead",
  frontend_engineer: "Frontend Engineer",
  backend_engineer: "Backend Engineer",
  tester: "Tester",
  designer: "Designer",
};

export function ModuleEditModal({ module, members, assignedMemberId }: { module: ModuleInfo; members: ModuleMember[]; assignedMemberId?: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(updateModuleAction, idleActionState);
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
    <ActionStateToast state={state} />
    <button ref={triggerRef} type="button" onClick={() => setOpen(true)} className="ui-btn-secondary min-h-9 px-3 text-xs"><Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit</button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={`edit-module-title-${module.id}`} tabIndex={-1} className="my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div><h2 id={`edit-module-title-${module.id}`} className="text-lg font-bold text-ink">Edit module</h2><p className="mt-1 text-sm text-muted">Update its details or move it to another phase.</p></div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close edit module dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-soft disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>
          <form action={formAction} className="px-5 py-5 sm:px-6">
            <input type="hidden" name="projectId" value={module.projectId} /><input type="hidden" name="moduleId" value={module.id} />
            <fieldset disabled={pending} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField id={`edit-module-name-${module.id}`} name="name" label="Module name" required maxLength={120} defaultValue={module.name} />
                <TextField id={`edit-module-code-${module.id}`} name="code" label="Module code" required maxLength={40} defaultValue={module.code} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField name="phase" label="Module phase" defaultValue={module.phase} options={[
                  { value: "PLANNING", label: "Planning" },
                  { value: "DESIGN", label: "Design" },
                  { value: "PROGRAMMING", label: "Programming" },
                  { value: "TESTING", label: "Testing" },
                  { value: "COMPLETE", label: "Complete" },
                ]} />
                <SelectField name="assigneeId" label="Assigned to" defaultValue={assignedMemberId ?? ""} options={[
                  { value: "", label: "Not assigned" },
                  ...members.map((member) => ({
                    value: member.id,
                    label: `${member.name} · ${member.role === "tech_lead" ? "Tech Lead (you)" : roleLabels[member.role] ?? member.designation ?? "Member"}`,
                  })),
                ]} />
              </div>
              <TextAreaField id={`edit-module-description-${module.id}`} name="description" label="Description (optional)" maxLength={2000} rows={3} defaultValue={module.description} />
            </fieldset>
            <footer className="mt-5 flex justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Close</button>
              <button type="submit" disabled={pending} className="ui-btn min-h-10 min-w-32 disabled:cursor-wait disabled:opacity-60">{pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving…</> : <>Save module <Check className="h-4 w-4" aria-hidden="true" /></>}</button>
            </footer>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
