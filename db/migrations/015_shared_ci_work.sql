-- Phase 9: shared organization work visibility and CI run attribution.
-- Additive only. GitHub CI callbacks remain authenticated by the existing
-- server-side webhook secret and project/source allowlist.

ALTER TABLE test_runs
  ADD COLUMN IF NOT EXISTS module_id BIGINT REFERENCES modules(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assignment_id BIGINT REFERENCES test_assignments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS external_source TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS external_run_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS external_actor TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS branch TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS commit_sha TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pull_request_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS report_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS minimum_gate_status TEXT NOT NULL DEFAULT ''
    CHECK (minimum_gate_status IN ('', 'PASSED', 'FAILED', 'SKIPPED')),
  ADD COLUMN IF NOT EXISTS test_suite_status TEXT NOT NULL DEFAULT ''
    CHECK (test_suite_status IN ('', 'PASSED', 'FAILED', 'SKIPPED')),
  ADD COLUMN IF NOT EXISTS tests_total INTEGER,
  ADD COLUMN IF NOT EXISTS tests_passed INTEGER,
  ADD COLUMN IF NOT EXISTS tests_failed INTEGER,
  ADD COLUMN IF NOT EXISTS tests_skipped INTEGER;

CREATE UNIQUE INDEX IF NOT EXISTS uq_test_runs_external_run
  ON test_runs (external_source, external_run_id)
  WHERE external_source <> '' AND external_run_id <> '';

CREATE INDEX IF NOT EXISTS idx_test_runs_assignment_created
  ON test_runs (assignment_id, created_at DESC) WHERE assignment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_test_runs_module_created
  ON test_runs (module_id, created_at DESC) WHERE module_id IS NOT NULL;

ALTER TABLE test_cases
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS published_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_test_cases_published_module
  ON test_cases (module_id, updated_at DESC) WHERE is_published = TRUE AND is_active = TRUE;

ALTER TABLE test_reports
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS published_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_test_reports_published_project
  ON test_reports (project_id, updated_at DESC) WHERE is_published = TRUE;
