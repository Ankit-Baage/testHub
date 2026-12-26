-- Test Hub — Phase 7F: local CI webhooks
-- Additive only. Webhooks create real run records; no test results are inferred.

CREATE TABLE IF NOT EXISTS ci_webhook_configs (
  project_id        BIGINT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  source_name       TEXT NOT NULL,
  allowed_events    TEXT[] NOT NULL DEFAULT ARRAY['RUN_COMPLETED','RUN_FAILED']::text[],
  is_enabled        BOOLEAN NOT NULL DEFAULT TRUE,
  last_received_at  TIMESTAMPTZ,
  last_run_id       BIGINT REFERENCES test_runs(id) ON DELETE SET NULL,
  created_by        BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ci_webhook_configs_events_nonempty CHECK (cardinality(allowed_events) > 0)
);

CREATE TABLE IF NOT EXISTS ci_webhook_events (
  id            BIGSERIAL PRIMARY KEY,
  project_id    BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  external_id   TEXT NOT NULL,
  event         TEXT NOT NULL CHECK (event IN ('RUN_COMPLETED','RUN_FAILED','RUN_CANCELLED')),
  run_id        BIGINT NOT NULL REFERENCES test_runs(id) ON DELETE RESTRICT,
  source_name   TEXT NOT NULL DEFAULT '',
  received_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, external_id, event)
);

CREATE INDEX IF NOT EXISTS idx_ci_webhook_events_project_received
  ON ci_webhook_events (project_id, received_at DESC);
