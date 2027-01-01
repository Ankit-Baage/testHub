"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clock, Pencil, Plus, X } from "lucide-react";
import { SelectField } from "../../../components/ui/SelectField";
import { TextAreaField } from "../../../components/ui/TextAreaField";
import { TextField } from "../../../components/ui/TextField";
import { useToast } from "../../../components/ui/ToastProvider";
import { idleActionState } from "../../../lib/action-state";
import { createProjectAction, updateProjectAction } from "./actions";

export type ProjectFormRecord = {
  id: number;
  name: string;
  code: string;
  status: string;
  description: string | null;
  sourceType: string | null;
  sourceLocation: string | null;
};

export function ProjectFormModal({ project }: { project?: ProjectFormRecord }) {
  const isEditing = Boolean(project);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sourceType, setSourceType] = useState("");
  const [sourceLocation, setSourceLocation] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const action = project ? updateProjectAction : createProjectAction;
  const [state, formAction, pending] = useActionState(action, idleActionState);
  const { pushToast } = useToast();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLElement>(null);
  const pendingRef = useRef(pending);
  const handledStateRef = useRef(state);

  useEffect(() => { pendingRef.current = pending; }, [pending]);
  useEffect(() => {
    if (!state.message || handledStateRef.current === state) return;
    handledStateRef.current = state;
    pushToast(state.message, state.ok ? "success" : "error");
    if (!state.ok) return;
    startTransition(() => {
      setOpen(false);
      if (!isEditing) {
        setName("");
        setCode("");
        setSourceType("");
        setSourceLocation("");
        setFormVersion((value) => value + 1);
      }
    });
  }, [isEditing, pushToast, state]);

  useEffect(() => {
    if (!open) return;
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
      (previousFocus ?? triggerRef.current)?.focus();
    };
  }, [open]);

  const canCreate = isEditing || Boolean(name.trim() && code.trim() && sourceType && sourceLocation.trim());
  const sourceLabel = project?.sourceType === "GIT" ? "GitHub / Git" : project?.sourceType === "LOCAL" ? "Local folder" : "Not configured";

  return <>
    <button
      ref={triggerRef}
      type="button"
      aria-haspopup="dialog"
      onClick={() => {
        if (project) {
          setName(project.name);
          setCode(project.code);
          setSourceType(project.sourceType ?? "");
          setSourceLocation(project.sourceLocation ?? "");
        } else {
          setName("");
          setCode("");
          setSourceType("");
          setSourceLocation("");
        }
        setOpen(true);
      }}
      className={isEditing ? "ui-btn-secondary min-h-9 px-3 text-xs" : "ui-btn min-h-10 px-4 text-sm"}
    >
      {isEditing ? <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
      {isEditing ? "Edit" : "Create project"}
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingRef.current) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={`project-form-title-${project?.id ?? "new"}`} tabIndex={-1} className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none sm:max-h-[calc(100dvh-2.5rem)]">
          <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div>
              <h2 id={`project-form-title-${project?.id ?? "new"}`} className="text-lg font-bold text-ink">{isEditing ? "Edit project" : "Create a project"}</h2>
              <p className="mt-1 text-sm text-muted">{isEditing ? "Update project details. Project identity and source stay fixed." : "Add the project details and connect its source."}</p>
            </div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close project form" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-soft hover:text-ink disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>

          <form key={formVersion} action={formAction} className="flex min-h-0 flex-1 flex-col">
            {project && <input type="hidden" name="projectId" value={project.id} />}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
              <fieldset disabled={pending} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField id={`project-name-${project?.id ?? "new"}`} name="name" label="Project name" required maxLength={120} placeholder="Admin Frontend" value={name} onChange={(event) => setName(event.target.value)} disabled={isEditing} />
                  <TextField id={`project-code-${project?.id ?? "new"}`} name="code" label="Project code" required maxLength={40} hint="Short unique identifier." placeholder="ADMIN-FE" value={code} onChange={(event) => setCode(event.target.value)} disabled={isEditing} />
                </div>
                <TextAreaField id={`project-description-${project?.id ?? "new"}`} name="description" label="Description" maxLength={2000} rows={3} defaultValue={project?.description ?? ""} placeholder="What does this project cover?" />
                {project && <SelectField name="status" label="Status" defaultValue={project.status} options={[
                    { value: "ACTIVE", label: "Active" },
                    { value: "ARCHIVED", label: "Archived" },
                  ]} />}
                {!project && <SelectField name="sourceType" label="Source type" value={sourceType} onValueChange={setSourceType} options={[
                    { value: "GIT", label: "GitHub / Git URL" },
                    { value: "LOCAL", label: "Local folder" },
                  ]} placeholder="Select a source type" />}
                {project ? <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-line bg-surface-2/50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Source type</p>
                    <p className="mt-1.5 text-sm font-medium text-ink">{sourceLabel}</p>
                  </div>
                  <div className="min-w-0 rounded-2xl border border-line bg-surface-2/50 px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Source location</p>
                    <p className="mt-1.5 break-all text-sm text-ink">{project.sourceLocation || <span className="text-muted">No source location configured.</span>}</p>
                  </div>
                </div> : <TextField id="project-sourceLocation" name="sourceLocation" label="Source location" required={Boolean(sourceType)} maxLength={500} placeholder="Repository URL or local folder" value={sourceLocation} onChange={(event) => setSourceLocation(event.target.value)} hint="Enter the repository URL or local folder path." />}
              </fieldset>
            </div>
            <footer className="shrink-0 border-t border-line bg-surface px-5 py-4 sm:px-6">
              <div className="flex justify-end gap-3">
                <button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn-secondary min-h-10 min-w-24 disabled:opacity-50">Close</button>
                <button type="submit" disabled={pending || !canCreate} className="ui-btn min-h-10 min-w-36 disabled:cursor-wait disabled:opacity-60">
                  {pending ? <><Clock className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving…</> : <>{isEditing ? "Save changes" : "Create project"} <Check className="h-4 w-4" aria-hidden="true" /></>}
                </button>
              </div>
            </footer>
          </form>
        </section>
      </div>,
      document.body,
    )}
  </>;
}
