-- Test Hub — Phase 1 foundation schema
-- Additive only. Intended for a fresh `testhub` database.
-- Role values use the application's canonical names: admin, tester.

CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'tester' CHECK (role IN ('admin', 'tester')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
