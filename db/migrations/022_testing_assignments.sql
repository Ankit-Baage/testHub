-- Dedicated testing work, separate from design and development assignments.
CREATE TABLE IF NOT EXISTS testing_assignments (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  module_id BIGINT,
  scope TEXT NOT NULL CHECK (scope IN ('PROJECT', 'MODULE')),
  tester_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  test_types TEXT[] NOT NULL CHECK (
    cardinality(test_types) > 0 AND
    test_types <@ ARRAY['UNIT','INTEGRATION','SYSTEM_E2E','ACCEPTANCE','REGRESSION','SMOKE','PERFORMANCE','SECURITY','USABILITY_ACCESSIBILITY','COMPATIBILITY']::text[]
  ),
  instructions TEXT NOT NULL DEFAULT '',
  branch_name TEXT NOT NULL DEFAULT '',
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED','IN_PROGRESS','UNDER_REVIEW','CHANGES_REQUESTED','APPROVED')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT testing_assignments_scope_target CHECK (
    (scope = 'PROJECT' AND module_id IS NULL) OR (scope = 'MODULE' AND module_id IS NOT NULL)
  ),
  CONSTRAINT testing_assignments_module_project_fk
    FOREIGN KEY (module_id, project_id) REFERENCES modules(id, project_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_testing_assignments_tester_status
  ON testing_assignments (tester_id, status, updated_at DESC) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_testing_assignments_project_status
  ON testing_assignments (project_id, status, updated_at DESC) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS testing_assignment_submissions (
  id BIGSERIAL PRIMARY KEY,
  assignment_id BIGINT NOT NULL REFERENCES testing_assignments(id) ON DELETE RESTRICT,
  submitted_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  summary TEXT NOT NULL,
  findings TEXT NOT NULL DEFAULT '',
  report_url TEXT NOT NULL DEFAULT '',
  branch TEXT NOT NULL DEFAULT '',
  commit_sha TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_testing_submissions_assignment
  ON testing_assignment_submissions (assignment_id, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS testing_assignment_reviews (
  id BIGSERIAL PRIMARY KEY,
  assignment_id BIGINT NOT NULL REFERENCES testing_assignments(id) ON DELETE RESTRICT,
  reviewed_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  decision TEXT NOT NULL CHECK (decision IN ('APPROVED','CHANGES_REQUESTED')),
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_testing_reviews_assignment
  ON testing_assignment_reviews (assignment_id, created_at DESC, id DESC);

ALTER TABLE test_runs
  ADD COLUMN IF NOT EXISTS testing_assignment_id BIGINT REFERENCES testing_assignments(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_test_runs_testing_assignment
  ON test_runs (testing_assignment_id, created_at DESC) WHERE testing_assignment_id IS NOT NULL;
