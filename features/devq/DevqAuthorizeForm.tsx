"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ShieldCheck } from "lucide-react";

export function DevqAuthorizeForm({ initialCode = "" }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [pending, setPending] = useState(false);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");

  async function approve() {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/devq/auth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userCode: code }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not authorize DevQ.");
      setApproved(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not authorize DevQ.");
    } finally {
      setPending(false);
    }
  }

  return <section className="mx-auto w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-xl sm:p-8">
    <span className={`grid h-12 w-12 place-items-center rounded-2xl ${approved ? "bg-emerald-50 text-emerald-700" : "bg-brand-soft text-brand"}`}>
      {approved ? <CheckCircle2 className="h-6 w-6" aria-hidden="true" /> : <ShieldCheck className="h-6 w-6" aria-hidden="true" />}
    </span>
    <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">{approved ? "DevQ is connected" : "Authorize DevQ"}</h1>
    <p className="mt-2 text-sm leading-6 text-muted">{approved ? "Return to the terminal. DevQ can now share this local test result as your account." : "Approve the DevQ command running on your computer. It can submit test results to projects you can access."}</p>
    {approved ? <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Authorization approved. You can close this page.</p> : <>
      <label htmlFor="devq-code" className="mt-6 block text-sm font-semibold text-ink">Code from your terminal</label>
      <input id="devq-code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} maxLength={9} autoComplete="one-time-code" placeholder="ABCD-EFGH" className="mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-4 font-mono text-lg tracking-[0.18em] text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/15" />
      {error && <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><p role="alert">{error}</p>{error.includes("Sign in") && <Link href="/login" target="_blank" rel="noreferrer" className="ui-link mt-2 inline-block">Sign in in another tab, then approve here</Link>}</div>}
      <button type="button" onClick={approve} disabled={pending || code.replace(/[^A-Z0-9]/gi, "").length !== 8} className="ui-btn mt-5 min-h-11 w-full disabled:cursor-not-allowed disabled:opacity-50">{pending ? "Authorizing…" : "Authorize DevQ"}</button>
      <p className="mt-4 text-xs leading-5 text-muted">Only approve a code you requested from DevQ yourself. The code expires shortly.</p>
    </>}
  </section>;
}
