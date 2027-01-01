-- Give every kind of assignment one globally unique, numeric public ID while
-- preserving the source table IDs used by existing foreign keys and actions.
CREATE TABLE IF NOT EXISTS assignment_registry (
  id BIGSERIAL PRIMARY KEY,
  source_kind TEXT NOT NULL CHECK (source_kind IN ('PROJECT', 'MODULE', 'TESTING', 'DEPARTMENT')),
  source_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (source_kind, source_id)
);

INSERT INTO assignment_registry (source_kind, source_id)
SELECT source_kind, source_id
  FROM (
    SELECT 'PROJECT'::text AS source_kind, id AS source_id FROM project_assignments
    UNION ALL
    SELECT 'MODULE'::text, id FROM test_assignments
    UNION ALL
    SELECT 'TESTING'::text, id FROM testing_assignments
    UNION ALL
    SELECT 'DEPARTMENT'::text, id FROM module_department_assignments
  ) existing_assignments
 ORDER BY source_kind, source_id
ON CONFLICT (source_kind, source_id) DO NOTHING;

CREATE OR REPLACE FUNCTION register_assignment_source() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO assignment_registry (source_kind, source_id)
  VALUES (TG_ARGV[0], NEW.id)
  ON CONFLICT (source_kind, source_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS project_assignment_registry_insert ON project_assignments;
CREATE TRIGGER project_assignment_registry_insert
AFTER INSERT ON project_assignments
FOR EACH ROW EXECUTE FUNCTION register_assignment_source('PROJECT');

DROP TRIGGER IF EXISTS module_assignment_registry_insert ON test_assignments;
CREATE TRIGGER module_assignment_registry_insert
AFTER INSERT ON test_assignments
FOR EACH ROW EXECUTE FUNCTION register_assignment_source('MODULE');

DROP TRIGGER IF EXISTS testing_assignment_registry_insert ON testing_assignments;
CREATE TRIGGER testing_assignment_registry_insert
AFTER INSERT ON testing_assignments
FOR EACH ROW EXECUTE FUNCTION register_assignment_source('TESTING');

DROP TRIGGER IF EXISTS department_assignment_registry_insert ON module_department_assignments;
CREATE TRIGGER department_assignment_registry_insert
AFTER INSERT ON module_department_assignments
FOR EACH ROW EXECUTE FUNCTION register_assignment_source('DEPARTMENT');
