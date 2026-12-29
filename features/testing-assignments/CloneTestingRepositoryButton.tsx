"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clipboard, GitBranch, X } from "lucide-react";

function repositoryFolderName(repoUrl: string): string {
  try {
    const pathname = new URL(repoUrl).pathname.replace(/\/+$/, "");
    const name = pathname.split("/").pop()?.replace(/\.git$/i, "");
    return name || "project-repository";
  } catch {
    return "project-repository";
  }
}

export function CloneTestingRepositoryButton({ repoUrl, branchName }: { repoUrl: string; branchName: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"clone" | "pull" | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const folderName = useMemo(() => repositoryFolderName(repoUrl), [repoUrl]);
  const branch = branchName.trim() || "qa/tests";
  const cloneCommands = `git clone --branch qa/tests ${repoUrl}\ncd ${folderName}\ngit switch -c ${branch}`;
  const pullCommands = `git fetch origin\ngit switch qa/tests\ngit pull origin qa/tests\ngit switch -c ${branch}`;
  const pushCommand = `git push -u origin ${branch}`;

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [open]);

  async function copyCommands(kind: "clone" | "pull", commands: string) {
    try {
      await navigator.clipboard.writeText(commands);
      setCopied(kind);
      window.setTimeout(() => setCopied((current) => current === kind ? null : current), 1800);
    } catch {
      setCopied(null);
    }
  }

  return <>
    <button type="button" onClick={() => setOpen(true)} className="ui-btn-secondary min-h-8 px-2.5 text-[11px]">
      <GitBranch className="h-3.5 w-3.5" aria-hidden="true" /> Clone locally
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }} className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="clone-testing-repository-title" tabIndex={-1} className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><GitBranch className="h-5 w-5" aria-hidden="true" /></span><div><h2 id="clone-testing-repository-title" className="text-lg font-bold text-ink">Clone repository locally</h2><p className="mt-1 text-sm text-muted">Run these commands in Git Bash or your terminal. The repository will be cloned onto your computer.</p></div></div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close clone instructions" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted transition hover:bg-soft"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>
          <div className="space-y-4 px-5 py-5 sm:px-6">
            <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted">Repository</p><a href={repoUrl} target="_blank" rel="noreferrer noopener" className="mt-1 block break-all text-sm font-medium text-brand underline underline-offset-2">{repoUrl}</a></div>
            <section className="rounded-2xl border border-line bg-surface-2/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">First time on this computer</h3><p className="mt-0.5 text-xs text-muted">Clone the repo and check out the assignment branch.</p></div><button type="button" onClick={() => copyCommands("clone", cloneCommands)} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "clone" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "clone" ? "Copied" : "Copy commands"}</button></div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"><code>{cloneCommands}</code></pre>
            </section>
            <section className="rounded-2xl border border-line bg-surface-2/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">Already cloned on this computer</h3><p className="mt-0.5 text-xs text-muted">Fetch the latest branch and switch to it.</p></div><button type="button" onClick={() => copyCommands("pull", pullCommands)} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "pull" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "pull" ? "Copied" : "Copy commands"}</button></div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"><code>{pullCommands}</code></pre>
            </section>
            <div className="rounded-xl border border-brand/15 bg-brand-soft/30 p-3 text-xs leading-relaxed text-muted"><p>This assignment branch is created from <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">qa/tests</code>. Add module tests under <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">tests/&lt;module&gt;/</code>, commit them, then push:</p><pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-3 text-slate-100"><code>{pushCommand}</code></pre><p className="mt-2">Branch: <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">{branch}</code>. GitHub Actions will run and send its result to the testing assignment.</p></div>
          </div>
          <footer className="flex justify-end border-t border-line px-5 py-4 sm:px-6"><button type="button" onClick={() => setOpen(false)} className="ui-btn min-h-10 min-w-24">Done</button></footer>
        </section>
      </div>, document.body,
    )}
  </>;
}
