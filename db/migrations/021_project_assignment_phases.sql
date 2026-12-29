ALTER TABLE project_assignments
  ADD COLUMN IF NOT EXISTS phase TEXT;

UPDATE project_assignments pa
   SET phase = p.phase
  FROM projects p
 WHERE p.id = pa.project_id AND pa.phase IS NULL;

ALTER TABLE project_assignments ALTER COLUMN phase SET DEFAULT 'PLANNING';
ALTER TABLE project_assignments ALTER COLUMN phase SET NOT NULL;

DROP INDEX IF EXISTS uq_project_assignment_active;
CREATE UNIQUE INDEX uq_project_assignment_active
  ON project_assignments (project_id, assignee_id, phase) WHERE is_active = TRUE;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'project_assignments_phase_check') THEN
    ALTER TABLE project_assignments ADD CONSTRAINT project_assignments_phase_check
      CHECK (phase IN ('PLANNING', 'DESIGN', 'PROGRAMMING', 'TESTING', 'COMPLETE'));
  END IF;
END $$;
