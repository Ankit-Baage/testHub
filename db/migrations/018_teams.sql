CREATE TABLE IF NOT EXISTS teams (
  id           BIGSERIAL PRIMARY KEY,
  name         TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  tech_lead_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  created_by   BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teams_active_lead
  ON teams (tech_lead_id) WHERE is_active = TRUE;
