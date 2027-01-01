-- Record how each assignment is expected to be completed. Either permits
-- the assignee to choose a local DevQ share or a GitHub Actions result.
ALTER TABLE project_assignments
  ADD COLUMN IF NOT EXISTS execution_mode TEXT NOT NULL DEFAULT 'EITHER',
  ADD COLUMN IF NOT EXISTS branch_name TEXT NOT NULL DEFAULT '';

ALTER TABLE test_assignments
  ADD COLUMN IF NOT EXISTS execution_mode TEXT NOT NULL DEFAULT 'EITHER',
  ADD COLUMN IF NOT EXISTS branch_name TEXT NOT NULL DEFAULT '';

ALTER TABLE testing_assignments
  ADD COLUMN IF NOT EXISTS execution_mode TEXT NOT NULL DEFAULT 'EITHER';

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'project_assignments_execution_mode_check') THEN
    ALTER TABLE project_assignments ADD CONSTRAINT project_assignments_execution_mode_check
      CHECK (execution_mode IN ('LOCAL', 'CI', 'EITHER'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_assignments_execution_mode_check') THEN
    ALTER TABLE test_assignments ADD CONSTRAINT test_assignments_execution_mode_check
      CHECK (execution_mode IN ('LOCAL', 'CI', 'EITHER'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'testing_assignments_execution_mode_check') THEN
    ALTER TABLE testing_assignments ADD CONSTRAINT testing_assignments_execution_mode_check
      CHECK (execution_mode IN ('LOCAL', 'CI', 'EITHER'));
  END IF;
END $$;
