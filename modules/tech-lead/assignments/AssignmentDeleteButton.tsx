"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Clock, Trash2, X } from "lucide-react";
import { ActionStateToast } from "../../../components/ui/ToastProvider";
import { idleActionState } from "../../../lib/action-state";
import { removeAssignmentAction } from "./actions";
import type { AssignmentKind } from "./AssignmentAssigneeSelect";

export function AssignmentDeleteButton({ assignmentId, kind }: { assignmentId: number; kind: AssignmentKind }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(removeAssignmentAction, idleActionState);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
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

  return <div onClick={(event) => event.stopPropagation()}>
    <ActionStateToast state={state} />
    <button ref={triggerRef} type="button" aria-label={`Delete assignment ${assignmentId}`} onClick={() => setOpen(true)} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30">
      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm lg:left-[268px]">
        <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={`delete-assignment-title-${assignmentId}`} tabIndex={-1} className="w-full max-w-md overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div><h2 id={`delete-assignment-title-${assignmentId}`} className="text-lg font-bold text-ink">Delete assignment #{assignmentId}?</h2><p className="mt-1 text-sm leading-6 text-muted">This assignment will be removed from the active work list.</p></div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close delete assignment dialog" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-soft hover:text-ink disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>
          <form action={formAction} className="flex justify-end gap-3 px-5 py-4">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="assignmentId" value={assignmentId} />
            <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={pending} className="inline-flex min-h-10 min-w-32 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60">{pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Deleting...</> : <><Trash2 className="h-4 w-4" aria-hidden="true" /> Delete</>}</button>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </div>;
}
