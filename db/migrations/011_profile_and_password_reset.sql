-- Test Hub — Profile fields & password reset tokens
-- Additive only. Safe to re-run against an existing `testhub` database.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_path TEXT,
  ADD COLUMN IF NOT EXISTS designation TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS year_of_joining INTEGER,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'users_year_of_joining_check'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_year_of_joining_check
      CHECK (
        year_of_joining IS NULL
        OR (year_of_joining >= 1950 AND year_of_joining <= 2100)
      );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_active
  ON password_reset_tokens (user_id, expires_at DESC)
  WHERE used_at IS NULL;
