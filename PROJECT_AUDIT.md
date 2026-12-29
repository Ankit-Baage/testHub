# Test Hub â€” Phase 0 Project Audit

**Date:** 2026-12-17
**Scope:** Read-only inspection of `E:\office__project\testhub`. No application code, configuration, or database data was changed.
**Method:** Full file listing, source review, dependency review, Git status, TypeScript check, production build, and read-only introspection of the local PostgreSQL database.

---

## 1. Executive summary

Test Hub currently exists as a **mostly empty Next.js 16 starter**, not as a QA platform. A small amount of real work is wired up (PostgreSQL pool, NextAuth credentials login, route guards, API path constants, DB health check), but the application **does not build** in its current state and has no dashboards, no assignments, no test case model, no reports, no workers, and no backend API beyond authentication and a health check.

The local PostgreSQL instance is reachable and contains a **legacy schema from a different project ("MobiGarage")** with seven tables and almost no data (one admin user, zero projects/runs/results). This is useful as a reference, but it does not satisfy the Test Hub data model.

The vision document specifies a NestJS + Prisma + Redis/BullMQ backend with a separate Next.js frontend. The installed project is a single Next.js application using raw SQL via `pg`. This is the single most important architectural decision to settle before implementation begins.

---

## 2. Current technology stack (installed)

| Area | Installed / configured | Notes |
| --- | --- | --- |
| Framework | Next.js `16.5.3`, App Router | Uses Turbopack; `cacheComponents: true`, `partialPrefetching: true`, `experimental.agentFeedback: true` |
| UI runtime | React `19.3.1`, React DOM `19.3.1` | Compatible with Next 16 |
| Language | TypeScript `^5`, `strict: true` | Path alias `@/*` â†’ project root |
| Styling | Tailwind CSS `4.3.3` + `@tailwindcss/turbopack` `4.3.3` | Default starter CSS only; no design system |
| Auth | `next-auth@5.0.0-beta.32` | Credentials provider, JWT sessions, custom `role` claim |
| Database client | `pg@^8.23.1` with `@types/pg` | Direct SQL, global pool singleton |
| Linting | ESLint `^10` + `eslint-config-next@16.5.3` | Standard Next config |
| Scripts | `dev`, `build`, `start`, `lint` | No `test`, `typecheck`, or `seed` scripts |

### Specified in the vision but **not installed**

NestJS, Prisma, Redis, BullMQ, Docker Compose, Swagger, shadcn/ui, TanStack Query, Zustand, React Hook Form, Zod, Recharts, Lucide React, Framer Motion, Playwright (as a platform dependency), Vitest, React Testing Library.

---

## 3. Repository map and current state

Git has exactly one commit (`Initial commit from Create Next App`). All meaningful work is **uncommitted / untracked**.

### Working pieces (preserve these)

| File | What it does |
| --- | --- |
| `lib/db.ts` | Creates a reusable `pg.Pool` from `DATABASE_URL` using a global singleton for dev hot reload. |
| `auth.ts` | NextAuth v5 config: Credentials provider, email-only lookup in `users`, `last_login_at` update, JWT/session callbacks carrying `uid` and `role`, custom sign-in page `/login`. Explicitly returns `null` in production. |
| `app/api/auth/[...nextauth]/route.ts` | Exposes Auth.js GET/POST handlers. |
| `app/api/db-check/route.ts` | Simple `GET /api/db-check` health endpoint returning DB name/version or a 500 error. |
| `lib/auth/session.ts` | `requireUser()` and `requireAdmin()` server-side guards with redirects. |
| `config/auth.ts` | Role constants, route paths, public-path helper, session lifetime constants. |
| `config/api.ts` | Typed path builders for many *planned* endpoints (dashboard, projects, runs, results, team, activity, webhooks) and page links. No matching route handlers exist yet. |
| `types/next-auth.d.ts` | Adds `role`, `id` to NextAuth `User`/`Session` types. |
| `app/(app)/layout.tsx` | Suspense-wrapped auth guard for the `(app)` route group. |
| `app/page.tsx` | Minimal home page: auth check, email display, logout form. |
| `auth.ts` (callbacks) | Role is persisted into the JWT at sign-in. |

