ALTER TABLE testing_assignment_submissions
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS published_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_testing_submissions_published
  ON testing_assignment_submissions (created_at DESC, id DESC)
  WHERE is_published = TRUE;
