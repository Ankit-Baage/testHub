-- Phase 8C: local folder test runs and per-run report folders.
ALTER TABLE repo_test_runs
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'GIT'
    CHECK (source_type IN ('GIT', 'LOCAL')),
  ADD COLUMN IF NOT EXISTS local_path TEXT,
  ADD COLUMN IF NOT EXISTS report_dir TEXT,
  ADD COLUMN IF NOT EXISTS report_generated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS tests_total INTEGER,
  ADD COLUMN IF NOT EXISTS tests_passed INTEGER,
  ADD COLUMN IF NOT EXISTS tests_failed INTEGER,
  ADD COLUMN IF NOT EXISTS tests_skipped INTEGER,
  ADD COLUMN IF NOT EXISTS test_results_source TEXT NOT NULL DEFAULT '';

ALTER TABLE repo_test_run_steps
  ADD COLUMN IF NOT EXISTS log_storage_path TEXT;

CREATE INDEX IF NOT EXISTS idx_repo_test_runs_source_type_created
  ON repo_test_runs (source_type, created_at DESC);
