UPDATE project_assignments SET execution_mode = 'LOCAL' WHERE execution_mode = 'EITHER';
UPDATE test_assignments SET execution_mode = 'LOCAL' WHERE execution_mode = 'EITHER';
UPDATE testing_assignments SET execution_mode = 'LOCAL' WHERE execution_mode = 'EITHER';

ALTER TABLE project_assignments DROP CONSTRAINT IF EXISTS project_assignments_execution_mode_check;
ALTER TABLE test_assignments DROP CONSTRAINT IF EXISTS test_assignments_execution_mode_check;
ALTER TABLE testing_assignments DROP CONSTRAINT IF EXISTS testing_assignments_execution_mode_check;

ALTER TABLE project_assignments ALTER COLUMN execution_mode SET DEFAULT 'LOCAL';
ALTER TABLE test_assignments ALTER COLUMN execution_mode SET DEFAULT 'LOCAL';
ALTER TABLE testing_assignments ALTER COLUMN execution_mode SET DEFAULT 'LOCAL';

ALTER TABLE project_assignments ADD CONSTRAINT project_assignments_execution_mode_check
  CHECK (execution_mode IN ('LOCAL', 'CI'));
ALTER TABLE test_assignments ADD CONSTRAINT test_assignments_execution_mode_check
  CHECK (execution_mode IN ('LOCAL', 'CI'));
ALTER TABLE testing_assignments ADD CONSTRAINT testing_assignments_execution_mode_check
  CHECK (execution_mode IN ('LOCAL', 'CI'));
