-- Test Hub — Phase 3: organization, projects and assignments
-- Additive only. Intended for a fresh `testhub` database.
-- Optional relationships are represented with nullable columns instead of
-- native enum types so future phases can extend them with further migrations.

CREATE TABLE IF NOT EXISTS organizations (
  id         BIGSERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL UNIQUE,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organization_members (
  id              BIGSERIAL PRIMARY KEY,
  organization_id BIGINT NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  member_role     TEXT NOT NULL DEFAULT 'member' CHECK (member_role IN ('admin', 'member')),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_organization_members_user_active
  ON organization_members (user_id, organization_id) WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS projects (
  id              BIGSERIAL PRIMARY KEY,
  organization_id BIGINT NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  name            TEXT NOT NULL,
  code            TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'ARCHIVED')),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_by      BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, code)
);

CREATE INDEX IF NOT EXISTS idx_projects_organization_active
  ON projects (organization_id, is_active);

CREATE TABLE IF NOT EXISTS environments (
  id          BIGSERIAL PRIMARY KEY,
  project_id  BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, code)
);

CREATE INDEX IF NOT EXISTS idx_environments_project_active
  ON environments (project_id, is_active);

CREATE TABLE IF NOT EXISTS modules (
  id          BIGSERIAL PRIMARY KEY,
  project_id  BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  name        TEXT NOT NULL,
  code        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, code),
  UNIQUE (id, project_id)
);

CREATE INDEX IF NOT EXISTS idx_modules_project_active
  ON modules (project_id, is_active);

-- Assignment status is shared by project-level and module-level assignments.
-- Values describe workflow state, not execution results.
CREATE TABLE IF NOT EXISTS project_assignments (
  id          BIGSERIAL PRIMARY KEY,
  project_id  BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  assignee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status      TEXT NOT NULL DEFAULT 'NOT_STARTED'
                CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED',
                                  'UNDER_REVIEW', 'APPROVED', 'CHANGES_REQUESTED')),
  due_date    DATE,
  note        TEXT NOT NULL DEFAULT '',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_project_assignment_active
  ON project_assignments (project_id, assignee_id) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_project_assignment_assignee_status
  ON project_assignments (assignee_id, status) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_project_assignment_project_assignee
  ON project_assignments (project_id, assignee_id);

-- Phase 3 supports module-level test assignments. The scope column leaves room
-- for test-case-level assignments in Phase 4 without changing existing rows.
CREATE TABLE IF NOT EXISTS test_assignments (
  id          BIGSERIAL PRIMARY KEY,
  scope       TEXT NOT NULL DEFAULT 'MODULE' CHECK (scope IN ('MODULE')),
  project_id  BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  module_id   BIGINT NOT NULL,
  assignee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  assigned_by BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status      TEXT NOT NULL DEFAULT 'NOT_STARTED'
                CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED',
                                  'UNDER_REVIEW', 'APPROVED', 'CHANGES_REQUESTED')),
  due_date    DATE,
  note        TEXT NOT NULL DEFAULT '',
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (module_id, project_id) REFERENCES modules(id, project_id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_test_assignment_active
  ON test_assignments (module_id, assignee_id) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_test_assignment_assignee_status
  ON test_assignments (assignee_id, status) WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_test_assignment_project_assignee
  ON test_assignments (project_id, assignee_id);

-- One append-only ledger for management actions. Execution results have their
-- own tables in later phases; this log records who changed what and when.
CREATE TABLE IF NOT EXISTS activity_log (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  entity_type TEXT NOT NULL,
  entity_id   BIGINT,
  action      TEXT NOT NULL,
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_log_recent
  ON activity_log (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_log_entity
  ON activity_log (entity_type, entity_id, created_at DESC);
