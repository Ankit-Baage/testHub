-- Test Hub — Phase 7C: quality gate policies
-- Additive only. Evaluations are computed from real records.

CREATE TABLE IF NOT EXISTS quality_gate_policies (
  id          BIGSERIAL PRIMARY KEY,
  project_id  BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  name        TEXT NOT NULL,
  policy_type TEXT NOT NULL CHECK (policy_type IN (
    'NO_FAILED_MANUAL_EXECUTIONS',
    'LATEST_RUN_COMPLETED',
    'NO_PENDING_REPORT_REVIEWS'
  )),
  is_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
  config      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by  BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quality_gate_policies_project
  ON quality_gate_policies (project_id, is_enabled);
