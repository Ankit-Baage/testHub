"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Clipboard, LaptopMinimal, LoaderCircle, X } from "lucide-react";

type TokenResponse = { token?: string; expiresAt?: string; testPath?: string; error?: string };

export function LocalTestingRunButton({ assignmentId }: { assignmentId: number }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [token, setToken] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [testPath, setTestPath] = useState("");
  const [error, setError] = useState("");
  const [copyNotice, setCopyNotice] = useState("");
  const [copied, setCopied] = useState("");
  const [origin, setOrigin] = useState("");
  const dialogRef = useRef<HTMLElement>(null);
  const requestId = useRef(0);
  const pendingRef = useRef(pending);

  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  async function openRunInstructions() {
    const request = ++requestId.current;
    setOrigin(window.location.origin);
    setOpen(true);
    setPending(true);
    setError("");
    setToken("");
    setTestPath("");
    try {
      const response = await fetch("/api/local-runs/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId }),
      });
      const body = await response.json() as TokenResponse;
      if (request !== requestId.current) return;
      if (!response.ok || !body.token || !body.expiresAt) throw new Error(body.error ?? "Could not prepare a local run.");
      setToken(body.token);
      setExpiresAt(body.expiresAt);
      setTestPath(body.testPath ?? "");
    } catch (caught) {
      if (request === requestId.current) setError(caught instanceof Error ? caught.message : "Could not prepare a local run.");
    } finally {
      if (request === requestId.current) setPending(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !pendingRef.current) setOpen(false); };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [open]);

  const testPathOption = testPath ? ` --test-path "${testPath}"` : "";
  const gitBashCommand = `curl -fsSLo /tmp/devcrew-local-runner.mjs "${origin}/devcrew-local-runner.mjs" && node /tmp/devcrew-local-runner.mjs --url "${origin}"${testPathOption}`;
  const powershellCommand = `$runner = Join-Path $env:TEMP 'devcrew-local-runner.mjs'; Invoke-WebRequest -Uri "${origin}/devcrew-local-runner.mjs" -OutFile $runner; if ($?) { node $runner --url "${origin}"${testPathOption} }`;

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setCopyNotice("");
      window.setTimeout(() => setCopied((current) => current === label ? "" : current), 1600);
    } catch {
      setCopyNotice("Clipboard access was blocked. Select and copy the text instead.");
    }
  }

  return <>
    <button type="button" onClick={openRunInstructions} className="ui-btn-secondary min-h-9 px-3 text-xs">
      <LaptopMinimal className="h-4 w-4" aria-hidden="true" /> Run locally
    </button>
    {open && createPortal(
      <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) setOpen(false); }} className="fixed inset-0 z-[220] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5 lg:left-[268px]">
        <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={`local-run-title-${assignmentId}`} tabIndex={-1} className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl shadow-slate-950/30 outline-none">
          <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
            <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><LaptopMinimal className="h-5 w-5" aria-hidden="true" /></span><div><h2 id={`local-run-title-${assignmentId}`} className="text-lg font-bold text-ink">Run this assignment locally</h2><p className="mt-1 text-sm text-muted">Use Git Bash or PowerShell from the project repository root.</p></div></div>
            <button type="button" disabled={pending} onClick={() => setOpen(false)} aria-label="Close local run instructions" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-soft disabled:opacity-50"><X className="h-4 w-4" aria-hidden="true" /></button>
          </header>
          <div className="space-y-4 px-5 py-5 sm:px-6">
            {pending ? <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 p-4 text-sm text-muted"><LoaderCircle className="h-4 w-4 animate-spin text-brand" aria-hidden="true" /> Preparing a one-time run token…</div> : error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : <>
              <p className="text-sm leading-6 text-muted">This will run the repository&apos;s <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">npm test</code> script on this computer. Install the repo&apos;s dependencies first.{testPath ? <> This module targets <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">{testPath}</code> (or <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-ink">src/{testPath}</code>).</> : null} If there is no npm test script, the runner will explain how to pass a custom command.</p>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">The one-time token expires at {expiresAt ? new Date(expiresAt).toLocaleTimeString() : "—"} and can submit one result for this assignment. The runner sends status, counts, duration, branch, and commit only. It does not upload source files or console output.</div>
              <section className="rounded-2xl border border-line bg-surface-2/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">One-time TestHub token</h3><p className="mt-0.5 text-xs text-muted">The terminal asks for this before it starts the tests.</p></div><button type="button" onClick={() => copy(token, "token")} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "token" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "token" ? "Copied" : "Copy token"}</button></div>
                <code className="mt-3 block select-all break-all rounded-xl bg-slate-950 p-3 font-mono text-xs text-slate-100">{token}</code>
              </section>
              {copyNotice && <p role="status" className="text-xs text-muted">{copyNotice}</p>}
              <section className="rounded-2xl border border-line bg-surface-2/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold text-ink">Git Bash</h3><p className="mt-0.5 text-xs text-muted">Download the runner, then start it in the current folder.</p></div><button type="button" onClick={() => copy(gitBashCommand, "bash")} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "bash" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "bash" ? "Copied" : "Copy command"}</button></div>
                <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"><code>{gitBashCommand}</code></pre>
              </section>
              <details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-semibold text-ink">Using PowerShell?</summary><div className="mt-3"><button type="button" onClick={() => copy(powershellCommand, "powershell")} className="ui-btn-secondary min-h-8 px-2.5 text-xs">{copied === "powershell" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Clipboard className="h-3.5 w-3.5" aria-hidden="true" />}{copied === "powershell" ? "Copied" : "Copy command"}</button><pre className="mt-2 overflow-x-auto rounded-xl bg-slate-950 p-3 text-xs leading-relaxed text-slate-100"><code>{powershellCommand}</code></pre></div></details>
            </>}
          </div>
          <footer className="flex justify-end border-t border-line px-5 py-4 sm:px-6"><button type="button" disabled={pending} onClick={() => setOpen(false)} className="ui-btn min-h-10 min-w-24 disabled:opacity-50">Done</button></footer>
        </section>
      </div>, document.body,
    )}
  </>;
}
