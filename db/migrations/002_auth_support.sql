-- Test Hub — Phase 2
-- Reserved for the future move from a shared credential to individual
-- passwords. Intentionally NULL for all current accounts: authentication
-- currently verifies the role's credential hash from server environment.

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
