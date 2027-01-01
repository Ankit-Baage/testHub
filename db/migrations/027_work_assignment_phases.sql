-- Separate assigned work categories from project/module progress phases.
-- Existing PROGRAMMING assignments are split by the assignee's role.
ALTER TABLE project_assignments DROP CONSTRAINT IF EXISTS project_assignments_phase_check;
UPDATE project_assignments pa
   SET phase = CASE
     WHEN pa.phase = 'PROGRAMMING' AND u.role = 'frontend_engineer' THEN 'FRONTEND'
     WHEN pa.phase = 'PROGRAMMING' AND u.role = 'backend_engineer' THEN 'BACKEND'
     WHEN pa.phase = 'PROGRAMMING' THEN 'PLANNING'
     WHEN pa.phase = 'COMPLETE' THEN 'TESTING'
     ELSE pa.phase
   END
  FROM users u
 WHERE u.id = pa.assignee_id;
ALTER TABLE project_assignments ALTER COLUMN phase SET DEFAULT 'PLANNING';
ALTER TABLE project_assignments ADD CONSTRAINT project_assignments_phase_check
  CHECK (phase IN ('PLANNING', 'DESIGN', 'FRONTEND', 'BACKEND', 'TESTING'));

ALTER TABLE test_assignments DROP CONSTRAINT IF EXISTS test_assignments_phase_check;
ALTER TABLE test_assignments ADD CONSTRAINT test_assignments_phase_check
  CHECK (phase IN ('PLANNING', 'DESIGN', 'FRONTEND', 'BACKEND', 'TESTING'));