### Empty / placeholder files

- `app/(app)/dashboard/page.tsx` â€” **0 bytes**
- `features/auth/actions.ts` â€” **0 bytes**
- `features/auth/LoginForm.tsx` â€” **0 bytes**
- `lib/api.ts` â€” **0 bytes**
- `proxy.ts` â€” **0 bytes**
- `components/ui/` â€” empty directory
- `db/schema.sql` â€” is actually an **empty directory**, not a SQL file

### Legacy / inconsistent files

- `app/login/page.tsx` â€” working email-only login form, but text says `you@moviegarage.com`; redirects to `/`.
- `app/(auth)/login/page.tsx` â€” imports a module that does not exist; metadata says **"Sign In â€” MobiGarage Admin"**.
- `features/auth/auth-api.ts` â€” calls `internalApiPaths.auth.login` and imports `api` from the empty `lib/api.ts`; neither exists. This appears to be copied from the earlier MobiGarage project.
- `README.md` â€” untouched create-next-app template; no Test Hub documentation.

---

## 4. Verified failures

### 4.1 Production build (`npm run build`) â€” FAILS

```
Error: You cannot have two parallel pages that resolve to the same path.
       Please check /(auth)/login and /login.

./proxy.ts
Error: Proxy is missing expected function export name
       (Next.js 16 renamed `middleware` to `proxy`; the file must export a `proxy` or default function)

./app/(auth)/login/page.tsx:1:1
Error: Module not found: Can't resolve '@/features/auth/login-page'
```

### 4.2 TypeScript (`tsc --noEmit`) â€” FAILS

```
.next/dev/types/validator.ts(58,39): error TS2306: app/(app)/dashboard/page.tsx is not a module
.next/types/validator.ts(66,69): error TS2344: Type '__InvalidParamMatchingKeys' does not satisfy constraint 'never'
app/(auth)/login/page.tsx(1,27): error TS2307: Cannot find module '@/features/auth/login-page'
features/auth/auth-api.ts(1,21): error TS2306: lib/api.ts is not a module
features/auth/auth-api.ts(2,10): error TS2305: Module '"@/config/api"' has no exported member 'internalApiPaths'
```

**Conclusion:** The current tree cannot build or type-check. Any Phase 1 work must first resolve these blockers.

---

## 5. Local infrastructure and database state

- `.env.local` exists (git-ignored) and defines `DATABASE_URL` and `AUTH_SECRET`. It contains the DB connection string in plaintext â€” acceptable for local dev because the file is ignored, but the shared tester password must never be added here in plaintext.
- PostgreSQL **19.0 on Windows** is running on `localhost:5432`; database name is `mobigarage_test`.
- Redis is **not** running (port 6379 refused). `docker`, `psql`, and `redis-server` were not found on `PATH` (Docker Desktop may not be installed or not exposed to this shell).
- No `docker-compose.yml`, no `.env.example`, no Prisma schema, no migration files.

### Existing database tables (legacy MobiGarage schema)

| Table | Columns | Rows |
| --- | --- | --- |
| `users` | id, email, name, role, is_active, created_at, last_login_at | **1 (role = admin)** |
| `projects` | id, name, repo_url, default_branch, created_at | 0 |
| `test_runs` | id, project_id, branch, commit_sha, status, started_at, finished_at, created_at, triggered_by | 0 |
| `test_stages` | id, run_id, name, status, log, started_at, finished_at | 0 |
| `test_results` | id, run_id, stage_id, test_type, module, page, file_path, test_name, status, duration_ms, error_message | 0 |
| `comments` | id, run_id, result_id, user_id, body, created_at | 0 |
| `activity_log` | id, user_id, action, project_id, run_id, details, created_at | 0 |

Indexes exist on `test_runs(project_id)`, `test_results(run_id)`, `test_results(run_id, status)`, and `users(email)`; foreign keys cascade appropriately. However:

- `users` has **no password column** â€” consistent with email-only dev login, incompatible with the required shared hashed password.
- `test_results` is coupled to `test_runs` and cannot represent manual test executions submitted by a tester.
- There is no notion of modules as entities, assignments, test cases, suites, reports, report versions/reviews, artifacts, or organizations.
- `projects.repo_url` / `default_branch` reflect an earlier CI-driven automated-test runner.

