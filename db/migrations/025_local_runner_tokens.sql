-- Short-lived, assignment-scoped credentials for local test result submissions.
CREATE TABLE IF NOT EXISTS local_runner_tokens (
  token_hash TEXT PRIMARY KEY,
  testing_assignment_id BIGINT NOT NULL REFERENCES testing_assignments(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT local_runner_token_hash_length CHECK (length(token_hash) = 64)
);

CREATE INDEX IF NOT EXISTS idx_local_runner_tokens_assignment_expiry
  ON local_runner_tokens (testing_assignment_id, expires_at DESC);
