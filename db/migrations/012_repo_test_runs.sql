-- Phase 8B: repo test runs (clone + minimum gate + repo tests). Local-first.
CREATE TABLE IF NOT EXISTS repo_test_runs (
  id BIGSERIAL PRIMARY KEY,
  requested_by BIGINT NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL DEFAULT 'git',
  repo_url TEXT NOT NULL,
  repo_url_display TEXT NOT NULL,
  branch TEXT NOT NULL,
  default_branch TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'QUEUED'
    CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED')),
  summary TEXT NOT NULL DEFAULT '',
  error_summary TEXT NOT NULL DEFAULT '',
  workspace_path TEXT NOT NULL DEFAULT '',
  log_storage_path TEXT,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  cancel_requested_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  total_duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_repo_test_runs_requested_by_created
  ON repo_test_runs (requested_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repo_test_runs_status
  ON repo_test_runs (status, created_at DESC);

CREATE TABLE IF NOT EXISTS repo_test_run_steps (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL REFERENCES repo_test_runs(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL,
  key TEXT NOT NULL,
  label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'RUNNING', 'PASSED', 'FAILED', 'SKIPPED', 'CANCELLED')),
  summary TEXT NOT NULL DEFAULT '',
  skip_reason TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  duration_ms INTEGER,
  log_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (run_id, step_order)
);

CREATE INDEX IF NOT EXISTS idx_repo_test_run_steps_run_order
  ON repo_test_run_steps (run_id, step_order);
