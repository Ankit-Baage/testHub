ALTER TABLE test_runs
  ADD COLUMN IF NOT EXISTS project_assignment_id BIGINT
    REFERENCES project_assignments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_test_runs_project_assignment_created
  ON test_runs (project_assignment_id, created_at DESC)
  WHERE project_assignment_id IS NOT NULL;
