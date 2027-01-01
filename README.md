# DevCrew

A shared workspace for assigning and tracking work across technical teams. Built in phases; current state: **Phase 9 - Shared organization work and CI attribution**. See `PROJECT_AUDIT.md` for the audit and `IMPLEMENTATION_PLAN.md` for the approved roadmap.

## Current state

- Next.js 16 App Router, React 19, TypeScript (strict), Tailwind CSS 4, Auth.js v5 (beta), PostgreSQL via `pg`, bcryptjs.
- Working: PostgreSQL pool, bcrypt-hashed role credentials, rate-limited email/password login, JWT sessions with `admin`/`tester` roles, server-side auth guards, admin/tester dashboards, project/environment/module CRUD (admin), tester/project/module assignments, scoped visibility, test case CRUD, manual execution capture (draft/finalize) with evidence upload, execution history, activity log, run queue records + admin run start/cancel + run/log/artifact UI, separate BullMQ worker (`npm run worker`), report drafts/submit/resubmit with immutable versions, admin review (approve/request changes) and comments, scoped report inbox/detail pages, scoped analytics overview (real records only), scoped quality/regression signals (real records only), admin-managed quality gate policies evaluated from real records, scoped trend charts with real daily counts, local scheduled runs via admin-managed schedules + worker ticker, inbound CI/webhooks with a server-held secret and real `WEBHOOK` run records, local-only AI-assisted test drafts from real project context with mandatory human approval and a full audit trail, trusted-repository test runs from HTTPS/SSH URLs with branch selection and step logs, allowlisted local folder test runs (current working tree used as-is), per-run report folders (`data/reports/runs/<id>/`) with summary/step logs/parsed test counts/artifacts and a browsable `/run-reports` index, scoped API routes, `/api/db-check`, Vitest tests.
- Not yet implemented: Socket.IO live run updates, Playwright trace/video auto-ingestion into normalized results, NestJS API split.
- No real customer data is used. Development identities are local-only; no project/test data is seeded by default.

## Prerequisites

- Node.js 22+ and npm
- Docker Desktop (for local PostgreSQL + Redis via Compose) or local PostgreSQL/Redis services
- PowerShell / terminal
- If PowerShell blocks `npm.ps1`, use `npm.cmd run <script>` (for example `npm.cmd run dev`) or allow local scripts in your profile.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and set required values (`DATABASE_URL`, `AUTH_SECRET`, role hashes). For runs, also set:

   ```text
   REDIS_URL=redis://localhost:6379
   TESTHUB_ALLOWED_RUN_COMMANDS=[{"label":"Node version smoke","command":"node --version","workingDirectory":"."}]
   ```

3. Start local services (requires Docker Desktop running):

   ```bash
   docker compose up -d
   ```

4. Apply migrations (creates repo/local run tables, source/report fields, and shared CI work fields):

   ```bash
   npm run db:setup
   ```

5. Set up local login credentials (writes only bcrypt hashes to `.env.local` and prints temporary passwords once):

   ```bash
   npm run auth:setup
   ```

6. Start the web app and worker in separate terminals:

   ```bash
   npm run dev
   npm run worker
   ```

The worker is a separate process; it executes only server-allowlisted commands and stores logs/status in PostgreSQL. It also listens on the repo-run queue (`testhub-repo-runs`) to run trusted Git URLs (clone into `data/workspaces/repo-runs/<id>/`, delete after run) or allowlisted local folders (current working tree as-is, never modified or deleted), run the step pipeline, persist logs, and write a per-run report folder in `data/reports/runs/<id>/`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Next.js dev server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Run production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generate Next.js route types, then TypeScript check (`next typegen && tsc --noEmit`) |
| `npm run test` | Vitest unit tests |
| `npm run test:e2e` | Playwright minimum website gate (smoke, a11y, links/assets, security headers) |
| `npm run test:e2e:install` | Install Playwright Chromium browser |
| `npm run audit:prod` | Production dependency audit (`npm audit --omit=dev --audit-level=high`) |
| `npm run gate:static` | Static minimum gate (`lint + typecheck + test + build`) |
| `npm run gate:minimum` | Full minimum website gate (`gate:static + audit:prod + test:e2e`) |
| `npm run db:setup` | Create/apply local `testhub` DB migrations |
| `npm run auth:setup` | Generate role password hashes and write them to `.env.local` |
| `npm run hash-password` | Print a bcrypt hash for a password (hash only) |
| `npm run worker` | Start BullMQ run worker (separate process) |

