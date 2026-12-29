"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Clock3, FileText, X } from "lucide-react";
import { idleActionState } from "../../lib/action-state";
import { submitTestingReportAction } from "./actions";
import { TextAreaField } from "../../components/ui/TextAreaField";
import { TextField } from "../../components/ui/TextField";
import { StatusAlert } from "../../components/ui/StatusAlert";

export function TestingReportModal({ assignmentId, branchName }: { assignmentId: number; branchName: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(submitTestingReportAction, idleActionState);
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
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !pendingRef.current) setOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", onKeyDown); (previous ?? trigger)?.focus(); };
  }, [open]);

  return <>
    <button ref={triggerRef} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="ui-btn min-h-9 px-3 text-xs"><FileText className="h-4 w-4" aria-hidden="true" /> Submit report</button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={`submit-testing-report-${assignmentId}`} tabIndex={-1} className="my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6"><div><h2 id={`submit-testing-report-${assignmentId}`} className="text-lg font-bold text-ink">Submit testing report</h2><p className="mt-1 text-sm text-muted">The lead will review this report and the linked CI runs.</p></div><button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close report dialog" className="grid h-9 w-9 place-items-center rounded-xl border border-line text-muted hover:bg-soft disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button></header>
          <form action={formAction} className="space-y-4 px-5 py-5 sm:px-6">
            <input type="hidden" name="assignmentId" value={assignmentId} />
            <fieldset disabled={pending} className="space-y-4">
              <TextAreaField id={`testing-summary-${assignmentId}`} name="summary" label="Test summary" required maxLength={4000} rows={3} placeholder="What did you test and what was the overall result?" />
              <TextAreaField id={`testing-findings-${assignmentId}`} name="findings" label="Findings and notes (optional)" maxLength={12000} rows={4} placeholder="List issues found, blocked areas, or useful details." />
              <TextField id={`testing-report-url-${assignmentId}`} name="reportUrl" label="Report or pull request link (optional)" type="url" placeholder="https://github.com/…" />
              <div className="grid gap-4 sm:grid-cols-2"><TextField id={`testing-branch-${assignmentId}`} name="branch" label="Branch" defaultValue={branchName} maxLength={255} /><TextField id={`testing-sha-${assignmentId}`} name="commitSha" label="Commit SHA (optional)" maxLength={64} placeholder="Commit hash" /></div>
            </fieldset>
            {state.message && <StatusAlert tone={state.ok ? "success" : "error"}>{state.message}</StatusAlert>}
            <footer className="flex justify-end gap-3 border-t border-line pt-4"><button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24">Close</button><button type="submit" disabled={pending} className="ui-btn min-h-10 min-w-36">{pending ? <><Clock3 className="h-4 w-4 animate-spin" aria-hidden="true" /> Submitting…</> : <>Send for review <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></>}</button></footer>
          </form>
        </section>
      </div>, document.body,
    )}
  </>;
}
