-- Retire team accounts without deleting their assignments, reports, or history.
ALTER TABLE users ADD COLUMN IF NOT EXISTS removed_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_users_not_removed
  ON users (id) WHERE removed_at IS NULL;
