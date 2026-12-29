-- Track the project's overall phase and each module's independent workflow stage.
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT 'PLANNING';

ALTER TABLE modules
  ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT 'PLANNING';

ALTER TABLE test_assignments
  ADD COLUMN IF NOT EXISTS phase TEXT NOT NULL DEFAULT 'TESTING';

UPDATE test_assignments ta
   SET phase = CASE u.role
     WHEN 'designer' THEN 'DESIGN'
     WHEN 'frontend_engineer' THEN 'FRONTEND'
     WHEN 'backend_engineer' THEN 'BACKEND'
     ELSE 'TESTING'
   END
  FROM users u
 WHERE u.id = ta.assignee_id;

DROP INDEX IF EXISTS uq_test_assignment_active;
CREATE UNIQUE INDEX uq_test_assignment_active
  ON test_assignments (module_id, assignee_id, phase) WHERE is_active = TRUE;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projects_phase_check') THEN
    ALTER TABLE projects ADD CONSTRAINT projects_phase_check
      CHECK (phase IN ('PLANNING', 'DESIGN', 'PROGRAMMING', 'TESTING', 'COMPLETE'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'modules_phase_check') THEN
    ALTER TABLE modules ADD CONSTRAINT modules_phase_check
      CHECK (phase IN ('PLANNING', 'DESIGN', 'PROGRAMMING', 'TESTING', 'COMPLETE'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_assignments_phase_check') THEN
    ALTER TABLE test_assignments ADD CONSTRAINT test_assignments_phase_check
      CHECK (phase IN ('DESIGN', 'FRONTEND', 'BACKEND', 'TESTING'));
  END IF;
END $$;
