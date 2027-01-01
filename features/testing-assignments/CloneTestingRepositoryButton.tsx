"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clipboard, GitBranch, X } from "lucide-react";

export function CloneTestingRepositoryButton({ repoUrl, branchName, githubCiConfigured = true }: { repoUrl: string; branchName: string; githubCiConfigured?: boolean }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"clone" | "clone-default" | "pull" | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const branch = branchName.trim() || "qa/tests";
  const cloneCommands = `git clone --branch ${branch} ${repoUrl}`;
  const repositoryName = (() => {
    try { return new URL(repoUrl).pathname.split("/").filter(Boolean).at(-1)?.replace(/\.git$/i, "") || "repository"; }
    catch { return "repository"; }
  })();
  const localFolderName = `testhub-local-${repositoryName.replace(/[^A-Za-z0-9_-]/g, "-")}`;
  const defaultBranchCloneCommands = `git clone ${repoUrl} ${localFolderName}\ncd ${localFolderName}`;
  const localPullCommands = "git pull --ff-only";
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

  async function copyCommands(kind: "clone" | "clone-default" | "pull", commands: string) {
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
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">Local-only testing · recommended without write access</h3><p className="mt-0.5 text-xs text-muted">Clone the default branch. No assignment branch or GitHub write access is needed.</p></div><button type="button" onClick={() => copyCommands("clone-default", defaultBranchCloneCommands)} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "clone-default" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "clone-default" ? "Copied" : "Copy clone command"}</button></div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"><code>{defaultBranchCloneCommands}</code></pre>
              <p className="mt-3 text-xs leading-relaxed text-muted">Install the repository&apos;s dependencies, add or update the assigned tests, then return to this TestHub assignment and click <strong className="text-ink">Run locally</strong>. TestHub will provide a one-time command to run the assigned test and save its result. You do not need to push your test code.</p>
            </section>
            {githubCiConfigured ? <section className="rounded-2xl border border-line bg-surface-2/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">GitHub Actions · requires CI setup and push access</h3><p className="mt-0.5 text-xs text-muted">Use the assignment branch only if you can push to the repository.</p></div><button type="button" onClick={() => copyCommands("clone", cloneCommands)} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "clone" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "clone" ? "Copied" : "Copy branch command"}</button></div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"><code>{cloneCommands}</code></pre>
              <p className="mt-2 text-xs leading-relaxed text-muted">After adding tests, commit and push with <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">{pushCommand}</code>. GitHub Actions will send its result to this assignment.</p>
            </section> : <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">GitHub Actions is not set up for this project. Use the local-only steps above; there is no need to create or switch to an assignment branch.</p>}
            <section className="rounded-2xl border border-line bg-surface-2/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">Already cloned · local-only flow</h3><p className="mt-0.5 text-xs text-muted">Run this from the repository&apos;s default branch to pull its latest code.</p></div><button type="button" onClick={() => copyCommands("pull", localPullCommands)} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "pull" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "pull" ? "Copied" : "Copy pull command"}</button></div>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"><code>{localPullCommands}</code></pre>
            </section>
            <div className="rounded-xl border border-brand/15 bg-brand-soft/30 p-3 text-xs leading-relaxed text-muted">
              <p>For a module assignment, the local runner checks <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">tests/&lt;module-code-lowercase&gt;/</code> (or <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">src/tests/&lt;module-code-lowercase&gt;/</code>). The <strong className="text-ink">Run locally</strong> button on the assignment supplies the exact test path.</p>
              {githubCiConfigured && <p className="mt-2">Assignment branch for the GitHub Actions flow: <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-ink">{branch}</code>.</p>}
            </div>
          </div>
          <footer className="flex justify-end border-t border-line px-5 py-4 sm:px-6"><button type="button" onClick={() => setOpen(false)} className="ui-btn min-h-10 min-w-24">Done</button></footer>
        </section>
      </div>, document.body,
    )}
  </>;
}