---

## 6. Gap analysis against the Test Hub vision

### Roles and navigation
- **Present:** `admin` / `member` role constants, session role claim, `requireAdmin()` guard.
- **Missing:** `tester` role, role-based dashboards, admin navigation, tester navigation, role-based redirects at login. Current role name `member` conflicts with the vision's `tester`.
- **Risk:** Guards exist only in server components/pages; there is no proxy-based route protection (the `proxy.ts` file is empty), and no backend API authorization.

### Assignments and work attribution
- **Missing entirely.** No project member, module, project assignment, or test assignment entities. No way to assign a project or specific modules to a tester, track who assigned what, due dates, or assignment status (Not Started â†’ Approved / Changes Requested).
- Consequence: the admin's "who tested what" view and the tester's "my work" view cannot be produced today.

### Test case and test result model
- **Present:** raw `test_results` rows from automated runs (module name as free text, status as free text).
- **Missing:** test cases, steps, suites, preconditions, expected/actual results, priority, severity, tags, assigned tester, manual test executions, evidence attachments, attempt history.
- **Critical distinction missing:** automated run results vs. manually recorded results vs. submitted reports are not separate concepts.

### Test execution engine
- **Missing:** Redis, BullMQ, workers, Docker isolation, Playwright integration, artifact capture, normalized results, Socket.IO live updates.
- Existing `config/api.ts` and `test_runs/test_stages` hint at a prior runner design, but no implementation exists in this repository.

### Reports and admin review
- **Missing entirely.** No `TestReport`, version history, `ReportReview`, review comments, approvals, change requests, filters, or centralized team activity view.
- **Critical:** requirement says a report is a consolidated account of work with author identity â€” nothing currently persists this.

### Security
- **Present:** role claim in JWT, active-user check at login, git-ignored env file.
- **Missing / non-compliant:**
  - No password at all; login is email-only and disabled in production.
  - Requirement: shared tester password stored as a secure hash, configured via protected backend config â€” not implemented.
  - No rate limiting / login attempt restriction.
  - No prevention of self-registration as admin (there is no registration flow today, which is good, but must be preserved).
  - No backend-enforced resource ownership; testers could read any project ID if endpoints were added naively.
  - No credential protection for execution workers, SSRF protections, or use of non-production data policy.

### UI/UX
- **Present:** Tailwind, Geist fonts, a bare login form and home page.
- **Missing:** all dashboards, tables, filters, skeletons, empty/error states, status indicators, reusable components, shadcn/ui, charts, icons, animations.

### Tooling and quality
- **Missing:** automated tests, Vitest, Playwright, React Testing Library, seed scripts, `.env.example`, API documentation/Swagger, structured logging, centralized error handling, DTO validation (Zod/class-validator), CI config.

---

## 7. Architectural conflicts and technical risks

1. **Backend topology conflict (highest priority).** The vision asks for NestJS + separate worker. The repo is a single Next.js app with direct SQL. Introducing NestJS now adds deployment complexity, a second TypeScript project, and API duplication; staying in Next.js defers it. Need an explicit decision.
2. **Legacy database naming/ownership.** `mobigarage_test` DB and tables are from another product. Reusing them in place risks schema drift and accidental data changes; creating a fresh `testhub` DB is safer and non-destructive.
3. **Email-only auth is not production-safe.** It is explicitly disabled outside development. Authentication must be redesigned around a hashed shared credential before any real use.
4. **Role mismatch (`member` vs `tester`).** Decide now to avoid rewriting all guards later.
5. **Cache Components + dynamic auth.** `cacheComponents: true` is enabled. Dynamic reads such as `auth()` need appropriate Suspense boundaries; the root home page currently has none, while `(app)/layout.tsx` does. This should be validated after the build is fixed.
6. **Duplicate `/login` routes** are a hard build failure and must be resolved by choosing one implementation.
7. **Empty files as placeholders** (`lib/api.ts`, `proxy.ts`, dashboard page, auth feature files) create type errors and false impressions of completeness.
8. **No migrations or schema ownership.** `db/schema.sql` is an empty directory; there is no reproducible way to recreate the schema.

