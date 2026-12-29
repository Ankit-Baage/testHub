-- Link repository test runs to the module they exercise.
-- Existing runs remain valid and project-wide runs keep a NULL module_id.
ALTER TABLE repo_test_runs
  ADD COLUMN IF NOT EXISTS module_id BIGINT REFERENCES modules(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_repo_test_runs_module_created
  ON repo_test_runs (module_id, created_at DESC)
  WHERE module_id IS NOT NULL;
