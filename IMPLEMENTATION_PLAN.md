# Test Hub â€” Implementation Plan

**Status:** Phase 8C (local folder test runs + per-run report folders) implemented and verified on 2026-12-24. All approved Phase 0â€“7 slices plus the minimum website gate, repo-run MVP, and local/report-folder extension are complete; awaiting direction.
**Last updated:** 2026-12-20

This plan is intentionally minimal for a QA team of five or six. It favours additive, reversible changes and a single deployable application until there is a concrete reason to split it.

---

## 1. Guiding principles

1. **Preserve what works** â€” keep the existing `pg` pool, Auth.js integration, guards, config path helpers, and health check unless a decision requires replacing them.
2. **Fix before building** â€” the repository currently fails `npm run build` and `tsc --noEmit`; Phase 1 starts by removing those blockers.
3. **No fake functionality** â€” no invented automated results, no mock statistics presented as real data, no placeholder "complete" screens.
4. **Authorization in the backend** â€” every project/module/report/task read and write is checked server-side against the authenticated user's role and assignments. Frontend route hiding is only a UX affordance.
5. **Additive data changes only** â€” no destructive migrations without explicit approval. Legacy `mobigarage_test` data is not touched.
6. **No credentials in source or frontend** â€” passwords, secrets, and worker credentials come from protected server-side environment configuration only.
7. **Verify each phase** â€” `npm run build`, `tsc --noEmit`, `npm run lint`, and focused tests must pass before moving on.

---

## 2. Target architecture (approved: Option A â€” Next.js first)

### Option A â€” Next.js full-stack monolith first (APPROVED)

```
Browser
  â””â”€ Next.js 16 App Router (UI + Server Components + Route Handlers + Server Actions)
       â”œâ”€ Auth.js v5 (JWT sessions, role claim)
       â”œâ”€ Service/permission layer (server-only)
       â”œâ”€ pg/Prisma â†’ local PostgreSQL
       â””â”€ (Phase 5) job publisher â†’ Redis/BullMQ â†’ separate worker process
                                      â””â”€ Docker-isolated Playwright â†’ artifacts on local disk
```

- One codebase and one dev command for Phases 1â€“4; cheapest and simplest for the team size.
- A separate worker app is still introduced in Phase 5; it does not require converting the UI to NestJS.
- Swagger can be replaced by a documented, typed REST contract and local API tests until a separate backend exists.

### Option B â€” NestJS API + Next.js frontend from Phase 1

```
Next.js UI â†’ REST â†’ NestJS (modules, guards, Swagger, DTO validation)
                     â”œâ”€ Prisma â†’ PostgreSQL
                     â””â”€ BullMQ â†’ Redis â†’ worker â†’ Docker/Playwright
```

- Matches the vision stack exactly and gives a natural place for RBAC, Swagger, and workers.
- Higher setup cost now: two apps, two build pipelines, CORS/proxy config, duplicated types unless shared via a package.

**Recommendation:** Option A for MVP foundation, with the service/permission layer designed so it can be lifted into NestJS later without changing the data model. If you choose Option B, the same phases apply but Phase 1 expands to scaffold the API and shared types.

---

## 3. Phase 1 â€” Foundation and unblock

**Goal:** A clean, buildable, reproducible local baseline; no new features yet besides health/config.

### Entry criteria
- Decisions 1â€“4 approved.

### Tasks
1. Resolve the three build blockers:
   - Keep exactly one `/login` route (remove or consolidate the duplicate `app/login/page.tsx` vs `app/(auth)/login/page.tsx`).
   - Implement a real `proxy.ts` export (Next.js 16 renamed `middleware` â†’ `proxy`; see `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`) or delete it if unused.
   - Remove or implement the broken `@/features/auth/login-page` import.
2. Remove or fill empty placeholder modules that cause TS errors: `app/(app)/dashboard/page.tsx`, `features/auth/actions.ts`, `features/auth/LoginForm.tsx`, `lib/api.ts`.
3. Delete or rewrite stale MobiGarage references (`internalApiPaths`, "MobiGarage Admin", `moviegarage.com` placeholder).
4. Create a fresh local `testhub` database; add `.env.example` documenting variable **names only** (no values). Keep `.env.local` git-ignored.
5. Add `typecheck` and `db:setup` scripts; document the dev/build/lint/typecheck commands in `README.md`. The `test` script is added with the test runner in Phase 2.
6. Verify `cacheComponents: true` behaviour with the auth-dependent pages after the build is unblocked; add Suspense boundaries where a page reads cookies/session dynamically.
7. If Option B is chosen: scaffold NestJS app, Prisma, Swagger at `/api-docs`, global validation pipe, and health endpoints; keep the Next.js UI pointing at it via `NEXT_PUBLIC_API_BASE_URL`.
8. Structured logging and a consistent API response/error envelope are deferred to Phase 2, where auth/API error paths are implemented.
9. If Option A: the REST contract remains in `config/api.ts` until the endpoints are implemented from Phase 3 onward.

### Exit criteria
- `npm run build`, `tsc --noEmit`, `npm run lint` all pass.
- `GET /api/db-check` (and NestJS health if applicable) returns OK against `testhub`.
- `README.md` explains local setup without exposing secrets.

