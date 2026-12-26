-- Phase 9: project source fields and explicit project linkage for repo/local test runs.
-- Additive only. Projects may hold a trusted Git URL or an allowlisted local folder path.

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS source_type TEXT
    CHECK (source_type IN ('GIT', 'LOCAL')),
  ADD COLUMN IF NOT EXISTS source_location TEXT;

ALTER TABLE repo_test_runs
  ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES projects(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_repo_test_runs_project_created
  ON repo_test_runs (project_id, created_at DESC);

-- Backfill links for any runs created before project_id existed, using normalized
-- source locations. Neither side is modified on a mismatch.
UPDATE repo_test_runs r
   SET project_id = p.id
  FROM projects p
 WHERE r.project_id IS NULL
   AND p.source_type = r.source_type
   AND lower(regexp_replace(r.repo_url, '[/\\]+$', '')) = lower(regexp_replace(p.source_location, '[/\\]+$', ''));