---

## 8. Prioritized implementation roadmap

The plan below is ordered by dependency, not by phase number alone. Each phase should end with build + typecheck + lint + targeted tests passing before the next begins.

| Order | Phase | Outcome |
| --- | --- | --- |
| 0 | Audit (this document + `IMPLEMENTATION_PLAN.md`) | Shared understanding, decisions requested |
| 1 | Foundation + unblock | Fix build/type errors, choose backend topology, create fresh DB/config, env example, health checks, (Swagger if NestJS is chosen) |
| 2 | Authentication and roles | Hashed shared password, unique user IDs, admin/tester roles, protected routes, backend authorization, rate limiting |
| 3 | Projects, team and assignments | Organization/user/project/module/assignment model, admin CRUD, tester-scoped access |
| 4 | Test management | Test cases, steps, suites, manual result recording, evidence upload, automated case discovery |
| 5 | Test execution | Redis/BullMQ workers, Docker isolation, Playwright, artifact collection, normalized results, live updates |
| 6 | Reports and oversight | Report submission with versions, admin review/approval/change requests, team/project/module/test/report overviews |
| 7 | Analytics and advanced | Trends, regression tracking, quality gates, GitHub/CI integrations, scheduling, AI-assisted generation (human-reviewed) |

Execution engine (Phase 5) is deliberately after reports foundations so results always have a correct place to land. No fake data or invented automated results will be introduced.

---

## 9. Essential questions requiring your decision

These were the blockers before implementation. **Resolved 2026-12-17:** (1) Next.js-first monolith, (2) env-provided shared password as a salted hash with a separate admin password and email login, (3) fresh `testhub` database. Question 4 (`member` â†’ `tester`) was applied in Phase 2. You approved starting Phase 1 and Phase 2, both of which are now complete (see Â§Â§11â€“12); Phase 3 awaits your approval.

1. **Backend topology.** Should we (a) keep a single Next.js 16 full-stack app for the MVP and add the separate NestJS API + worker only when the execution engine needs it â€” **recommended** for a team of 5â€“6 and lowest cost/complexity â€” or (b) introduce NestJS + Prisma + worker now, exactly as the vision stack describes?
2. **Initial shared password.** How should the temporary shared tester password be configured? Recommended: a server-side env variable (e.g. `TESTHUB_SHARED_PASSWORD`) plus a required env-provided hash/salt, stored as a salted hash (Argon2id or bcrypt) and never in source or frontend code. Please confirm whether the admin account should have a **separate** password (recommended) and whether user identification should be **email**, **username**, or both.
3. **Database strategy.** Create a new local `testhub` database with additive Prisma/SQL migrations and leave `mobigarage_test` untouched â€” **recommended** â€” or migrate the existing database in place?
4. **Role naming.** Confirm we should rename the existing `member` role to `tester` everywhere (DB values, session types, guards). If any existing external system depends on `member`, tell me before we change it.

---

## 10. Verification performed

| Check | Command | Result |
| --- | --- | --- |
| File inventory | Recursive listing excluding `node_modules`, `.next`, `.git` | 31 files; several empty |
| Git state | `git status --short`, `git log --oneline` | 1 commit; all real work untracked/modified |
| Type check | `node node_modules/typescript/bin/tsc --noEmit` | 6 errors (listed above) |
| Build | `npm run build` | Failed with 3 errors (listed above) |
| DB connectivity | `pg` query to `information_schema` via local `DATABASE_URL` | Connected to PostgreSQL 19, `mobigarage_test` |
| DB schema | Table, column, index, FK, and row-count queries | 7 legacy tables; 1 admin user; no domain data |
| Services | Port checks 5432 / 6379, `Get-Command docker/psql/redis-server` | PostgreSQL up; Redis down; CLI tools not on PATH |

No files were edited, no database rows were inserted/updated/deleted, and no dependencies were installed during this audit.

---

## 11. Post-audit update â€” Phase 1 complete (2026-12-17)

