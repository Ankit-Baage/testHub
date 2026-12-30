"use client";

import { useActionState } from "react";
import { GitBranch, LoaderCircle } from "lucide-react";
import { idleActionState } from "../../lib/action-state";
import { StatusAlert } from "../../components/ui/StatusAlert";
import { setupProjectGithubCiAction } from "../projects/actions";

export function PrepareQaBranchButton({ projectId, sourceHref }: { projectId: number; sourceHref: string }) {
  const [state, formAction, pending] = useActionState(setupProjectGithubCiAction, idleActionState);
  const branchHref = `${sourceHref.replace(/\.git$/i, "").replace(/\/$/, "")}/tree/qa/tests`;

  return <div className="min-w-0">
    <form action={formAction}>
      <input type="hidden" name="projectId" value={projectId} />
      <button type="submit" disabled={pending} className="ui-btn-secondary min-h-9 px-3 text-xs disabled:opacity-60">
        {pending ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />}
        {pending ? "Setting up GitHub CI…" : "Set up TestHub CI"}
      </button>
    </form>
    {state.message && <StatusAlert tone={state.ok ? "success" : "error"} className="mt-2 text-xs">{state.message}</StatusAlert>}
    {state.ok && <div className="mt-2 rounded-xl border border-line bg-surface-2 p-3 text-xs text-muted">
      <p>TestHub installed the minimum-gate workflow, connected its callback, and prepared <code className="font-mono text-ink">qa/tests</code>.</p>
      <p className="mt-2">When a testing assignment is created, TestHub prepares its branch, such as <code className="font-mono text-ink">qa/tests/assignment-42</code>. Add tests under <code className="font-mono text-ink">tests/&lt;module&gt;/</code> and push that assignment branch.</p>
      <a href={branchHref} target="_blank" rel="noreferrer noopener" className="ui-link mt-2 inline-block">View qa/tests on GitHub</a>
    </div>}
  </div>;
}
