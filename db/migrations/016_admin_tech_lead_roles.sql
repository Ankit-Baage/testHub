-- Split organization Admin from the existing Tech Lead account role.
-- Preserve user IDs and all foreign-key history while promoting the current
-- admin-role accounts to Tech Lead; the organization Admin is provisioned
-- separately as super.admin@mobigarage.com.

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users
  ADD CONSTRAINT users_role_check
  CHECK (role IN (
    'admin',
    'tech_lead',
    'frontend_engineer',
    'backend_engineer',
    'tester',
    'designer'
  ));

CREATE TABLE IF NOT EXISTS app_migrations (
  name       TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS team_lead_id BIGINT REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS tech_lead_id BIGINT REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_users_team_lead_active
  ON users (team_lead_id, is_active) WHERE team_lead_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_projects_tech_lead_active
  ON projects (tech_lead_id, is_active) WHERE tech_lead_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM app_migrations
     WHERE name = '016_admin_tech_lead_roles'
  ) THEN
    -- Current admin-role accounts are the existing Tech Lead identities.
    -- Keep their IDs and related work intact; the new organization Admin is
    -- provisioned separately and excluded by email.
    UPDATE users
       SET role = 'tech_lead', updated_at = now()
     WHERE role = 'admin'
       AND lower(email) <> 'super.admin@mobigarage.com';

    UPDATE organization_members om
       SET member_role = 'member', updated_at = now()
      FROM users u
     WHERE om.user_id = u.id AND u.role = 'tech_lead';

    INSERT INTO app_migrations (name)
    VALUES ('016_admin_tech_lead_roles');
  END IF;
END $$;

-- Existing projects remain associated with the Tech Lead who created them.
UPDATE projects p
   SET tech_lead_id = p.created_by
  FROM users u
 WHERE u.id = p.created_by
   AND u.role = 'tech_lead'
   AND p.tech_lead_id IS NULL;
