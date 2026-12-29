"use client";

import { useActionState, useState, useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Link2,
  Loader2,
  Play,
  Search,
} from "lucide-react";
import { startRepoRunAction } from "./actions";
import { idleActionState } from "../../lib/action-state";
import { SelectField } from "../../components/ui/SelectField";
import { TextField } from "../../components/ui/TextField";

type Branch = {
  name: string;
  isDefault: boolean;
  protected: boolean;
  selectable: boolean;
};

type BranchResponse =
  | { ok: true; provider: string; repoUrl: string; defaultBranch: string; branches: Branch[]; role: string }
  | { ok: false; message: string };

type LocalProject = { path: string; displayPath: string; name: string; root: string };
type LocalResponse =
  | {
      ok: true;
      roots: string[];
      projects: LocalProject[];
      resolved: LocalProject | null;
      enabled: boolean;
    }
  | { ok: false; message: string };

type RunMode = "GIT" | "LOCAL";

export function RepoRunForm({ localRootsEnabled = false }: { localRootsEnabled?: boolean }) {
  const [mode, setMode] = useState<RunMode>("GIT");
  const [repoUrl, setRepoUrl] = useState("");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [defaultBranch, setDefaultBranch] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [role, setRole] = useState<string>("");
  const [branchError, setBranchError] = useState<string | null>(null);
  const [branchInfo, setBranchInfo] = useState<string | null>(null);

  const [localPathInput, setLocalPathInput] = useState("");
  const [resolvedLocal, setResolvedLocal] = useState<LocalProject | null>(null);
  const [localProjects, setLocalProjects] = useState<LocalProject[]>([]);
  const [localRoots, setLocalRoots] = useState<string[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localInfo, setLocalInfo] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState(startRepoRunAction, idleActionState);

  async function loadBranches() {
    setBranchError(null);
    setBranchInfo(null);
    setBranches([]);
    setSelectedBranch("");
    setDefaultBranch("");
    const url = repoUrl.trim();
    if (!url) {
      setBranchError("Paste a repository URL first.");
      return;
    }
    startTransition(async () => {
      try {
        const res = await fetch("/api/repo-runs/branches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ repoUrl: url }),
        });
        const data = (await res.json()) as BranchResponse;
        if (!res.ok || !data.ok) {
          setBranchError(data.ok ? "Could not load branches." : data.message);
          return;
        }
        setBranches(data.branches);
        setDefaultBranch(data.defaultBranch);
        setRole(data.role);
        const firstSelectable = data.branches.find((b) => b.name === data.defaultBranch && b.selectable)
          ?? data.branches.find((b) => b.selectable);
        setSelectedBranch(firstSelectable?.name ?? data.defaultBranch ?? "");
        setBranchInfo(
          `${data.branches.length} branch(es) found. Default branch: ${data.defaultBranch || "unknown"}.` +
            (data.role !== "admin" && data.role !== "tech_lead" ? " Protected branches (main/master) are lead/admin-only." : ""),
        );
      } catch (error) {
        setBranchError(error instanceof Error ? error.message : "Could not load branches.");
      }
    });
  }

  async function checkLocalFolder(input?: string) {
    const value = input ?? localPathInput;
    setLocalError(null);
    setLocalInfo(null);
    setResolvedLocal(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/repo-runs/local-projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: value.trim() }),
        });
        const data = (await res.json()) as LocalResponse;
        if (!res.ok || !data.ok) {
          setLocalError(data.ok ? "Could not verify this folder." : data.message);
          if (data.ok) {
            setLocalProjects(data.projects);
            setLocalRoots(data.roots);
          }
          return;
        }
        setLocalProjects(data.projects);
        setLocalRoots(data.roots);
        if (data.resolved) {
          setLocalPathInput(data.resolved.displayPath);
          setResolvedLocal(data.resolved);
          setLocalInfo(`Verified: ${data.resolved.displayPath}. Existing files and dependencies will be used as-is.`);
        } else if (!data.enabled) {
          setLocalError("Local runs are not enabled. Set TESTHUB_LOCAL_PROJECT_ROOTS in .env.local on the server.");
        }
      } catch (error) {
        setLocalError(error instanceof Error ? error.message : "Could not verify this folder.");
      }
    });
  }

  function switchMode(next: RunMode) {
    setMode(next);
    setBranchError(null);
    setBranchInfo(null);
    setLocalError(null);
    setLocalInfo(null);
    setResolvedLocal(null);
    if (next === "LOCAL") void checkLocalFolder("");
  }

  const canStart = mode === "GIT"
    ? !!repoUrl.trim() && !!selectedBranch && !pending && !isPending
    : !!resolvedLocal && !pending && !isPending;

  return (
    <div className="ui-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Run tests</h2>
          <p className="mt-1 text-sm text-muted">
            Run the DevCrew minimum gate and the projectâ€™s own tests from a trusted Git URL or an allowed local folder.
          </p>
        </div>
        <span className="ui-badge ui-badge-info">Trusted sources</span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Test source type">
        <button
          type="button"
          aria-pressed={mode === "GIT"}
          onClick={() => switchMode("GIT")}
          className={mode === "GIT" ? "ui-btn" : "ui-btn-secondary"}
        >
          <Link2 className="h-4 w-4" aria-hidden="true" />
          Git URL
        </button>
        {localRootsEnabled && (
          <button
            type="button"
            aria-pressed={mode === "LOCAL"}
            onClick={() => switchMode("LOCAL")}
            className={mode === "LOCAL" ? "ui-btn" : "ui-btn-secondary"}
          >
            <FolderOpen className="h-4 w-4" aria-hidden="true" />
            Local folder
          </button>
        )}
      </div>

      {mode === "GIT" ? (
        <div className="mt-5 grid gap-4">
          <div className="block">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <TextField
                id="repoUrlInput"
                name="repoUrlInput"
                label="Repository URL (HTTPS or SSH)"
                placeholder="https://github.com/owner/repo.git or git@github.com:owner/repo.git"
                value={repoUrl}
                disabled={isPending || pending}
                onChange={(e) => {
                  setRepoUrl(e.target.value);
                  setBranches([]);
                  setSelectedBranch("");
                  setDefaultBranch("");
                  setBranchError(null);
                  setBranchInfo(null);
                }}
                onBlur={() => {
                  const url = repoUrl.trim();
                  if (url && branches.length === 0 && !isPending && !pending) {
                    void loadBranches();
                  }
                }}
                containerClassName="min-w-0 flex-1"
              />
              <button
                type="button"
                className="ui-btn-secondary shrink-0"
                onClick={loadBranches}
                disabled={isPending || !repoUrl.trim()}
              >
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
                {isPending ? "Loading..." : "Load branches"}
              </button>
            </div>
          </div>

          {branchError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{branchError}</span>
            </div>
          )}
          {branchInfo && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{branchInfo}</span>
            </div>
          )}

          {branches.length > 0 && (
            <form action={formAction} className="space-y-4">
              <fieldset disabled={pending} className="contents">
                <input type="hidden" name="sourceType" value="GIT" />
                <input type="hidden" name="repoUrl" value={repoUrl.trim()} />
                <input type="hidden" name="defaultBranch" value={defaultBranch} />
                <SelectField
                  name="branch"
                  label="Branch"
                  value={selectedBranch}
                  onValueChange={setSelectedBranch}
                  options={branches.map((b) => ({
                    value: b.name,
                    label: b.name + (b.isDefault ? " (default)" : "") + (b.protected ? " (protected)" : "") + (!b.selectable ? " ? admin only" : ""),
                    disabled: !b.selectable,
                  }))}
                  hint={role === "admin" || role === "tech_lead"
                    ? "Admins and Tech Leads can run any branch, including main/master."
                    : "Team members can run non-protected branches. Main/master are lead/admin-only."}
                />
              </fieldset>

              <PipelineCards
                items={[
                  ["1. Clone", "Shallow clone selected branch"],
                  ["2. Install", "npm ci/install if package.json exists"],
                  ["3. Minimum gate", "Lint/typecheck/build/audit (when available)"],
                  ["4. Repo tests", "npm test or detected test script"],
                ]}
              />
              <SubmitRow canStart={canStart} pending={pending} message={state.ok ? null : (state.message ?? null)} />
            </form>
          )}
        </div>
      ) : (
        <div className="mt-5 grid gap-4">
          <div className="block">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <TextField
                id="localPathInput"
                name="localPathInput"
                label="Local project path"
                placeholder="E:\\office__project\\admin-frontend or admin-frontend"
                value={localPathInput}
                disabled={isPending || pending}
                onChange={(e) => {
                  setLocalPathInput(e.target.value);
                  setResolvedLocal(null);
                  setLocalError(null);
                  setLocalInfo(null);
                }}
                onBlur={() => {
                  const value = localPathInput.trim();
                  if (value && !resolvedLocal && !isPending && !pending) {
                    void checkLocalFolder(value);
                  }
                }}
                containerClassName="min-w-0 flex-1"
                hint={localRoots.length > 0
                  ? `Allowed root(s): ${localRoots.join(", ")}. Paths outside these roots are rejected.`
                  : "Configure TESTHUB_LOCAL_PROJECT_ROOTS on the server to enable local runs."}
              />
              <button
                type="button"
                className="ui-btn-secondary shrink-0"
                onClick={() => checkLocalFolder()}
                disabled={isPending || !localPathInput.trim()}
              >
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
                {isPending ? "Checking..." : "Check folder"}
              </button>
            </div>
          </div>

          {localError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{localError}</span>
            </div>
          )}
          {localInfo && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{localInfo}</span>
            </div>
          )}

          {localProjects.length > 0 && (
            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Discovered projects</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {localProjects.map((project) => (
                  <button
                    key={project.path}
                    type="button"
                    className="ui-btn-secondary text-xs"
                    onClick={() => {
                      setLocalPathInput(project.displayPath);
                      void checkLocalFolder(project.displayPath);
                    }}
                  >
                    <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    {project.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {resolvedLocal && (
            <form action={formAction} className="space-y-4">
              <input type="hidden" name="sourceType" value="LOCAL" />
              <input type="hidden" name="localPath" value={resolvedLocal.path} />
              <PipelineCards
                items={[
                  ["1. Verify folder", "Allowlisted path; source never modified"],
                  ["2. Install", "Skipped (uses existing dependencies as-is)"],
                  ["3. Minimum gate", "Build/audit (when available)"],
                  ["4. Repo tests", "npm test with watch disabled"],
                ]}
              />
              <SubmitRow canStart={canStart} pending={pending} message={state.ok ? null : (state.message ?? null)} />
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function PipelineCards({ items }: { items: [string, string][] }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Pipeline</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        {items.map(([title, desc]) => (
          <div key={title} className="rounded-lg border border-line bg-surface px-3 py-2">
            <div className="text-xs font-semibold text-ink">{title}</div>
            <div className="mt-1 text-[11px] leading-4 text-muted">{desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SubmitRow({ canStart, pending, message }: { canStart: boolean; pending: boolean; message: string | null }) {
  return (
    <>
      {message && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {message}
        </div>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" className="ui-btn-primary" disabled={!canStart}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          {pending ? "Starting..." : "Start test"}
        </button>
        <p className="text-xs text-muted">Youâ€™ll be redirected to the live run page.</p>
      </div>
    </>
  );
}