The audit findings above remain a snapshot of the starting state. After approval:
- The three build blockers and all TypeScript errors listed in Â§4 were resolved.
- A fresh `testhub` database was created; the legacy `mobigarage_test` database was left intact.
- Stale MobiGarage files and branding were removed, `.env.example` and migrations were added, and `README.md` was replaced with real setup/verification instructions.
- `AUTH_TRUST_HOST=true` was added to local env config after a runtime test showed Auth.js rejecting a non-default local port.
- `npm run build`, `npm run typecheck`, and `npm run lint` now pass; `/api/db-check` reports `ok:true` against `testhub`.
- Full change list and verification evidence are in `IMPLEMENTATION_PLAN.md` Â§3.

---

## 12. Post-audit update â€” Phase 2 complete (2026-12-17)

The original audit's authentication gaps in Â§6 are now resolved:
- Credentials login uses email, a shared tester bcrypt hash, and a separate admin bcrypt hash supplied through protected server environment variables. Plaintext passwords are generated only locally and never committed.
- Sign-in has per-IP and per-identifier rate limiting, generic failure messages, an active-user check, and `last_login_at` tracking.
- Roles are `admin` and `tester` throughout the app; JWT/session include stable user claims. Login redirects by role: `/dashboard` for admin, `/my-dashboard` for tester.
- Admin-only dashboard and tester workspace are enforced server-side. Backend authorization helpers now exist; project/module ownership checks remain intentionally deferred until those entities are introduced in Phase 3.
- Added `users.password_hash` migration, setup/hash scripts, documentation, and 5 passing tests.

Verification: `npm run build`, `npm run typecheck`, `npm run lint`, `npm test` (5/5) passed; `npm audit --omit=dev` reported 0 production vulnerabilities. Runtime cookie-based smoke tests confirmed correct role sessions, admin dashboard access, and tester redirect away from admin content. Details are in `IMPLEMENTATION_PLAN.md` Â§4.

---

## 13. Post-audit update â€” Phase 3 complete (2026-12-18)

The original audit's core data-model and authorization gaps for projects/team/assignments are now addressed at a minimal MVP level:
- Fresh `testhub` schema now includes organizations, organization memberships, projects, environments, modules, project assignments, module-level test assignments, and an activity log (additive migration only).
- Admin can create/edit projects, create environments/modules, create/activate/deactivate testers, and assign whole projects or selected modules with status/due date.
- Tester access is scoped server-side by active assignments. Unassigned project/module records are not returned by scoped data queries; API routes return 404/401/403 as appropriate.
- Management actions write audit log records.

Remaining gaps (intentional, next phases): no test cases/executions/results, no evidence uploads, no execution workers, no report submission/review workflow, no real trend analytics (and none are faked). Details are in `IMPLEMENTATION_PLAN.md` Â§5.

---

## 14. Post-audit update â€” Phase 4 complete (2026-12-18)

Phase 4 addressed the next MVP gap (test management) without adding fake execution data:
- Added schema foundations for test suites/cases/steps/tags, manual executions, artifacts, and future automated run/result/attempt storage (additive migration only; automated tables remain unused).
- Admins and assigned testers can create/edit test cases within project/module scope; backend checks enforce module/project access and module-project consistency.
- Manual execution records support draft/finalize, expected vs actual result, comments, tester identity, timestamps, and evidence attachments. Evidence downloads are authorized server-side.
- Scoped API routes exist for test cases, manual executions, and artifacts; tests cover unauthenticated/ cross-user/ unassigned access denial.
- No automated worker, no fabricated automated results, and no fake analytics were added.

---

## 15. Post-audit update â€” Phase 5 foundation (2026-12-18)

Phase 5 foundation addressed the execution architecture gap with a minimal real queue/worker model:
- Added local Docker Compose services for PostgreSQL and Redis.
- Added run schema/log/artifact fields (005_phase5_runs.sql) and DB-backed run records.
- Added BullMQ queue producer (Next.js server) and a separate Node worker process (worker/run-worker.mjs) that executes server-allowlisted commands, persists logs/status, stores log artifacts, and handles cancellation.
- Added admin-only run start/cancel actions, scoped run pages/API routes, and project run history.
- No fake automated test results are generated.

Not yet complete (next steps): runtime-proven Docker/Redis end-to-end run in this session, Socket.IO live updates, Playwright trace/video auto-discovery and normalized 	est_results/test_attempts ingestion, Docker-image sandbox execution/resource limits.

