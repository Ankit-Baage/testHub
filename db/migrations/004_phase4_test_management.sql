-- Test Hub — Phase 4: test management foundations
-- Additive only. No automated execution worker is implemented in this phase.
-- Manual and automated records are distinguished by explicit fields/tables.

CREATE TABLE IF NOT EXISTS test_suites (
  id          BIGSERIAL PRIMARY KEY,
  project_id  BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by  BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, name)
);

CREATE INDEX IF NOT EXISTS idx_test_suites_project_active
  ON test_suites (project_id, is_active);

CREATE TABLE IF NOT EXISTS test_cases (
  id              BIGSERIAL PRIMARY KEY,
  project_id      BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  module_id       BIGINT NOT NULL,
  suite_id        BIGINT REFERENCES test_suites(id) ON DELETE RESTRICT,
  title           TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  preconditions   TEXT NOT NULL DEFAULT '',
  expected_result TEXT NOT NULL DEFAULT '',
  test_type       TEXT NOT NULL CHECK (test_type IN ('MANUAL', 'AUTOMATED')),
  priority        TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  severity        TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  status          TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('DRAFT', 'ACTIVE', 'ARCHIVED')),
  approval_status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (approval_status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
  created_by      BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  owner_id        BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (module_id, project_id) REFERENCES modules(id, project_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_test_cases_project_active
  ON test_cases (project_id, is_active);
CREATE INDEX IF NOT EXISTS idx_test_cases_module_active
  ON test_cases (module_id, is_active);
CREATE INDEX IF NOT EXISTS idx_test_cases_suite
  ON test_cases (suite_id);

CREATE TABLE IF NOT EXISTS test_steps (
  id              BIGSERIAL PRIMARY KEY,
  test_case_id    BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
  step_order      INTEGER NOT NULL CHECK (step_order > 0),
  action          TEXT NOT NULL,
  expected_result TEXT NOT NULL DEFAULT '',
  UNIQUE (test_case_id, step_order)
);

CREATE TABLE IF NOT EXISTS test_case_tags (
  test_case_id BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
  tag          TEXT NOT NULL,
  PRIMARY KEY (test_case_id, tag)
);

CREATE TABLE IF NOT EXISTS artifacts (
  id            BIGSERIAL PRIMARY KEY,
  storage_path  TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type     TEXT NOT NULL,
  size_bytes    BIGINT NOT NULL CHECK (size_bytes >= 0),
  uploaded_by   BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS manual_test_executions (
  id              BIGSERIAL PRIMARY KEY,
  test_case_id    BIGINT NOT NULL REFERENCES test_cases(id) ON DELETE RESTRICT,
  project_id      BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  module_id       BIGINT NOT NULL REFERENCES modules(id) ON DELETE RESTRICT,
  tester_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status          TEXT NOT NULL CHECK (status IN ('DRAFT', 'PASS', 'FAIL', 'BLOCKED', 'SKIPPED')),
  expected_result TEXT NOT NULL DEFAULT '',
  actual_result   TEXT NOT NULL DEFAULT '',
  comments        TEXT NOT NULL DEFAULT '',
  is_final        BOOLEAN NOT NULL DEFAULT FALSE,
  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_manual_exec_case
  ON manual_test_executions (test_case_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_manual_exec_tester
  ON manual_test_executions (tester_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_manual_exec_project
  ON manual_test_executions (project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS manual_execution_artifacts (
  manual_execution_id BIGINT NOT NULL REFERENCES manual_test_executions(id) ON DELETE CASCADE,
  artifact_id         BIGINT NOT NULL REFERENCES artifacts(id) ON DELETE RESTRICT,
  PRIMARY KEY (manual_execution_id, artifact_id)
);

-- Future automated execution storage. No worker writes these in Phase 4.
CREATE TABLE IF NOT EXISTS test_runs (
  id           BIGSERIAL PRIMARY KEY,
  project_id   BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  source       TEXT NOT NULL DEFAULT 'AUTOMATED' CHECK (source IN ('AUTOMATED')),
  status       TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  trigger      TEXT NOT NULL DEFAULT 'MANUAL',
  triggered_by BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  started_at   TIMESTAMPTZ,
  finished_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS test_results (
  id              BIGSERIAL PRIMARY KEY,
  run_id          BIGINT NOT NULL REFERENCES test_runs(id) ON DELETE CASCADE,
  test_case_id    BIGINT REFERENCES test_cases(id) ON DELETE RESTRICT,
  source          TEXT NOT NULL DEFAULT 'AUTOMATED' CHECK (source IN ('AUTOMATED')),
  status          TEXT NOT NULL CHECK (status IN ('PASS', 'FAIL', 'BLOCKED', 'SKIPPED', 'ERROR')),
  actual_result   TEXT NOT NULL DEFAULT '',
  error_message   TEXT NOT NULL DEFAULT '',
  started_at      TIMESTAMPTZ,
  finished_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS test_attempts (
  id          BIGSERIAL PRIMARY KEY,
  result_id   BIGINT NOT NULL REFERENCES test_results(id) ON DELETE CASCADE,
  attempt_no  INTEGER NOT NULL CHECK (attempt_no > 0),
  status      TEXT NOT NULL CHECK (status IN ('PASS', 'FAIL', 'BLOCKED', 'SKIPPED', 'ERROR')),
  started_at  TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (result_id, attempt_no)
);
