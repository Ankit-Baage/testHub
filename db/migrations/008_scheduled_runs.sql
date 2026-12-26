-- Test Hub — Phase 7E: local scheduled runs
-- Additive only. Schedules enqueue real runs through the existing allowlisted queue.

CREATE TABLE IF NOT EXISTS scheduled_runs (
  id                BIGSERIAL PRIMARY KEY,
  project_id        BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  name              TEXT NOT NULL,
  command_label     TEXT NOT NULL DEFAULT '',
  command           TEXT NOT NULL,
  working_directory TEXT NOT NULL DEFAULT '',
  environment_name  TEXT NOT NULL DEFAULT '',
  interval_minutes  INTEGER NOT NULL CHECK (interval_minutes IN (15, 30, 60, 180, 720, 1440)),
  is_enabled        BOOLEAN NOT NULL DEFAULT TRUE,
  next_run_at       TIMESTAMPTZ NOT NULL,
  last_run_at       TIMESTAMPTZ,
  last_run_id       BIGINT REFERENCES test_runs(id) ON DELETE SET NULL,
  last_error        TEXT NOT NULL DEFAULT '',
  created_by        BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE test_runs
  ADD COLUMN IF NOT EXISTS scheduled_run_id BIGINT REFERENCES scheduled_runs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_scheduled_runs_due ON scheduled_runs (is_enabled, next_run_at);
CREATE INDEX IF NOT EXISTS idx_scheduled_runs_project ON scheduled_runs (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_test_runs_scheduled_run ON test_runs (scheduled_run_id);
