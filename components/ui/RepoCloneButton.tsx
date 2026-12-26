"use client";

import { useState } from "react";
import { CheckCircle2, ExternalLink, FolderGit2, GitBranch, Loader2, RefreshCw } from "lucide-react";

type SyncResponse = {
  action: "cloned" | "pulled";
  localPath: string;
  branch: string;
  hasTasksFolder: boolean;
  repoHref: string;
};

type Props = {
  projectId: number;
  repoUrl: string;
  sourceHref?: string | null;
  moduleCode?: string | null;
  compact?: boolean;
};

export function RepoCloneButton({
  projectId,
  repoUrl,
  sourceHref,
  moduleCode,
  compact = false,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SyncResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const suggestedBranch = moduleCode
    ? `qa/tests/${moduleCode.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-")}`
    : "qa/tests/<module>";

  async function handleSync() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/projects/${projectId}/sync-repo`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error ?? "Could not clone or pull repository.");
        return;
      }
      setResult(data as SyncResponse);
    } catch {
      setError("Network error while syncing repository.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSync}
          disabled={loading}
          className={
            compact
              ? "inline-flex items-center gap-1.5 rounded-lg border border-brand/25 bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand transition hover:bg-brand hover:text-white disabled:opacity-60"
              : "ui-btn-secondary inline-flex items-center gap-2 text-xs"
          }
          title="Clone this repository locally, or pull latest changes if already cloned"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : result ? (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            {loading
              ? "Cloning / pulling..."
              : result
                ? "Pull latest"
                : compact
                  ? "Clone / Pull repo"
                  : repoUrl}
          </span>
        </button>

        {sourceHref && (
          <a
            href={sourceHref}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand underline decoration-brand/30 underline-offset-2"
          >
            GitHub
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}

      {result && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs text-emerald-950">
          <p className="flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            {result.action === "cloned" ? "Repository cloned" : "Repository pulled (up to date)"}
          </p>
          <p className="mt-1 break-all font-mono text-[11px] text-emerald-900">
            {result.localPath}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-emerald-800">
            <span className="inline-flex items-center gap-1">
              <GitBranch className="h-3 w-3" aria-hidden="true" />
              Current branch: <code className="font-mono font-semibold">{result.branch}</code>
            </span>
            <span>
              {result.hasTasksFolder
                ? "tasks/ folder detected"
                : "Create a tasks/ folder for your test files"}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-emerald-800">
            Write your tests in <code className="font-mono font-semibold">tasks/</code> and push on branch{" "}
            <code className="font-mono font-semibold">{suggestedBranch}</code>.
          </p>
        </div>
      )}
    </div>
  );
}