## DevQ local result sharing

When a project has no GitHub CI setup, a tester can run `npm test` during development and use the copied command from the assignment, for example:

```bash
npx devq share --project PROJECT_CODE --module MODULE_CODE
```

The DevQ command signs the user in through the DevQ website, runs `npm test`, and saves a new local run for every share. Omitting `--module` records a project-level run and does not change a module assignment. A matching project/module assignment is submitted to the lead for review; otherwise the run is still saved at the selected scope. The standalone CLI source is in `packages/devq-cli`; the npm package must be published before testers can use the short `npx devq` command.

## Auth model (Phase 2+)

- Login is email + password. The UI never offers sign-up or admin self-registration.
- There are two roles: `admin` and `tester`. New accounts must not be auto-admin.
- The tester role uses a shared password; the admin role uses a separate password.
- Only bcrypt hashes are stored in env (`TESTHUB_SHARED_PASSWORD_HASH`, `TESTHUB_ADMIN_PASSWORD_HASH`).
- Protected routes: `/dashboard` (admin), `/my-dashboard` (tester), `/projects`, `/test-cases`, `/runs`, `/team` (admin). Admin-only management actions and run cancel/start are enforced server-side.
- Sign-in is rate-limited in memory (per IP and per email). For production, move limits to Redis/shared store.

## Runs (Phase 5 foundation)

- Admins can queue a run from a project page by selecting a server-allowlisted command label.
- The Next.js app enqueues the run in BullMQ/Redis and stores the run record in PostgreSQL.
- The separate worker (`npm run worker`) claims queued runs, executes the configured command, appends logs, stores a log artifact, and marks the run COMPLETED/FAILED/CANCELLED.
- Cancel is admin-only; queued runs are cancelled immediately, running runs receive a termination signal.
- No fake automated test results are generated.

## Reports (Phase 6)

- Testers create reports from real recorded manual executions (and can attach visible automated runs as evidence).
- Reports are scoped: testers see only their own reports; admins see all.
- Submitting creates an immutable version snapshot. If an admin requests changes, the tester can edit and resubmit as a new version (history preserved).
- Admins can approve or request changes with comments; both roles can comment on a report.

## Analytics (Phase 7A)

- `/analytics` shows a scoped, read-only overview based on real DB records (projects/modules/test cases, manual executions, runs, reports).
- Admin sees workspace-wide counts; testers see only their scoped/own records.
- No fake metrics and no performance ranking/scoring.

## Quality signals (Phase 7B)

- `/quality` shows scoped, read-only signals from real records: failed/blocked manual executions, latest final manual execution per visible test case, failed/cancelled runs, and reports needing attention.
- Admin sees workspace-wide signals; testers see only their scoped/own signals.
- No fake metrics, no scoring/ranking, and no automatic pass/fail decisions beyond stored record statuses.

## Quality gates (Phase 7C)

- Admins can add, enable/disable, and delete per-project gate policies (no failed/blocked manual executions, latest run completed, no pending report reviews).
- Evaluations are computed from real stored records and shown on project pages and `/quality`; reads are scoped by project access.
- Gates are visibility signals only — they do not block actions or fabricate results.

## Trends (Phase 7D)

- `/trends` shows daily-count charts/tables from real stored records for manual executions, automated runs, and reports, with 7/30/90-day and project filters.
- Testers see only their own manual executions/reports and assignment-scoped runs; admins see workspace-wide data. Out-of-scope project filters are ignored server-side.
- Empty days are shown as empty; no interpolated or fabricated data. Run counts reflect stored statuses only.

## Scheduled runs (Phase 7E)

