-- DevQ CLI device authorization and shareable local test results.
-- Every submission creates a new test_runs row; duplicate shares are retained.
CREATE TABLE IF NOT EXISTS devq_device_authorizations (
  device_code_hash TEXT PRIMARY KEY,
  user_code_hash TEXT NOT NULL UNIQUE,
  approved_user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','TOKEN_ISSUED','DENIED')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT devq_device_code_hash_length CHECK (length(device_code_hash) = 64),
  CONSTRAINT devq_user_code_hash_length CHECK (length(user_code_hash) = 64)
);

CREATE INDEX IF NOT EXISTS idx_devq_device_authorizations_expiry
  ON devq_device_authorizations (expires_at);

CREATE TABLE IF NOT EXISTS devq_cli_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  CONSTRAINT devq_cli_token_hash_length CHECK (length(token_hash) = 64)
);

CREATE INDEX IF NOT EXISTS idx_devq_cli_tokens_user_active
  ON devq_cli_tokens (user_id, expires_at DESC) WHERE revoked_at IS NULL;