---

## 16. Post-audit update â€” Phase 6 (2026-12-18)

Phase 6 added the report workflow on top of real execution records:
- Added versioned report tables (	est_reports, 	est_report_versions, linked execution/run snapshot tables, reviews, comments).
- Testers can draft/submit reports compiled from their final manual executions and attach visible automated runs as evidence. Manual totals are computed from selected real executions.
- Admins can review submitted reports (approve / request changes) and comment; testers can resubmit as a new version while preserving prior versions.
- Report list/detail/API routes are backend-scoped (tester owns their reports; admin oversight across projects).
- No fake metrics or frontend-only authorization were introduced.

Remaining gaps: normalized automated result/attempt ingestion, live run updates, analytics dashboards, and stronger production hardening (shared rate-limit store, artifact storage strategy beyond local disk).

---

## 17. Post-audit update â€” Phase 7A (2026-12-18)

Phase 7A added a read-only analytics/visibility layer:
- lib/data/analytics.ts computes scoped aggregates from real records (projects/modules/test cases/manual executions/runs/reports).
- /analytics UI and /api/analytics expose the same scoped overview (admin workspace-wide; tester scoped/own data).
- No fake metrics, no tester ranking/scoring, and no frontend-only authorization.

Remaining Phase 7 candidates: regression tracking, quality gates, scheduled runs/CI webhooks, and AI-assisted test generation (only with local/free tooling and human approval).

---

## 18. Post-audit update â€” Phase 7B (2026-12-18)

Phase 7B added basic regression/quality signals (read-only, real records only):
- lib/data/quality.ts computes scoped signals: latest final manual execution per visible test case, failed/blocked manual executions, failed/cancelled runs, and reports needing attention.
- /quality UI and /api/quality expose the same scoped view (admin workspace-wide; tester scoped/own).
- No fake metrics, no ranking/scoring, no frontend-only authorization.

Remaining Phase 7 candidates (need scope/approval): quality gates/policies, scheduled runs/CI webhooks, AI-assisted test generation (local/free tooling only, human approval required), and deeper trend charts.

---

## 19. Post-audit update â€” Phase 7C (2026-12-19)

Phase 7C added admin-managed quality gate policies evaluated from real records:
- Added migration db/migrations/007_quality_gates.sql (quality_gate_policies).
- lib/data/quality-gates.ts evaluates three real-record policy types and produces scoped, readable PASS/FAIL/NOT_APPLICABLE results with reasons and evidence.
- Admin-only server actions create/enable/disable/delete policies; read APIs and pages enforce project access.
- Gate results appear on project detail pages and the /quality overview; no fake metrics, no action-blocking, no frontend-only authorization.

Remaining Phase 7 candidates: trend charts, scheduled runs, CI/webhooks, and AI-assisted test generation (local/free tooling with human approval).

---

## 20. Post-audit update â€” Phase 7D (2026-12-19)

Phase 7D added read-only trend charts from real records:
- lib/data/trends.ts aggregates daily UTC buckets for manual executions (own records for testers), automated runs (assignment-scoped for testers), and reports (author-scoped for testers), with 7/30/90-day ranges and a project filter validated against project access.
- /trends renders scoped stacked bars/tables; GET /api/trends enforces authentication and ignores out-of-scope project filters.
- Empty days are left empty; no fabricated or interpolated data, and automated run counts reflect stored statuses only.

Remaining Phase 7 candidates: scheduled runs (local only), CI/webhooks, and AI-assisted test generation (local/free tooling with human approval).

---

## 21. Post-audit update - Phase 7E (2026-12-19)

Phase 7E added local-only scheduled runs:
- Added migration `db/migrations/008_scheduled_runs.sql` (`scheduled_runs` plus `test_runs.scheduled_run_id`).
- Admin-only actions/APIs create schedules from the existing server allowlist with fixed local intervals; tester reads are scoped by assignments and never include stored command text.
- The separate worker polls due schedules, atomically claims occurrences, re-checks the current allowlist, creates real `SCHEDULED` run records, and enqueues them on the existing BullMQ queue; stale commands disable their schedule.
- `/schedules` provides scoped visibility and admin management. No external CI/network calls. Runtime firing still requires Redis + a running worker.

