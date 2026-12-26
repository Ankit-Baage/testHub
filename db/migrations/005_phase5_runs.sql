-- Test Hub — Phase 5: execution runs / worker foundations
-- Additive only. No fake results.

ALTER TABLE test_runs
  ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS command_label TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS command TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS working_directory TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS environment_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS summary TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS error_summary TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS log_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS cancel_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'test_runs_status_check') THEN
    ALTER TABLE test_runs DROP CONSTRAINT test_runs_status_check;
  END IF;
  ALTER TABLE test_runs
    ADD CONSTRAINT test_runs_status_check
    CHECK (status IN ('PENDING', 'QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'));
END $$;

CREATE TABLE IF NOT EXISTS run_logs (
  id         BIGSERIAL PRIMARY KEY,
  run_id     BIGINT NOT NULL REFERENCES test_runs(id) ON DELETE CASCADE,
  seq        BIGINT NOT NULL,
  level      TEXT NOT NULL DEFAULT 'info',
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (run_id, seq)
);

CREATE INDEX IF NOT EXISTS idx_run_logs_run_seq ON run_logs (run_id, seq);

CREATE TABLE IF NOT EXISTS run_artifacts (
  run_id      BIGINT NOT NULL REFERENCES test_runs(id) ON DELETE CASCADE,
  artifact_id BIGINT NOT NULL REFERENCES artifacts(id) ON DELETE RESTRICT,
  kind        TEXT NOT NULL DEFAULT 'artifact',
  PRIMARY KEY (run_id, artifact_id)
);

CREATE INDEX IF NOT EXISTS idx_test_runs_project_created ON test_runs (project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_test_runs_status ON test_runs (status, created_at DESC);
