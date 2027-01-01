"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock, UserRound, X } from "lucide-react";
import { ActionStateToast } from "../../../components/ui/ToastProvider";
import { SelectField } from "../../../components/ui/SelectField";
import { idleActionState } from "../../../lib/action-state";
import { reassignWorkItemAction } from "./actions";

export type AssignmentMember = { id: string; name: string; designation: string; role: string };
export type AssignmentKind = "PROJECT" | "MODULE" | "TESTING" | "DEPARTMENT";

export function AssignmentAssigneeSelect({ kind, assignmentId, phase, assignedTo, members }: {
  kind: AssignmentKind;
  assignmentId: number;
  phase: string;
  assignedTo: string;
  members: AssignmentMember[];
}) {
  if (kind === "DEPARTMENT") {
    return <DepartmentMemberAssignModal assignmentId={assignmentId} phase={phase} assignedTo={assignedTo} members={members} />;
  }

  const [assigneeId, setAssigneeId] = useState(assignedTo);
  const [state, formAction, pending] = useActionState(reassignWorkItemAction, idleActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const savedValue = useRef(assignedTo);
  const submittedValue = useRef(assignedTo);
  const priorState = useRef(state);

  useEffect(() => {
    if (state === priorState.current) return;
    priorState.current = state;
    if (!state.message) return;
    if (state.ok) savedValue.current = assigneeId;
    else {
      submittedValue.current = savedValue.current;
      setAssigneeId(savedValue.current);
    }
  }, [assigneeId, state]);

  useEffect(() => {
    if (assigneeId === submittedValue.current) return;
    submittedValue.current = assigneeId;
    formRef.current?.requestSubmit();
  }, [assigneeId]);

  const options = [
    ...(assignedTo ? [] : [{ value: "", label: "Assign a member" }]),
    ...members.map((member) => {
    const firstName = member.name.trim().split(/\s+/)[0] || member.name;
    const designation = member.designation?.trim() || member.role.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    return {
      value: member.id,
      label: `${firstName} — ${member.role === "tech_lead" ? "Tech Lead" : designation}`,
    };
    }),
  ];

  return <div className="mx-auto w-40 max-w-full" onClick={(event) => event.stopPropagation()}>
    <ActionStateToast state={state} />
    <form ref={formRef} action={formAction}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="assigneeId" value={assigneeId} />
      <SelectField
        name="assigneeSelect"
        label="Assigned to"
        hideLabel
        portalMenu
        portalMenuWidth={240}
        wrapOptionLabels
        value={assigneeId}
        onValueChange={setAssigneeId}
        options={options}
        disabled={pending || options.length === 0}
        className="min-h-9 px-2 py-2 text-xs"
        containerClassName="relative"
      />
    </form>
  </div>;
}

function DepartmentMemberAssignModal({ assignmentId, phase, assignedTo, members }: {
  assignmentId: number;
  phase: string;
  assignedTo: string;
  members: AssignmentMember[];
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(assignedTo);
  const [state, formAction, pending] = useActionState(reassignWorkItemAction, idleActionState);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(pending);
  const previousState = useRef(state);
  useEffect(() => { pendingRef.current = pending; }, [pending]);
  useEffect(() => {
    if (state === previousState.current || !state.message) return;
    previousState.current = state;
    if (state.ok) setOpen(false);
  }, [state]);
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

  const options = [
    { value: "", label: members.length ? "Select a team member" : "No active team members" },
    ...members.map((member) => {
      const firstName = member.name.trim().split(/\s+/)[0] || member.name;
      const designation = member.designation?.trim() || member.role.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
      return { value: member.id, label: `${firstName} — ${member.role === "tech_lead" ? "Tech Lead" : designation}` };
    }),
  ];

  return <div onClick={(event) => event.stopPropagation()}>
    <ActionStateToast state={state} />
    <button ref={triggerRef} type="button" onClick={() => { setSelected(assignedTo); setOpen(true); }} className="ui-btn-secondary min-h-9 px-3 text-xs"><UserRound className="h-3.5 w-3.5" aria-hidden="true" />{assignedTo ? members.find((member) => member.id === assignedTo)?.name ?? "Change assignee" : "Assign"}</button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={`assign-department-title-${assignmentId}`} tabIndex={-1} className="w-full max-w-lg overflow-visible rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6"><div><h2 id={`assign-department-title-${assignmentId}`} className="text-lg font-bold text-ink">Assign department work</h2><p className="mt-1 text-sm text-muted">{phase.toLowerCase()} department · Choose a teammate for this module.</p></div><button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close assignment dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-soft disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button></header>
          <form action={formAction} className="px-5 py-5 sm:px-6">
            <input type="hidden" name="kind" value="DEPARTMENT" /><input type="hidden" name="assignmentId" value={assignmentId} /><input type="hidden" name="assigneeId" value={selected} />
            <SelectField name="assigneeSelect" label="Team member" required value={selected} onValueChange={setSelected} options={options} disabled={pending || members.length === 0} portalMenu />
            <footer className="mt-5 flex justify-end gap-3 border-t border-line pt-4"><button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Close</button><button type="submit" disabled={pending || !selected || selected === assignedTo} className="ui-btn min-h-10 min-w-32 disabled:cursor-not-allowed disabled:opacity-60">{pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Assigning…</> : <>Assign <Check className="h-4 w-4" aria-hidden="true" /></>}</button></footer>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </div>;
}