- `/schedules` lists schedules scoped to the user; admins create schedules using only allowlisted commands and fixed local intervals (15/30/60/180/720/1440 minutes), then enable/disable/delete them.
- The separate worker polls due schedules (`TESTHUB_SCHEDULE_POLL_MS`, default 30s), claims each occurrence, re-checks the current allowlist, creates a real `SCHEDULED` run linked to the schedule, and enqueues it on the existing BullMQ queue.
- No external CI/network calls. Redis + `npm run worker` must be running for schedules to fire; stale commands disable their schedule. Missed occurrences while the worker is stopped are not backfilled.
- Testers see schedule metadata for their assigned projects only; stored commands are never returned to testers.

## CI webhooks (Phase 7F)

- `/webhooks` lets admins configure one inbound webhook source per project and choose accepted events (`RUN_COMPLETED`, `RUN_FAILED`, `RUN_CANCELLED`).
- `POST /api/webhooks/ci` verifies `TESTHUB_WEBHOOK_SECRET` from the `x-testhub-webhook-secret` header, accepts a strict allowlisted JSON body, and rate-limits failed secret attempts.
- Verified events create real run records with trigger `WEBHOOK`; tests run in GitHub Actions or another CI provider, not inside the webhook request. Replaying the same `(projectId, externalId, event)` returns the original run.

## Shared team work and GitHub CI results (Phase 9)

- Apply `db/migrations/022_testing_assignments.sql` to the configured database when upgrading an existing installation. It adds testing assignments and report/review history without deleting existing work.
- `/work`, test cases, manual executions, project-linked repository runs, and CI runs are readable by every active member of the project's organization. Writes and assignment changes continue to use the existing project/module access checks.
- Test case publication is an admin action that marks a case as an official organization test. Reports and tester work are visible to all active organization members; an admin can publish a report as an official report.
- CI callbacks may attach `testingAssignmentId` to link the run to a Testing Assignment, or the legacy `assignmentId` for an older module assignment. They may also include `moduleId`, `actor`, `branch`, `commitSha`, `pullRequestUrl`, `reportUrl`, `minimumGateStatus`, `testSuiteStatus`, and the four test counts. Supplied assignments and modules are checked against the stated project. A linked run appears in the assignment report and `/runs`.
- For a local workstation run, `npm run push-local-run -- --url <TESTHUB_URL> --project <PROJECT_ID> --assignment <ASSIGNMENT_ID> --secret <WEBHOOK_SECRET> --cmd "npm test"` runs the command locally and posts its status, current Git branch/commit, and optional assignment link to DevCrew. The assignment flag can also come from `TESTHUB_ASSIGNMENT_ID`.
- For GitHub, set `TESTHUB_WEBHOOK_SECRET`, `TESTHUB_GITHUB_WRITE_TOKEN`, and `TESTHUB_PUBLIC_URL` (or `AUTH_URL`) once on the TestHub server. The fine-grained GitHub token must be limited to repositories TestHub should manage and have Contents read/write, Workflows read/write, Actions variables read/write, and Actions secrets read/write permissions.
- When a Tech Lead creates a project with a GitHub URL, TestHub installs a managed workflow and callback script, saves the repository variables and encrypted webhook secret, and prepares `qa/tests`. A **Set up TestHub CI** action retries setup for an existing project. This works for GitHub repositories regardless of owner or repository name; GitHub.com is currently supported.
- Creating a testing assignment creates `qa/assignment-<id>` from `qa/tests`. The tester checks out that branch from the assignment page, adds tests, then pushes. Every push runs the managed minimum gate and reports the result to the linked TestHub project and assignment. Other pushes to the repository also run the gate and appear as project runs.

Example body (the workflow should construct success/failure event and omit unavailable optional fields):

```json
{
  "projectId": 12,
  "testingAssignmentId": 34,
  "source": "github-actions",
  "event": "RUN_COMPLETED",
  "externalId": "github-run-123456789",
  "runName": "admin-frontend tests",
  "actor": "manisha",
  "branch": "qa/login-auth-tests",
  "commitSha": "0123456789abcdef0123456789abcdef01234567",
  "pullRequestUrl": "https://github.com/owner/repo/pull/42",
  "reportUrl": "https://github.com/owner/repo/actions/runs/123456789",
  "minimumGateStatus": "PASSED",
  "testSuiteStatus": "PASSED",
  "testsTotal": 3,
  "testsPassed": 3,
  "testsFailed": 0,
  "testsSkipped": 0
}
```

