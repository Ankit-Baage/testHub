"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, LoaderCircle, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { idleActionState } from "../../../lib/action-state";
import { deleteProjectAction } from "../../../features/projects/actions";
import { StatusAlert } from "../../../components/ui/StatusAlert";

export function ProjectDeleteButton({ projectId, projectName }: { projectId: number; projectName: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(deleteProjectAction, idleActionState);
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(pending);
  const handledStateRef = useRef(state);
  useEffect(() => { pendingRef.current = pending; }, [pending]);

  useEffect(() => {
    if (!state.ok || !state.message || handledStateRef.current === state) return;
    handledStateRef.current = state;
    setOpen(false);
    router.refresh();
  }, [state, router]);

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
    <button ref={triggerRef} type="button" onClick={() => setOpen(true)} className="ui-btn-danger px-3 py-1.5 text-xs">
      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-sm lg:left-[268px]">
        <section ref={modalRef} role="alertdialog" aria-modal="true" aria-labelledby={`delete-project-title-${projectId}`} aria-describedby={`delete-project-description-${projectId}`} tabIndex={-1} className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-2xl shadow-slate-950/30 outline-none">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger"><AlertTriangle className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <h2 id={`delete-project-title-${projectId}`} className="text-base font-bold text-ink">Delete this project?</h2>
              <p id={`delete-project-description-${projectId}`} className="mt-1 text-sm leading-relaxed text-muted">Are you sure you want to delete <span className="font-semibold text-ink">{projectName}</span>? You won’t be able to see it in your projects list afterward. Its work history will be kept.</p>
            </div>
          </div>
          <form action={formAction} className="mt-5">
            <input type="hidden" name="projectId" value={projectId} />
            {state.message && !state.ok && <StatusAlert tone="error" className="mb-3">{state.message}</StatusAlert>}
            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-w-24 disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={pending} className="ui-btn-danger min-w-32 disabled:cursor-wait disabled:opacity-60">
                {pending ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Deleting…</> : <><Trash2 className="h-4 w-4" aria-hidden="true" /> Delete project</>}
              </button>
            </div>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