## 22. Post-audit update - Phase 7F (2026-12-19)

Phase 7F added inbound-only CI webhooks:
- Added migration `db/migrations/009_ci_webhooks.sql` (`ci_webhook_configs`, `ci_webhook_events`) and documented server-only `TESTHUB_WEBHOOK_SECRET` in `.env.example`.
- `POST /api/webhooks/ci` uses constant-time secret validation via the `x-testhub-webhook-secret` header, strict allowlisted payload parsing, and rate limiting for failed secret attempts; it has no session-based access and makes no outbound calls.
- Admin-only config actions and `/webhooks` provide per-project source/event configuration with assignment-scoped tester reads; out-of-scope project filters are ignored server-side.
- Verified events create real run records with `trigger = WEBHOOK` and mapped statuses only, deduplicated by `(project_id, external_id, event)`. No local commands run and no `test_results` are invented.
- Removed the explicit `runtime = "nodejs"` export from the CI route because it conflicts with the project's enabled Cache Components; Node.js remains the default runtime.
- Verification passed: `npm run db:setup`, `npm run typecheck`, `npm run lint`, `npm test` (84/84), and `npm run build`. No live CI provider was exercised.

All approved Phase 7 slices (7Aâ€“7G) are now implemented.

## 23. Post-audit update - Phase 7G (2026-12-19)

Phase 7G added local-only AI-assisted drafting with mandatory human approval:
- Added migration `db/migrations/010_ai_drafting.sql` (`ai_test_case_drafts`, `ai_draft_events`). Drafts are separate from `test_cases` and never become active without admin approval.
- Local model configuration accepts only loopback HTTP endpoints (Ollama or an OpenAI-compatible alternate); remote hosts, credentials in URLs and path-bearing base URLs are rejected. No project context is sent to an external service.
- The model receives a snapshot built from real active projects/modules/test cases/steps. The prompt and stored record distinguish verified database facts from AI suggestions and the human request; output parsing is strictly allowlisted.
- Authenticated, scoped users can generate drafts; only admins can approve or reject. Approval transactionally creates a NEW test case and steps, never updates an existing case, and never queues or executes a test.
- Edit, approve and reject are server-authorized; generated/edited/approved/rejected events are recorded in `ai_draft_events` and `activity_log`. `/ai-drafts` shows the facts, suggestions, original model output, edit form, review controls and audit trail.
- Verification passed: `npm run db:setup`, `npm run typecheck`, `npm run lint`, `npm test` (112/112), and `npm run build`. No live local model was exercised in-session; HTTP behaviour is covered by mocked client tests.

Remaining non-Phase-7 gaps are unchanged: runtime-proven Redis/worker execution, Socket.IO live updates, Playwright trace/video auto-ingestion, and production hardening.

## 24. Post-audit update â€” Minimum website gate (2026-12-20)

Added a local-first minimum website baseline:
- Playwright specs under `tests/e2e/` cover smoke (public pages load with expected UI and no console/page errors), internal link/asset integrity, axe WCAG A/AA serious/critical violations, and baseline security headers.
- `next.config.ts` now sends baseline security headers and disables `X-Powered-By`. `allowedDevOrigins` supports the local Playwright dev-server origin.
- Scripts: `test:e2e`, focused `test:e2e:*`, `test:e2e:install`, `audit:prod`, `gate:static`, and `gate:minimum`.
- Verification passed: `npm run typecheck`, `npm run lint`, `npm test` (121/121), `npm run build`, `npm run test:e2e` (14 passed). The gate covers public/no-DB pages only; protected flows need authenticated fixtures.

## 25. Post-audit update â€” Phase 8B repository test runs (2026-12-20)

