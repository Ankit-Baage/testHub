-- Test Hub — Phase 6: reports and admin oversight
-- Additive only.

CREATE TABLE IF NOT EXISTS test_reports (
  id                BIGSERIAL PRIMARY KEY,
  project_id        BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  module_id         BIGINT REFERENCES modules(id) ON DELETE RESTRICT,
  author_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title             TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'DRAFT'
                    CHECK (status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'CHANGES_REQUESTED')),
  latest_version_id BIGINT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_reports_project ON test_reports (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_test_reports_author ON test_reports (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_test_reports_status ON test_reports (status, created_at DESC);

CREATE TABLE IF NOT EXISTS test_report_versions (
  id                BIGSERIAL PRIMARY KEY,
  report_id         BIGINT NOT NULL REFERENCES test_reports(id) ON DELETE CASCADE,
  version_number    INTEGER NOT NULL CHECK (version_number > 0),
  created_by        BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title             TEXT NOT NULL,
  summary           TEXT NOT NULL DEFAULT '',
  issues            TEXT NOT NULL DEFAULT '',
  observations      TEXT NOT NULL DEFAULT '',
  recommendation    TEXT NOT NULL DEFAULT '',
  environment_name  TEXT NOT NULL DEFAULT '',
  build_version     TEXT NOT NULL DEFAULT '',
  testing_date      DATE,
  source_scope      TEXT NOT NULL DEFAULT 'MANUAL'
                    CHECK (source_scope IN ('MANUAL', 'AUTOMATED', 'BOTH')),
  total_passed      INTEGER NOT NULL DEFAULT 0 CHECK (total_passed >= 0),
  total_failed      INTEGER NOT NULL DEFAULT 0 CHECK (total_failed >= 0),
  total_blocked     INTEGER NOT NULL DEFAULT 0 CHECK (total_blocked >= 0),
  total_skipped     INTEGER NOT NULL DEFAULT 0 CHECK (total_skipped >= 0),
  submitted_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (report_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_report_versions_report ON test_report_versions (report_id, version_number DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_reports_latest_version_fk') THEN
    ALTER TABLE test_reports
      ADD CONSTRAINT test_reports_latest_version_fk
      FOREIGN KEY (latest_version_id) REFERENCES test_report_versions(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS test_report_manual_executions (
  report_version_id    BIGINT NOT NULL REFERENCES test_report_versions(id) ON DELETE CASCADE,
  manual_execution_id  BIGINT NOT NULL REFERENCES manual_test_executions(id) ON DELETE RESTRICT,
  PRIMARY KEY (report_version_id, manual_execution_id)
);

CREATE TABLE IF NOT EXISTS test_report_runs (
  report_version_id BIGINT NOT NULL REFERENCES test_report_versions(id) ON DELETE CASCADE,
  run_id            BIGINT NOT NULL REFERENCES test_runs(id) ON DELETE RESTRICT,
  PRIMARY KEY (report_version_id, run_id)
);

CREATE TABLE IF NOT EXISTS report_reviews (
  id                BIGSERIAL PRIMARY KEY,
  report_id         BIGINT NOT NULL REFERENCES test_reports(id) ON DELETE CASCADE,
  report_version_id BIGINT NOT NULL REFERENCES test_report_versions(id) ON DELETE CASCADE,
  reviewer_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  decision          TEXT NOT NULL CHECK (decision IN ('APPROVED', 'CHANGES_REQUESTED')),
  comment           TEXT NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_reviews_report ON report_reviews (report_id, created_at DESC);

CREATE TABLE IF NOT EXISTS report_comments (
  id                BIGSERIAL PRIMARY KEY,
  report_id         BIGINT NOT NULL REFERENCES test_reports(id) ON DELETE CASCADE,
  report_version_id BIGINT REFERENCES test_report_versions(id) ON DELETE CASCADE,
  author_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body              TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_comments_report ON report_comments (report_id, created_at ASC);