### Phase 1 result (2026-12-17) â€” COMPLETE

Changes made:
- Removed the duplicate `/login` page; the working form now lives in `features/auth/LoginForm.tsx` with its server action in `features/auth/actions.ts`, and `app/(auth)/login/page.tsx` is the single route.
- Implemented a real `proxy.ts` export with a static asset matcher; filled the empty dashboard page with a real, session-backed view.
- Deleted stale MobiGarage files (`features/auth/auth-api.ts`, `lib/api.ts`) and the unused empty `db/schema.sql` directory.
- Added `db/migrations/001_initial.sql` (canonical `admin`/`tester` role values) and `db/scripts/setup-local-database.mjs`; created the fresh `testhub` database and copied the single existing admin identity without exposing its details.
- Added `.env.example` (with `!.env.example` unignored), `typecheck`/`db:setup` scripts, and replaced the starter `README.md`.
- Added `AUTH_TRUST_HOST=true` to local env config after the smoke test showed Auth.js rejecting a non-default local port.
- Kept all auth-dependent pages inside Suspense boundaries for `cacheComponents: true`.

Verification performed:
- `npm run build` â€” passed (routes `/`, `/dashboard`, `/login`, `/api/auth/[...nextauth]`, `/api/db-check`; Proxy active).
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm run db:setup` â€” passed; `testhub` ready with the preserved user identity.
- Runtime on port 3001: `/api/db-check` returned `{ok:true, db:"testhub", ...}`; `/login` returned 200; `/api/auth/session` returned 200 with `null` for an anonymous caller; `/dashboard` served the Suspense shell and streamed the auth guard. Port 3000 was already in use and was not touched.

Deliberately deferred: NestJS/Prisma/Swagger (Option A), Redis/BullMQ/worker (Phase 5), structured logging and API response envelope (Phase 2), automated test runner (Phase 2).

---

## 4. Phase 2 â€” Authentication and roles

**Goal:** Simple, safe login that can evolve to per-user passwords later.

### Tasks
1. Confirm and implement the shared-password configuration from Question 2:
   - Server-side env value only (e.g. `TESTHUB_SHARED_PASSWORD`); never in source or client bundles.
   - Store a salted hash (Argon2id preferred, bcrypt acceptable); verify with a constant-time comparison.
   - Optional admin-specific password via a separate env variable.
2. Unique login identifiers (`username` and/or `email`) with a unique DB constraint; rename `member` â†’ `tester` per Question 4.
3. Credentials provider accepts identifier + password; keep Auth.js JWT sessions with `id`, `role`, and add `username` if needed. Keep the session shape stable so future per-user passwords only change `authorize()`.
4. Rate limiting on sign-in (per IP and per identifier, e.g. 5 attempts / 15 minutes) using an in-process store for MVP (Redis-backed later in Phase 5).
5. Role-based redirect after login: admin â†’ `/dashboard`, tester â†’ `/my-dashboard` (or agreed paths).
6. Backend authorization helper expanded from `requireUser`/`requireAdmin` into a permission service used by every protected handler: `requireAdmin`, `requireTester`, `canAccessProject(user, projectId)`, `canAccessModule(user, moduleId)`.
7. No self-registration; admin creation remains an explicit seeded/manual operation.
8. Tests: credentials verification, rate limit, role claim, unauthorized access rejection.

### Exit criteria
- Tester and admin accounts can log in with distinct roles and land on the correct dashboard.
- Wrong password, inactive account, and rate-limited attempts are rejected with safe generic messages.
- No credential value appears in client code, build output, or documentation.

### Result (2026-12-17)
Implemented and verified:
- Auth.js credentials sign-in reads a shared tester hash and a separate admin hash from server environment variables.
- Passwords are bcrypt hashes generated locally (`npm run hash-password` / `npm run auth:setup`); no plaintext credential is stored in source or documentation. Next.js env interpolation requires escaping `$` as `\$`, which the setup scripts handle.
- Sign-in is rate limited in-process (5 attempts per 15 minutes per IP and identifier); failed and inactive-account messages are generic.
- Session/JWT carries stable `id`, `role`, `username`, and `name` claims, and `last_login_at` is updated on successful login.
- Admin redirects to `/dashboard`; tester redirects to `/my-dashboard`. Admin dashboard is admin-only; tester dashboard is available to both roles.
- Backend helpers are in place: `requireUser`, `requireAdmin`, `requireTester`, `requireSelfOrAdmin`. Project/module ownership checks are deliberately deferred until those entities exist in Phase 3.
- Added `users.password_hash` migration, credential setup/seed scripts, and tests for hashing, rate limiting, and role claims.

Verification performed:
- `npm run build`, `npm run typecheck`, `npm run lint`, and `npm test` (5/5) passed.
- `npm audit --omit=dev` reported 0 production vulnerabilities (full audit reported only dev-only advisories).
- Runtime smoke tests with real HTTP cookies: admin and tester login succeeded; session roles were `admin` and `tester`; admin could view `/dashboard`; tester was redirected from `/dashboard` to `/my-dashboard` with no admin content streamed.

---

## 5. Phase 3 â€” Projects, team and assignments

**Goal:** Represent the organization's real structure and who is responsible for what.

### Data additions (additive)
`organizations`, `organization_members`, `projects` (extended), `environments`, `modules`, `project_assignments`, `test_assignments`.

- `project_assignments`: `project_id`, `assignee_id`, `assigned_by`, `status`, `due_date`, timestamps.
- `test_assignments`: module-level or test-case-level scope, assignee, assigner, status.
- Assignment status enum: `NOT_STARTED`, `IN_PROGRESS`, `SUBMITTED`, `UNDER_REVIEW`, `APPROVED`, `CHANGES_REQUESTED`.
- Indexes on `(project_id, assignee_id)`, `(assignee_id, status)`; unique constraints on natural keys.

### Tasks
1. Admin CRUD for testers, projects, environments, and modules.
2. Admin assignment UI: assign a whole project **or** selected modules; reassign; change due date/status.
3. Tester-scoped queries: only assigned projects/modules are visible, unless an explicit additional-access flag is granted by admin.
4. Team management views: tester list, assigned projects/modules, history, outstanding work.
5. Audit log entries for create/edit/activate/deactivate/assign/reassign actions.
6. Tests: assignment permission checks, cross-user access denial, authorization on all CRUD endpoints.

### Exit criteria
- Admin can create a project with modules and assign different modules to different testers.
- A tester sees only their assigned work; direct API calls to unassigned IDs are denied.

### Result (2026-12-18)
Implemented and verified:
- Added additive migration `003_phase3.sql` for `organizations`, `organization_members`, `projects`, `environments`, `modules`, `project_assignments`, `test_assignments`, and `activity_log`, with assignment-status checks, unique active-assignment indexes, and project/module access indexes.
- `npm run db:setup` applies migrations idempotently and ensures a local default organization plus active user memberships (no project/test data seeded).
- Added server-side data access/permission layer (`lib/auth/permissions.ts`, `lib/data/access.ts`, `lib/data/*`) that scopes project/module reads by active assignment; admins retain full access.
- Admin UI/actions: create/edit projects, create environments/modules, create/activate/deactivate testers, assign whole projects or selected modules, update assignment status/due date, and remove assignments. All mutations record `activity_log` entries.
- Tester UI: `/my-dashboard` shows only the signed-in tester's active project/module assignments; project/module lists and project detail are scoped to assigned work.
- API routes enforce backend authz: unauthenticated -> 401, admin-only mutations -> 403, and unassigned project/module/assignment/team IDs are not exposed to testers (404/not visible). Added endpoints for projects, project environments/modules/assignments, module detail, assignment detail/update/remove, team, and activity.
- No fake statistics were added; dashboard counts are real database counts/records.

Verification performed:
- `npm run db:setup` â€” applied `003_phase3.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (14/14), including new permission and API authorization tests.
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack; routes include `/projects`, `/projects/[id]`, `/team`, `/team/[id]`, and Phase 3 API routes).

Notes:
- `server-only` was added as a dependency to mark server data modules explicitly. `npm install` updated `package-lock.json` substantially; build/tests passed after install.
- Phase 4 should build on this assignment model for test cases/executions and should not weaken ownership checks.

---

## 6. Phase 4 â€” Test management

**Goal:** Model manual and automated testing without conflating them.

### Data additions
`test_suites`, `test_cases`, `test_steps`, `test_case_tags`, `artifacts`, `manual_test_executions`, `test_runs`/`test_results` extended (keeping legacy read compatibility if needed), `test_attempts`.

- `test_cases`: manual/automated flag, module, title, description, preconditions, steps, expected result, priority, severity, status, owner, approval flag (AI-generated cases require human approval â€” future).
- `manual_test_executions`: `tester_id`, `test_case_id`, expected/actual, status, comments, evidence, timestamps.
- `artifacts`: storage path, MIME type, size, uploaded_by, linked entity; local filesystem storage with safe path handling.
- Automated results keep `source = AUTOMATED` and are only written by the worker, never by manual UI actions.

### Tasks
1. Test case list/detail/create/edit UI for admins and assigned testers.
2. Manual execution form: steps, expected vs actual, pass/fail/blocked/skipped, comments, screenshot/evidence upload.
3. Save draft (in progress) vs finalize result.
4. Automated test discovery scaffold (repository scanning) â€” implementation only after Phase 5; no invented results.
5. Tests: status transitions, evidence ownership checks, manual vs automated separation.

### Exit criteria
- A tester can execute a manual case against an assigned module and see it in history with their identity attached.
- Automated tables contain no fabricated rows.

---

### Result (2026-12-18)
Implemented and verified:
- Added additive migration `004_phase4_test_management.sql` for `test_suites`, `test_cases`, `test_steps`, `test_case_tags`, `artifacts`, `manual_test_executions`, `manual_execution_artifacts`, and future automated storage tables (`test_runs`, `test_results`, `test_attempts`). No worker or automated-result writer was added.
- Added server-side data layers: `lib/data/test-cases.ts`, `lib/data/manual-executions.ts`, `lib/data/artifacts.ts`. Case visibility is scoped by active project/module assignment (admins see all). Manual execution history is scoped (tester sees own executions; admin sees all for a visible case).
- Added server actions for test case create/update and manual execution save/finalize with evidence upload (`features/test-cases/actions.ts`). Actions enforce authentication, module/project scope, module-belongs-to-project validation, and require actual result before finalization.
- Added UI: `/test-cases` list (scoped, project filter), `/test-cases/[id]` detail with case edit, manual execution capture (draft/finalize), and execution history with evidence links; project detail now includes a test-case list and create form.
- Added scoped API routes: `GET/POST /api/test-cases`, `GET/PATCH /api/test-cases/[id]`, `GET/POST /api/test-cases/[id]/executions`, `GET /api/executions/manual/[id]`, `GET /api/artifacts/[id]`. Artifact download checks execution ownership/access before serving files from local `data/uploads`.
- Evidence files are stored locally with UUID names, size/type validation, and path normalization. No fake automated results are created.

Verification performed:
- `npm run db:setup` â€” applied `004_phase4_test_management.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (21/21), including case/execution/artifact authorization tests.
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack; Phase 4 routes/pages present).

Notes:
- Automated discovery/runner is intentionally deferred to Phase 5+. Automated tables exist only as schema foundations and remain empty.
- Test-case owner/assignment-specific workflow beyond project/module access is minimal; current CRUD is allowed for admins and assigned testers within scope.
- Local artifact storage is suitable for the 5â€“6 user local-first MVP; production/object storage hardening is a later concern.

---

## 7. Phase 5 â€” Test execution

**Goal:** Runs survive page refreshes and execute outside the API process.

### Tasks
1. Docker Compose for local PostgreSQL + Redis; document that Docker must be running.
2. BullMQ queue and a **separate worker application** (Node/TypeScript, not the Next.js server).
3. Execution record created immutably before enqueueing; status transitions managed by worker.
4. Worker pulls a Docker image with resource limits (CPU/memory) and restricted network; injects approved credentials from server env/secrets only.
5. Playwright runs approved suites; collect logs, screenshots, videos, traces into local artifact storage.
6. Normalize results into `test_results`/`test_attempts`; update DB transactionally.
7. Socket.IO events for run status and result updates; frontend subscribes for live dashboards.
8. Never execute arbitrary project code in the API process; validate repo URLs to prevent SSRF; no real customer data.
9. Tests: queue job creation, worker permission validation, result normalization, artifact path safety.

### Exit criteria
- A run started from the UI continues after closing the browser, produces real evidence, and appears in history with correct status.

---


### Result (2026-12-18)
Implemented (foundation, verified by static checks):
- Added `docker-compose.yml` for local PostgreSQL + Redis (for BullMQ).
- Added additive migration `005_phase5_runs.sql` (run metadata/logs/artifact links + status/cancel fields).
- Added run data layer (`lib/data/runs.ts`) and BullMQ enqueue/allowlist config (`lib/queue/runs.ts`). Run creation validates command label against `TESTHUB_ALLOWED_RUN_COMMANDS` (server env allowlist).
- Added separate worker process `worker/run-worker.mjs` (`npm run worker`) that claims queued runs, executes the configured command outside Next.js, streams logs to DB, stores a log artifact, and updates status to COMPLETED/FAILED/CANCELLED. Cancel requests are polled and terminate the child process.
- Added admin-only run create/cancel actions and scoped run UI (`/runs`, `/runs/[id]`, project run section). Run detail shows status, logs, and artifacts.
- Added scoped API routes: `GET/POST /api/runs`, `GET /api/runs/[id]`, `GET /api/runs/[id]/logs`, `POST /api/runs/[id]/cancel` (admin).
- Artifact download authorization now also covers run-linked artifacts (project-assignment scoped).
- No fake automated test results are generated; run outcome reflects real command execution/logs.

Verification performed:
- `npm run db:setup` â€” applied `005_phase5_runs.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (30/30), including run authorization and artifact path-safety tests.
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).

Notes / not fully proven in this environment:
- Docker/Redis were not started in this session; runtime end-to-end queue execution was not executed here. The worker/queue code is in place and requires Redis (`REDIS_URL`) + worker process.
- Socket.IO live updates were not implemented; run detail currently uses page refresh for latest logs/status.
- Playwright-specific trace/video auto-discovery is not implemented; worker stores command logs as artifacts. A Playwright command can be allowlisted and its own reporters/output can be used, but automatic ingestion into `test_results/test_attempts` is still pending.
- Worker command execution is constrained to server-configured allowlist labels; do not put untrusted commands in `TESTHUB_ALLOWED_RUN_COMMANDS`.

## 8. Phase 6 â€” Reports and admin oversight

**Goal:** Consolidated, reviewable accounts of testers' work.

### Data additions
`test_reports`, `test_report_versions`, `report_reviews`, `report_comments`.

- Report fields: title, author, project, module, testing date, environment, build/version, totals (passed/failed/blocked/skipped), issues, observations, attachments, summary, recommendation/status.
- Versions are immutable snapshots; resubmission creates a new version and preserves the old one.
- Reviews record the admin reviewer, decision (`APPROVED` / `CHANGES_REQUESTED`), and comments.

### Tasks
1. Tester can compile a report from recorded manual results and completed automated runs, then submit.
2. Admin report inbox with filters: tester, project, module, status, date, manual/automated.
3. Admin can open full report, inspect individual results and evidence, approve, request changes, comment.
4. Tester sees review feedback and can edit/resubmit, preserving history.
5. Centralized views: team overview, project overview, module overview, test overview, report overview, tester activity.
6. Admin can drill from team summary â†’ report â†’ individual test results.
7. Metrics framed as visibility, not performance scoring (no "tests passed = better tester" rankings).
8. Tests: report author identity, version preservation, review permissions, filter correctness.

### Exit criteria
- A submitted report retains its author, can be reviewed by an admin, and a change request produces a new version without losing the original.

---

## 9. Phase 7 â€” Analytics and advanced features

Started only after Phases 1â€“6 were verified. Completed slices: execution trends, regression/quality signals, quality gates, local scheduled runs, inbound CI/webhooks, and AI-assisted test generation with mandatory human approval. Remaining follow-ups (not Phase 7): Socket.IO live run updates and Playwright trace/video auto-ingestion. Use local/free tooling; no paid AI APIs in MVP.

### Phase 7A result (2026-12-18) â€” Analytics/visibility dashboard
Implemented and verified (read-only, real data only):
- Added scoped analytics data layer `lib/data/analytics.ts` (admin overview; tester scoped to visible projects/modules/cases, own manual executions, visible runs, own reports). No fake/estimated metrics.
- Added analytics page `app/(app)/analytics/page.tsx` and nav link.
- Added scoped API route `app/api/analytics/route.ts`.
- Added authorization test `tests/api/analytics-authorization.test.ts`.

Verification performed:
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (39/39).
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).

Notes:
- Metrics are visibility-focused (no tester ranking/performance scoring).
- Trends are simple real-record counts by status and last-30-day counts; deeper trend charts/regression tracking/quality gates remain candidates (Phase 7B+).

### Phase 7B result (2026-12-18) â€” Basic regression/quality signals
Implemented and verified (read-only, real data only):
- Added scoped quality-signal data layer `lib/data/quality.ts` (latest final manual execution per visible test case, failed/blocked manual executions, failed/cancelled runs, reports needing attention).
- Added page `app/(app)/quality/page.tsx` and nav link.
- Added scoped API route `app/api/quality/route.ts`.
- Added authorization test `tests/api/quality-authorization.test.ts`.

Verification performed:
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (41/41).
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).

### Phase 7C result (2026-12-19) â€” Quality gates/policies
Implemented and verified (real records only, backend-enforced):
- Added additive migration `db/migrations/007_quality_gates.sql` (`quality_gate_policies`) and applied it locally via `npm run db:setup`.
- Added scoped data layer `lib/data/quality-gates.ts`: admin-only policy CRUD helpers, three real-record policy types (`NO_FAILED_MANUAL_EXECUTIONS`, `LATEST_RUN_COMPLETED`, `NO_PENDING_REPORT_REVIEWS`), evaluation with PASS/FAIL/NOT_APPLICABLE + reasons/evidence, and scoped project gate summaries.
- Added admin-only server actions (`features/quality-gates/actions.ts`) for create/enable-disable/delete with activity logging and path revalidation.
- Added UI: project detail page now shows gate evaluation results and admin policy management; `/quality` shows gate summaries by project.
- Added scoped API route `GET /api/projects/[id]/quality-gates` (project access enforced server-side).
- Added tests: `tests/lib/quality-gates.test.ts` (evaluation from real records) and `tests/api/quality-gate-authorization.test.ts` (anonymous rejected, out-of-scope 404, authorized evaluations).

Verification performed:
- `npm run db:setup` â€” applied `007_quality_gates.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (46/46).
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).

Notes:
- Gate status is a visibility signal derived from stored records; it does not block actions or produce fake results.
- Policy management is admin-only; read is scoped to project access.

### Phase 7D result (2026-12-19) â€” Trend charts from real records
Implemented and verified (read-only, scoped, real data only):
- Added scoped data layer `lib/data/trends.ts`: 7/30/90-day ranges (default 30), daily UTC buckets, real status counts for manual executions (tester = own records), automated runs (assignment-scoped for testers), and reports (author-scoped for testers), plus optional project filter checked against project access.
- Added page `app/(app)/trends/page.tsx` with filters and per-series stacked bars/tables, and a nav link.
- Added scoped API route `GET /api/trends` (authentication + project access enforced server-side; out-of-scope project filters ignored).
- Added tests: `tests/lib/trends.test.ts` (range parsing, empty buckets, scoped counts, project filter) and `tests/api/trends-authorization.test.ts` (anonymous rejected, user/range passed to scoped layer, out-of-scope project filter ignored).

Verification performed:
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (52/52).
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).

Notes:
- Days with no records are shown as empty; no interpolated or fabricated data.
- Trend counts reflect stored record statuses only; automated run counts do not imply normalized test results.

### Phase 7E result (2026-12-19) â€” Local scheduled runs
Implemented and verified (real runs, local worker only):
- Added additive migration `db/migrations/008_scheduled_runs.sql` (`scheduled_runs`, `test_runs.scheduled_run_id`) and applied it locally via `npm run db:setup`.
- Added scoped data layer `lib/data/schedules.ts` (admin CRUD helpers, tester scoping by project/test assignments, no stored command exposed to testers) and shared pure helpers `worker/schedule-functions.mjs` (allowlist parsing/validation, interval math, poll interval parsing).
- Added admin-only server actions (`features/schedules/actions.ts`) with allowlisted-command validation, fixed local intervals (15/30/60/180/720/1440 minutes), project checks, activity logging, and revalidation.
- Added `/schedules` page with scoped read visibility and admin create/enable/disable/delete, plus nav link; added API `GET/POST /api/schedules` with authentication, admin-only writes, and out-of-scope project filters ignored.
- Worker (`worker/run-worker.mjs`) now polls due schedules (configurable via `TESTHUB_SCHEDULE_POLL_MS`, default 30s), atomically claims each occurrence, re-checks the command against the current server allowlist, creates a real `SCHEDULED` run linked to the schedule, enqueues it on the existing BullMQ queue, and records activity/errors. Disables a schedule whose command is no longer allowlisted.
- Added tests: `tests/lib/schedule-functions.test.ts`, `tests/lib/schedules.test.ts`, `tests/api/schedules-authorization.test.ts`.

Verification performed:
- `npm run db:setup` â€” applied `008_scheduled_runs.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (65/65).
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).
- `node --check worker/run-worker.mjs` and `node --check worker/schedule-functions.mjs` â€” passed.

Notes:
- Schedules are local-only; no external CI or network calls. The separate worker must be running with Redis configured for schedules to fire.
- Missed occurrences while the worker is stopped are not backfilled; the next run is scheduled from the time the due schedule is claimed.
- Runtime end-to-end execution still requires a running Redis + worker process; not performed in this session (same limitation as Phase 5).

### Phase 7F result (2026-12-19) â€” Local CI/webhooks
Implemented and verified (inbound only, real run records only):
- Added additive migration `db/migrations/009_ci_webhooks.sql` (`ci_webhook_configs`, `ci_webhook_events`) and applied it locally via `npm run db:setup`.
- Added strict allowlisted payload parsing (`lib/webhooks/payload.ts`) and constant-time secret validation (`lib/webhooks/auth.ts`) using the server-only `TESTHUB_WEBHOOK_SECRET` via the `x-testhub-webhook-secret` header. No session auth is used on the webhook endpoint; failed secret attempts use the in-process `ci-webhook-secret` rate-limit key.
- Added scoped config data layer (`lib/data/webhooks.ts`) with transactional webhook recording, active source/event checks, and `(project_id, external_id, event)` replay deduplication that returns the original run instead of creating a duplicate.
- Added admin-only config actions (`features/webhooks/actions.ts`) and `/webhooks` page/API (`GET /api/webhooks`) with assignment-scoped tester reads and out-of-scope project filters ignored.
- Added `POST /api/webhooks/ci`: verifies the shared secret, validates a small JSON shape, creates real `WEBHOOK` runs with mapped statuses (`COMPLETED`/`FAILED`/`CANCELLED`), and never executes local commands or invents `test_results`.
- Documented `TESTHUB_WEBHOOK_SECRET` in `.env.example`; added payload/auth/data/API tests.
- Removed the explicit `runtime = "nodejs"` export from the CI route because it is incompatible with the project's enabled Cache Components; Node.js runtime remains the default.

Verification performed:
- `npm run db:setup` â€” applied `009_ci_webhooks.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (84/84).
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).

Notes:
- Webhooks are inbound-only; no outbound CI calls and no external service credentials beyond the server-held shared secret.
- Replays of the same `projectId`/`externalId`/`event` return the original run. Runs carry `trigger = WEBHOOK` and mapped statuses only; no local command is executed.
- CI/webhook runtime still requires a configured secret and an active per-project admin config; no live CI provider was exercised in this session.

### Phase 7G result (2026-12-19) â€” Local AI-assisted test drafts
Implemented and verified with the approved boundaries (local/free models only, real project context, verified facts kept separate from suggestions, mandatory human approval, no test execution, no automatic changes to approved cases, full audit trail):
- Added additive migration `db/migrations/010_ai_drafting.sql` (`ai_test_case_drafts`, `ai_draft_events`) and applied it locally via `npm run db:setup`. Drafts are stored apart from `test_cases`; nothing becomes active until approval.
- Added local-only AI config/client (`lib/ai/config.ts`, `lib/ai/client.ts`): accepts only loopback HTTP origins (Ollama or OpenAI-compatible alternate), rejects remote/non-http/credentialed/path-bearing URLs, and bounds request timeout.
- Added verified-facts snapshot builder (`lib/ai/context.ts`) from real active projects/modules/test cases/steps; prompt (`lib/ai/prompt.ts`) labels those facts separately from the human request; strict allowlisted JSON parser (`lib/ai/output.ts`) rejects unknown fields, IDs, bad enums and oversized batches.
- Added shared generation service (`lib/ai/service.ts`) with backend project access checks; first active module is used at generation and is human-editable before approval. Generation is available to scoped authenticated users.
- Added scoped data layer (`lib/data/ai-drafts.ts`): author/assignment-scoped reads, edit, approval, rejection, and `draft.generated` / `draft.edited` / `draft.approved` / `draft.rejected` events plus activity log. Approval is transactional and creates a NEW `test_cases` row with steps; it never updates an existing case and never enqueues a run.
- Added admin-only approve/reject server actions and APIs (`features/ai-drafts/actions.ts`, `/api/ai/drafts`, `/api/ai/drafts/[id]`, `/api/ai/drafts/[id]/approve`, `/api/ai/drafts/[id]/reject`); generation and edit enforce project/module scope server-side.
- Added `/ai-drafts` list/generate UI and `/ai-drafts/[id]` detail showing verified facts vs AI suggestions, original model output, human-edit form, admin review actions, and audit trail; added nav link and documented `TESTHUB_AI_*` variables in `.env.example`.

Verification performed:
- `npm run db:setup` â€” applied `010_ai_drafting.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (112/112), including new config, output/prompt, context, client, service, data/approval, and API authorization suites.
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack; new `/ai-drafts` and AI API routes present).

Notes:
- No live local model was exercised in-session; the local client is covered with mocked HTTP responses. Configure `TESTHUB_AI_BASE_URL` and `TESTHUB_AI_MODEL` plus a running local model to use the UI.
- No test is executed by Phase 7G; no queue/worker command is involved. AI suggestions are never applied to existing approved cases.
- Phase 5 queue execution and Phase 7F live CI remain runtime-unproven in-session for the reasons recorded above.

### Minimum website gate result (2026-12-20)
Implemented and verified:
- Added local Playwright baseline specs in `tests/e2e/` (smoke, axe accessibility, internal links/assets, baseline security headers) plus `playwright.config.ts`, security headers in `next.config.ts`, npm scripts (`test:e2e*`, `audit:prod`, `gate:static`, `gate:minimum`), allowlist command examples in `.env.example`, and README documentation.
- Verification passed: `npm run typecheck`, `npm run lint`, `npm test` (121/121), `npm run build`, `npm run test:e2e` (14 passed across Chromium + mobile).

### Phase 8C result (2026-12-24) â€” Local folder runs and per-run report folders
Approved scope: Git URL + allowlisted local folder (`E:\office__project\`), local mode runs the current working tree as-is (no install, no branch switch, never deletes source), per-run report folder with browsable UI index, migration and tests, no auto-created QA report.
- Additive migration `db/migrations/013_local_runs_and_reports.sql` adds `source_type`, `local_path`, `report_dir`, `report_generated_at`, parsed test counts, step `log_storage_path`, and an index.
- `worker/local-paths.mjs` + `lib/repo-runs/local.ts` validate allowlisted roots, reject `..`, symlink escapes, files, and missing paths, and discover direct project subfolders.
- `features/repo-runs/actions.ts`, `lib/data/repo-runs.ts`, and `app/api/repo-runs/local-projects/route.ts` enforce server-side source type, local path, and role scoping; `/repo-runs` form adds a Git URL / Local folder toggle with folder verification.
- `worker/run-worker.mjs` runs local folders as-is (skips install with reason), sets `CI=true` and `--watchAll=false` for CRA test scripts, and calls `worker/run-report-helpers.mjs` to write `data/reports/runs/<id>/` (`summary.json`, `report.md`, `steps/*.log`, `artifacts/` with real parsed counts from JUnit/Jest/Vitest/Playwright files).
- Added `/run-reports` index, per-run report folder browser on `/repo-runs/[id]`, scoped `GET /api/repo-runs/[id]/report`, sidebar/topbar nav entries, and unit/API tests covering allowlist security, report helpers, path safety, CRA no-watch planning, and route authorization.

Verification: `npm run db:setup` (applied 013), `npm run gate:minimum` (lint, typegen+typecheck, 164 unit tests/36 files, build, production audit, e2e), `node --check` on modified worker `.mjs` files.

Notes:
- `TESTHUB_LOCAL_PROJECT_ROOTS` and `CI=true` must be configured in `.env.local`; `git` must be on PATH in app/worker terminals.
- E2E gate covers public/no-DB pages; protected-route browser flows were additionally exercised live with a temporary admin fixture.
- Live worker verification: a local run against `E:\office__project\admin-frontend` passed folder verification, skipped install (as-is), and recorded a real CRA build failure in the minimum gate (no invented pass); `data/reports/runs/<id>/` was generated with `summary.json`, `report.md`, `steps/*.log`, and **Not available** parsed counts because no result artifacts existed. The live run exposed a real worker SQL bug (`${k}=${i + 2}` missing `$` in `updateRepoRun`/`updateRepoStep`), which was fixed and re-verified. A manual non-watch CRA test check also failed on `node_modules/axios/index.js` (Jest ESM parse error), confirming the need to report real project failures rather than mask them.

### Phase 8B result (2026-12-20) â€” Repository test runs
Implemented and verified with the approved MVP boundaries (trusted repos, local worker folder, server-configured credentials only, no source upload, no arbitrary UI shell commands):
- Added additive migration `db/migrations/012_repo_test_runs.sql` (`repo_test_runs`, `repo_test_run_steps`) and applied it locally.
- Added HTTPS/SSH URL validation and allowlisting (`lib/repo-runs/git.ts`), `git ls-remote` branch discovery/default-branch detection, protected-branch role checks (tester cannot select main/master; admin can), and credential redaction.
- Added scoped repo-run data layer, queue producer (`testhub-repo-runs`), and worker pipeline: shallow clone â†’ install if `package.json` â†’ Task Management Center minimum gate (available repo scripts/audit) â†’ repo tests (`npm test`), with skip reasons including `No test found`, step logs/durations, cancellation, 15m/30m limits, workspace cleanup, and persisted log artifact.
- Added `/repo-runs` list/start UI with paste URL â†’ load branches â†’ select branch â†’ start, and `/repo-runs/[id]` detail with animated step timeline, status badges, durations, logs, and 3-second auto-refresh while active. Added nav/topbar labels, API auth tests, URL/branch/planner tests, and `.env.example`/README documentation.

Verification performed:
- `npm run db:setup` â€” applied `012_repo_test_runs.sql`.
- `npm run typecheck`, `npm run lint`, `npm test` (139/139), `npm run build`, `node --check worker/run-worker.mjs` â€” passed.

Notes:
- Docker is not used as a sandbox in this MVP; it remains useful for local Postgres/Redis. A container-isolated execution mode is a future hardening step.
- No live private repo/token or full worker run was exercised in-session; the URL/branch/planner/auth logic is covered by automated tests.

### Result (2026-12-18)
Implemented and verified:
- Added additive migration `006_phase6_reports.sql` (`test_reports`, `test_report_versions`, `test_report_manual_executions`, `test_report_runs`, `report_reviews`, `report_comments`) with immutable version snapshots.
- Added report data layer (`lib/data/reports.ts`) with scoped reads (tester = own reports; admin = all), version history, linked manual executions/runs, review/comment records, and transactional create/resubmit/version creation.
- Added server actions (`features/reports/actions.ts`) for draft save, submit, resubmit (new version), admin review (approve/request changes), and comments. Permissions/scope enforced server-side; resubmission blocked for submitted/approved states as appropriate.
- Added UI: `/reports` inbox/list with filters, `/reports/new` compile-from-scope form (select project/module, final manual executions, visible runs), `/reports/[id]` detail with version snapshot, included evidence links, review history/comments, admin review form, and author resubmit form that preserves prior versions.
- Added scoped API routes: `GET /api/reports`, `GET /api/reports/[id]`, `POST /api/reports/[id]/review` (admin), `POST /api/reports/[id]/comments`.
- Added dashboard/team drill-down links for reports (admin report count/inbox, tester report summary, team -> reports by author).

Verification performed:
- `npm run db:setup` â€” applied `006_phase6_reports.sql` on local `testhub`.
- `npm run typecheck` â€” passed.
- `npm run lint` â€” passed.
- `npm test` â€” passed (37/37), including report API authorization and report version-preservation tests.
- `npm run build` â€” passed (Next.js 16.5.3 Turbopack).

Notes:
- Manual totals are computed from selected final manual executions (real records). Automated runs are attached as evidence; normalized automated result totals/attempt ingestion remain pending (Phase 5 follow-up).
- No fake metrics, no frontend-only authorization.

---

## 10. Documentation to maintain

- `PROJECT_AUDIT.md` â€” update when the architecture decision is made and as phases complete.
- `IMPLEMENTATION_PLAN.md` â€” record decisions and phase status here.
- `README.md` â€” replace starter content with real local setup, role accounts, and verification commands.
- `.env.example` â€” variable names and descriptions only.
- API documentation â€” Swagger if Option B, otherwise a typed endpoint reference.
- `AGENTS.md` â€” Next.js agent rules are intentionally re-created by `next dev`; keep it committed with project changes so the tree stays clean.

---

## 11. How to verify locally (after each phase)

```bash
# from E:\office__project\testhub
npm install                # only when dependencies change
npm run dev                # http://localhost:3000
npm run build
npx tsc --noEmit
npm run lint
npm test                   # once the test runner is configured in Phase 1
```

Health checks:
- `GET http://localhost:3000/api/db-check` â†’ `{ ok: true, db: "testhub", ... }`
- (Option B) `GET http://localhost:3001/health` and Swagger at `/api-docs`.
- Redis reachable on port 6379 once Docker Compose is started (Phase 5).

Manual smoke tests per phase are listed in that phase's exit criteria. No phase is considered complete until build, typecheck, lint, tests, and the smoke test pass.

---

## 12. Decision log (fill after your approval)

| # | Decision | Your choice | Impact |
| --- | --- | --- | --- |
| 1 | Backend topology: Next.js monolith first vs NestJS now | **Next.js first** (approved) | Phase 1 stays in one app; worker/NestJS deferred to Phase 5 |
| 2 | Shared password source, hashing, admin password, identifier format | **Env var + salted hash, separate admin password, email login** (approved) | Phase 2 design; no credential in source/frontend |
| 3 | Fresh `testhub` DB vs in-place legacy migration | **Fresh `testhub` DB** (approved) | Phase 1 creates new DB; legacy DB untouched |
| 4 | Rename `member` role â†’ `tester` | _Assumed yes â€” tell me if you disagree_ | Auth types, DB values, guards |

