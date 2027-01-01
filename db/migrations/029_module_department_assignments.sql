-- A module can have one independent work item in each department. A row may
-- exist before a person is assigned, so department selection and staffing are
-- separate actions.
CREATE TABLE IF NOT EXISTS module_department_assignments (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  module_id BIGINT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('PLANNING', 'DESIGN', 'FRONTEND', 'BACKEND', 'TESTING')),
  assignee_id BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'NOT_STARTED'
    CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'CHANGES_REQUESTED')),
  due_date DATE,
  note TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (module_id, project_id) REFERENCES modules(id, project_id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_module_department_assignment_active
  ON module_department_assignments (module_id, department)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_module_department_assignment_project
  ON module_department_assignments (project_id, department, module_id)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_module_department_assignment_assignee
  ON module_department_assignments (assignee_id, status, updated_at DESC)
  WHERE is_active = TRUE AND assignee_id IS NOT NULL;
