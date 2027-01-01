-- Project/module progress remains independent from assigned work departments.
-- These partial indexes support simultaneous department assignments and the
-- project/module/department filters used by the assignment views.
CREATE INDEX IF NOT EXISTS idx_project_assignments_project_phase_active
  ON project_assignments (project_id, phase, assignee_id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_test_assignments_project_module_phase_active
  ON test_assignments (project_id, module_id, phase, assignee_id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_test_assignments_assignee_phase_active
  ON test_assignments (assignee_id, phase, project_id, module_id)
  WHERE is_active = TRUE;