## AI-assisted drafts (Phase 7G)

- `/ai-drafts` generates NEW test-case drafts from a local model using a snapshot of real project records. Only loopback HTTP endpoints are accepted (`TESTHUB_AI_BASE_URL`, e.g. `http://localhost:11434`); remote services, credentials in URLs and path-bearing base URLs are rejected.
- Providers: local Ollama (default) or an OpenAI-compatible local endpoint; set `TESTHUB_AI_MODEL` (and optionally `TESTHUB_AI_TIMEOUT_MS`). Generation is available to authenticated users with project access; drafts inherit author/assignment scoping.
- The detail page separates verified database facts from AI suggestions, shows the original model output, and lets a human edit the module/title/steps/fields before approval.
- Approval and rejection are admin-only. Approval transactionally creates a NEW test case and steps; it never modifies an existing approved case and never queues or runs a test.
- `draft.generated`, `draft.edited`, `draft.approved` and `draft.rejected` are recorded in the draft audit trail and activity log. No live local model was exercised in this session; the HTTP client is covered by mocked tests.

## Repository and local folder test runs (Phase 8B / 8C)

- `/repo-runs` lets authenticated users paste a trusted Git repo URL (HTTPS or `git@host:owner/repo.git`), load branches via `git ls-remote`, select a branch, and start a real test run.
- Testers can select non-protected branches; `main`/`master` are admin-only. The detected default branch is preselected when it is permitted for the current role.
- Private repos use **server-configured credentials only** (`TESTHUB_GIT_HTTP_TOKEN` / optional `TESTHUB_GIT_HTTP_USERNAME`, or machine SSH keys for SSH URLs). Credentials are never accepted in the UI and are redacted from logs.
- Repos must match server policy (`TESTHUB_ALLOWED_REPO_URL_PREFIXES` or `TESTHUB_ALLOWED_REPO_HOSTS`). Default hosts are GitHub/GitLab/Bitbucket.
- Module QA uses one shared GitHub branch, `qa/tests`; test files live under `tests/<module-code>/` (for example `tests/auth/`). A module run prepares or reuses `qa/tests` and runs only that module path after the minimum gate. Whole-project runs use the configured/default project branch and run the full test suite.
- The project setup flow prepares `qa/tests` and assignment-specific branches automatically when the GitHub write token is configured. GitHub Actions CI provisioning is currently supported for GitHub.com repositories.
- The worker pipeline is: shallow clone selected branch -> `npm ci`/`npm install` if `package.json` exists -> DevCrew minimum gate (repo's `gate:minimum`/`gate:static`, else available lint/typecheck/build + production audit) -> repository tests (`npm run test`). Missing/non-applicable steps are skipped with a reason; missing test script shows **No test found**.
- Step timeline, animated status, duration, logs, and final pass/fail are stored in `repo_test_runs`/`repo_test_run_steps` and shown on `/repo-runs/<id>` with 3-second auto-refresh while active.
- Limits: 15 minutes per step, 30 minutes total, capped captured logs, workspace cleanup after the run. Docker sandboxing is not used in this MVP; Docker remains useful for local Postgres/Redis.

#### Local folder mode (Phase 8C)

- `/repo-runs` has a **Git URL / Local folder** toggle. In local mode you can paste a path or click a discovered subfolder under the server-configured roots (`TESTHUB_LOCAL_PROJECT_ROOTS`, e.g. `E:\office__project`). The server resolves the path and shows it for verification before a run can start.
- Security checks are server-enforced: paths must be inside a configured root, `..` traversal, symlink escapes, and arbitrary UI-supplied commands are rejected. Tester/admin access rules still apply.
- Local runs use the **current working tree as-is**: no branch switch, no `npm ci`/`npm install`, and the source folder is never modified or deleted. The install step is skipped with a reason.
- Create React App-style `react-scripts test` scripts are run once with `--watchAll=false` and `CI=true` so they do not hang in watch mode.

#### Per-run report folders (Phase 8C)

- Every run (Git URL or local folder) writes `data/reports/runs/<runId>/` when it finishes:
  - `summary.json`, `report.md`
  - `steps/*.log` (sanitized command logs)
  - `artifacts/` (recognized JUnit XML, Jest/Vitest JSON, Playwright JSON/XML result files, up to size/count caps)
- Real parsed test counts (total/passed/failed/skipped) are derived from those artifacts only; when none are found the UI shows **Not available** instead of inventing numbers.
- `/run-reports` lists run reports scoped to your access, and `/repo-runs/<id>` includes a browsable file list with view/download links via `/api/repo-runs/<id>/report?file=...`.
- Runs do **not** auto-create DevCrew QA reports; automated run evidence stays separate from manual/approved QA reports.

### How to run repo tests (Admin / Tester)

#### One-time setup (machine running DevCrew)

1. Start services and app:
   ```bash
   docker compose up -d
   npm run db:setup
   npm run dev
   npm run worker
   ```
   Keep `npm run worker` running in a separate terminal (repo runs execute there).
2. Make sure `git` and `node/npm` are installed on that same machine.
3. Configure trusted repos (recommended) and local roots in `.env.local`:
   ```env
   TESTHUB_ALLOWED_REPO_URL_PREFIXES=https://github.com/mobigarage-github/,git@github.com:mobigarage-github/
   TESTHUB_LOCAL_PROJECT_ROOTS=E:\office__project
   CI=true
   ```
   Make sure `C:\Program Files\Git\cmd` is on `PATH` in the terminals running the app and worker (needed for `git ls-remote` / clone).
4. For **private** repos, configure server-side credentials only (never in UI):
   - HTTPS: set `TESTHUB_GIT_HTTP_TOKEN` (and optional `TESTHUB_GIT_HTTP_USERNAME`)
   - SSH: configure the SSH key/agent on the worker machine

#### Run as Admin

1. Sign in with the admin account.
2. Open **Repo Runs** from the sidebar (or go to `/repo-runs`).
3. Paste the repo URL, for example:
   - `https://github.com/mobigarage-github/admin-frontend.git`
   - `https://github.com/mobigarage-github/marketplace-frontend.git`
4. Click **Load branches**.
5. Select any branch (admin can select `main`/`master` or feature branches). Default branch is preselected.
6. Click **Start test**.
7. Watch the run detail page: step timeline, animated status, logs, duration, and final pass/fail. The page auto-refreshes while running.
8. If needed, click **Cancel run**.

#### Run as Tester

1. Sign in with a tester account.
2. Open **Repo Runs** from the sidebar (or go to `/repo-runs`).
3. Paste the repo URL (same format as above).
4. Click **Load branches**.
5. Select a **non-protected** branch (testers cannot select `main`/`master`).
6. Click **Start test**.
7. Watch the run detail page for step-by-step progress and final result. Testers can see/cancel their own repo runs.

#### Run a local folder

1. Sign in as admin or tester and open `/repo-runs`.
2. Choose **Local folder**. Discovered subfolders under `TESTHUB_LOCAL_PROJECT_ROOTS` appear automatically; you can also paste a full path such as `E:\office__project\admin-frontend` or a relative subfolder name like `admin-frontend`.
3. Click **Check folder** (or wait for auto-check on blur) to verify the resolved path.
4. Click **Start test** to run the current working tree as-is (no install, no branch switch, no deletion).
5. On the run detail page, watch step logs and then open **Run report folder** to view/download `summary.json`, `report.md`, step logs, and any copied test result artifacts.

#### Result meanings

- **PASSED**: step completed successfully.
- **FAILED**: step failed (see logs/error).
- **SKIPPED**: step not applicable (for example no `package.json`, or no test script).
- **No test found**: repository has no runnable `npm test` script (Step 4 is skipped with this reason).
- **CANCELLED**: run was cancelled or timed out.

### Local runs for testing assignments

- Assigned testers and the owning Tech Lead can choose **Run locally** from a testing assignment. TestHub issues a one-time token scoped to that assignment and user; it expires after two hours and can submit one result.
- From the cloned repository root, use the command shown by TestHub. It downloads `devcrew-local-runner.mjs` into the operating system's temp folder and starts it. The runner uses the repository's `npm test` script with `CI=true`; a different command can be supplied with `--cmd "your test command"`.
- Module assignments target `tests/<lowercase-module-code>/` by default, and also check `src/tests/<lowercase-module-code>/`. Whole-project assignments run the repository's full test script. The target folder must exist before the local run starts.
- The runner asks for the one-time token before starting tests. It sends status, parsed test counts when available, duration, branch, commit, and the TestHub user who issued the token. Source files and console output stay on the tester's computer. Local results are labeled separately from GitHub Actions.
- Local execution doesn't need a GitHub write token, push access, or GitHub Actions. The tester still needs authorized access to the repository or an authorized local copy of its code.
- A local run is saved on the testing assignment. It doesn't approve the assignment or submit the tester's written findings; the tester can still use **Submit report**, and the Tech Lead reviews the report and local/CI results as usual.
- Apply `db/migrations/025_local_runner_tokens.sql` before using this flow. Local setup can apply it with `npm run db:setup`; hosted databases need the migration through the deployment's normal database migration process.

### What is already automated / what can be automated next

Already automated:
- Branch discovery after pasting a URL (auto-load when the URL field loses focus, or click **Load branches**).
- Default branch preselection.
- Clone, install, minimum gate, repo tests, status updates, logs, durations, pass/fail, and Git workspace cleanup.
- Allowlisted local folder discovery/verification, as-is local execution, and per-run report folders with real parsed test counts from JUnit/Jest/Vitest/Playwright artifacts.
- Auto-refresh of the run detail page while a run is active.
- DevCrew's own minimum gate (`npm run gate:minimum`) and local scheduled runs via `/schedules`.
- Inbound CI results via `/api/webhooks/ci` (record-only).
- Local assignment test runs submitted with an assignment-scoped token via `/api/local-runs`.

Useful next automations (not in this MVP):
- Scheduled repo runs: start the same repo branch on a fixed interval.
- CI-triggered repo runs: allow a trusted CI webhook to enqueue a repo run (currently webhooks are record-only).
- Auto-create a QA report after a repo run, using real step summaries/logs only.
- Optional isolated copy-to-temp-workspace mode for local folders (in addition to as-is mode).
- Docker-isolated execution sandbox and repo size/time limits.
- Automatic retry policy for flaky steps (with audit trail).

## Minimum website gate (baseline)

- Added a local Playwright baseline for public web pages (`tests/e2e/`): smoke (key routes load, expected UI visible, no console/page errors), internal link/asset integrity, automated accessibility scan (axe WCAG A/AA, serious/critical), and baseline security-header checks.
- Run it with `npm run test:e2e` (install browser once with `npm run test:e2e:install`). The Playwright config starts `next dev` on port 3100 unless `PLAYWRIGHT_BASE_URL` is set.
- `npm run gate:minimum` runs the full local minimum gate: lint, typecheck, unit tests, build, production dependency audit, then Playwright e2e checks.
- Default run-command examples for the existing DevCrew run/schedule allowlist are documented in `.env.example` (static gate, full gate, smoke, a11y, links/assets, security headers).
- This gate covers baseline website checks; project-specific mandatory tests (auth/roles, business flows, data permissions, payments/PII) still need project-specific cases.

## Folder layout

See `IMPLEMENTATION_PLAN.md` for the full target structure. Top-level today:

- `app/` — routes (`(public)`, `(app)`, `api`)
- `components/` — UI building blocks
- `features/` — domain modules (auth, projects, team, assignments, test-cases, ai-drafts, runs, repo-runs, schedules, webhooks)
- `lib/` — db/auth/data/ai/queue/repo-run helpers
- `worker/` — separate BullMQ run + repo-run worker
- `db/migrations/` — SQL migrations
- `db/scripts/` — local DB/auth setup scripts
- `tests/` — Vitest tests
- `config/` — app config/constants

## Docs

- `PROJECT_AUDIT.md` — Phase 0 audit plus post-audit phase updates
- `IMPLEMENTATION_PLAN.md` — phased roadmap and status
- `COMPONENT_RULES.md` — UI/component rules
- `TEST_CASES_FORMAT.md` — test-case format (for Phase 4+)
- `docs/DECISIONS.md` — decision log
