-- Test Hub — Phase 7G: local AI-assisted test case drafting
-- Additive only. AI output is stored as drafts; no test case is created or changed here.

CREATE TABLE IF NOT EXISTS ai_test_case_drafts (
  id                    BIGSERIAL PRIMARY KEY,
  project_id            BIGINT NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
  module_id             BIGINT REFERENCES modules(id) ON DELETE RESTRICT,
  title                 TEXT NOT NULL,
  description           TEXT NOT NULL DEFAULT '',
  preconditions         TEXT NOT NULL DEFAULT '',
  expected_result       TEXT NOT NULL DEFAULT '',
  steps                 JSONB NOT NULL DEFAULT '[]'::jsonb,
  test_type             TEXT NOT NULL DEFAULT 'MANUAL' CHECK (test_type IN ('MANUAL', 'AUTOMATED')),
  priority              TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  severity              TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  status                TEXT NOT NULL DEFAULT 'GENERATED'
                        CHECK (status IN ('GENERATED', 'EDITED', 'APPROVED', 'REJECTED')),
  focus                 TEXT NOT NULL DEFAULT '',
  verified_context      JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_suggestions        JSONB NOT NULL DEFAULT '[]'::jsonb,
  model                 TEXT NOT NULL DEFAULT '',
  prompt_digest         TEXT NOT NULL DEFAULT '',
  created_by            BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  edited_by             BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  edited_at             TIMESTAMPTZ,
  reviewed_by           BIGINT REFERENCES users(id) ON DELETE RESTRICT,
  reviewed_at           TIMESTAMPTZ,
  review_note           TEXT NOT NULL DEFAULT '',
  approved_test_case_id BIGINT REFERENCES test_cases(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_draft_events (
  id         BIGSERIAL PRIMARY KEY,
  draft_id   BIGINT NOT NULL REFERENCES ai_test_case_drafts(id) ON DELETE CASCADE,
  actor_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  action     TEXT NOT NULL CHECK (action IN ('draft.generated', 'draft.edited', 'draft.approved', 'draft.rejected')),
  details    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_drafts_project_status
  ON ai_test_case_drafts (project_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_drafts_creator
  ON ai_test_case_drafts (created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_draft_events_draft
  ON ai_draft_events (draft_id, created_at ASC);
