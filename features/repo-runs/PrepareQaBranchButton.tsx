"use client";

import { useActionState } from "react";
import { GitBranch, LoaderCircle } from "lucide-react";
import { idleActionState } from "../../lib/action-state";
import { StatusAlert } from "../../components/ui/StatusAlert";
import { prepareQaTestsBranchAction } from "./actions";

export function PrepareQaBranchButton({ projectId, sourceHref }: { projectId: number; sourceHref: string }) {
  const [state, formAction, pending] = useActionState(prepareQaTestsBranchAction, idleActionState);
  const branchHref = `${sourceHref.replace(/\.git$/i, "").replace(/\/$/, "")}/tree/qa/tests`;

  return <div className="min-w-0">
    <form action={formAction}>
      <input type="hidden" name="projectId" value={projectId} />
      <button type="submit" disabled={pending} className="ui-btn-secondary min-h-9 px-3 text-xs disabled:opacity-60">
        {pending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />}
        {pending ? "Preparing QA branch…" : "Prepare QA branch"}
      </button>
    </form>
    {state.message && <StatusAlert tone={state.ok ? "success" : "error"} className="mt-2 text-xs">{state.message}</StatusAlert>}
    {state.ok && <div className="mt-2 rounded-xl border border-line bg-surface-2 p-3 text-xs text-muted">
      <p>In your local project folder, run:</p>
      <code className="mt-2 block overflow-x-auto rounded-lg bg-slate-950 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-100">git fetch origin<br />git switch --track -c qa/tests origin/qa/tests</code>
      <p className="mt-2">If you already have the branch locally, run <code className="font-mono text-ink">git switch qa/tests</code>. Add module tests under <code className="font-mono text-ink">tests/&lt;module&gt;/</code>.</p>
      <a href={branchHref} target="_blank" rel="noreferrer noopener" className="ui-link mt-2 inline-block">View qa/tests on GitHub</a>
    </div>}
  </div>;
}