Added the approved repo-run MVP for trusted internal repositories:
- Migration `012_repo_test_runs.sql` stores each run (`repo_test_runs`) plus four step records (`repo_test_run_steps`): clone, install, Task Management Center minimum gate, and repository tests.
- `lib/repo-runs/git.ts` validates/normalizes HTTPS and SSH GitHub/GitLab-style URLs, enforces server-side host/prefix allowlisting, lists branches via `git ls-remote`, detects the default branch, blocks main/master for testers, allows all branches for admins, and redacts server credentials from errors/logs.
- `lib/queue/repo-runs.ts` enqueues jobs on `testhub-repo-runs`; `worker/run-worker.mjs` clones into `data/workspaces/repo-runs/<id>/`, runs the step pipeline, handles cancel/timeouts, persists step logs/summary/duration, writes a log artifact, and removes the workspace after completion.
- `/repo-runs` provides URL paste â†’ branch discovery â†’ branch selection â†’ start; `/repo-runs/[id]` shows an animated step timeline, statuses/durations, expandable logs, final pass/fail summary, and auto-refresh while active. Reads are scoped (testers see their own runs; admins see all).
- Credentials are server-configured only (`TESTHUB_GIT_HTTP_TOKEN`, optional username, or machine SSH keys), never accepted in the UI. No source upload and no arbitrary UI-supplied commands.
- Verification passed: `npm run db:setup`, `npm run typecheck`, `npm run lint`, `npm test` (139/139), `npm run build`, and `node --check worker/run-worker.mjs`. No live repo clone/run was executed in-session; URL/branch/planner/API authorization logic is covered by tests.
- Docker is not used as an execution sandbox in this MVP; it remains useful for local Postgres/Redis. Container isolation is a future hardening step.

## 26. Post-audit update â€” Phase 8C local folder runs and run report folders (2026-12-24)

Extended repository test runs to support both trusted Git URLs and allowlisted local folders, with per-run browsable report folders:
- Migration `013_local_runs_and_reports.sql` adds `source_type` (`GIT`/`LOCAL`), `local_path`, `report_dir`, `report_generated_at`, parsed test counts, and step `log_storage_path`.
- `worker/local-paths.mjs` (mirrored to `lib/repo-runs/local.ts`) enforces server-configured roots (`TESTHUB_LOCAL_PROJECT_ROOTS`), rejects `..` traversal, symlink escapes, files, and missing paths, and discovers direct project subfolders. No arbitrary path or UI-supplied command is accepted.
- `/repo-runs` form offers Git URL / Local folder modes; local paths are verified server-side via `POST /api/repo-runs/local-projects` before starting. `features/repo-runs/actions.ts` validates source type and records activity.
- Local runs execute the current working tree as-is: no branch switch, no install (install step skipped with reason), source never modified or deleted. CRA test scripts run once with `--watchAll=false` and `CI=true`.
- Every finished run writes `data/reports/runs/<id>/` containing `summary.json`, `report.md`, `steps/*.log`, and copied JUnit/Jest/Vitest/Playwright artifacts. Parsed test counts come only from those artifacts; otherwise **Not available**.
- `/run-reports` lists run reports with scope enforcement; `/repo-runs/[id]` shows the step timeline plus a browsable file list, and `GET /api/repo-runs/[id]/report?file=...` enforces run-level authorization and safe relative paths.
- No Test Hub QA report is auto-created; automated run evidence remains separate from manual/approved QA reports.
- Verification: `npm run db:setup`, `npm run gate:minimum`, and `node --check` on modified worker modules.
- Live worker verification exposed a real SQL bug in `worker/run-worker.mjs` (`updateRepoRun`/`updateRepoStep` generated `${k}=${i + 2}` instead of `${k}=$${i + 2}` for dynamic SET clauses). Fixed and re-verified with a real local-folder run on `E:\office__project\admin-frontend`: step 1 PASSED, step 2 SKIPPED (as-is), step 3 FAILED on the project's real CRA build error, step 4 SKIPPED; `data/reports/runs/<id>/` wrote `summary.json`, `report.md`, and four step logs, and `/run-reports`, `/repo-runs/[id]`, and `/api/repo-runs/[id]/report?file=...` were verified in the browser (including path-traversal rejection). Parsed test counts remain **Not available** when no JUnit/Jest/Vitest/Playwright artifact exists; no pass was fabricated. Live browser verification also caught invalid `<div>`-inside-`<p>` markup in `components/ui/PageHeader.tsx` (hydration error on run detail pages); changed the description wrapper to a `<div>` with identical `.ui-subtitle` styling and re-verified with no console errors.
