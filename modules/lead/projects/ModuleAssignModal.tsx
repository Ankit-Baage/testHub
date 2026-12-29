"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Clock, UserRound, X } from "lucide-react";
import { idleActionState } from "../../../lib/action-state";
import { assignModuleAction } from "../../../features/assignments/actions";
import { SelectField } from "../../../components/ui/SelectField";
import { StatusAlert } from "../../../components/ui/StatusAlert";

type Phase = "DESIGN" | "FRONTEND" | "BACKEND";
type TeamMember = { id: string; name: string; designation: string; role: string };
type ModuleTarget = { id: number; name: string; code: string };

const phaseRoles: Record<Phase, string> = {
  DESIGN: "designer",
  FRONTEND: "frontend_engineer",
  BACKEND: "backend_engineer",
};

const phaseLabels: Record<Phase, string> = {
  DESIGN: "Design",
  FRONTEND: "Frontend",
  BACKEND: "Backend",
};

export function ModuleAssignModal({ projectId, module, members }: { projectId: number; module: ModuleTarget; members: TeamMember[] }) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("DESIGN");
  const [state, formAction, pending] = useActionState(assignModuleAction, idleActionState);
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

  const availableMembers = members.filter((member) => member.role === phaseRoles[phase] || member.role === "tech_lead");

  return <>
    <button ref={triggerRef} type="button" onClick={() => setOpen(true)} className="ui-btn-secondary min-h-9 px-3 text-xs"><UserRound className="h-3.5 w-3.5" aria-hidden="true" /> Assign to</button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={`assign-module-title-${module.id}`} tabIndex={-1} className="my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div><h2 id={`assign-module-title-${module.id}`} className="text-lg font-bold text-ink">Assign module</h2><p className="mt-1 text-sm text-muted">Choose the work phase. The team list will match that role.</p></div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close assign module dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-soft disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>
          <form action={formAction} className="px-5 py-5 sm:px-6">
            <input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="moduleId" value={module.id} />
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-surface-2/50 px-4 py-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Module</p><p className="mt-1 text-sm font-semibold text-ink">{module.name} <span className="font-mono text-xs text-muted">({module.code})</span></p></div>
              <SelectField name="phase" label="Work phase" value={phase} onValueChange={(value) => setPhase(value as Phase)} options={(Object.keys(phaseLabels) as Phase[]).map((key) => ({ value: key, label: phaseLabels[key] }))} />
              <SelectField key={phase} name="assigneeId" label={`${phaseLabels[phase]} team member`} required defaultValue="" options={[
                { value: "", label: availableMembers.length ? "Select a team member" : `No ${phaseLabels[phase].toLowerCase()} team members available` },
                ...availableMembers.map((member) => ({ value: member.id, label: `${member.name}${member.role === "tech_lead" ? " · Tech Lead (you)" : ` · ${member.designation || phaseLabels[phase]}`}` })),
              ]} />
              <input type="hidden" name="status" value="NOT_STARTED" />
              {state.message && <StatusAlert tone={state.ok ? "success" : "error"}>{state.message}</StatusAlert>}
            </div>
            <footer className="mt-5 flex justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Close</button>
              <button type="submit" disabled={pending || availableMembers.length === 0} className="ui-btn min-h-10 min-w-32 disabled:cursor-not-allowed disabled:opacity-60">{pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Assigning…</> : <>Assign module <ArrowRight className="h-4 w-4" aria-hidden="true" /></>}</button>
            </footer>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
