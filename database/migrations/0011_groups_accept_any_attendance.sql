-- Groups are no longer tied to a single attendance mode: any participant can join any group.
-- The per-enrollment attendance_mode on class_enrollments is kept (it describes the participant).

DROP VIEW group_overview;
DROP TRIGGER groups_integrity ON groups;
ALTER TABLE groups DROP COLUMN attendance_mode;

CREATE OR REPLACE FUNCTION enforce_group_capacity() RETURNS trigger AS $$
DECLARE
  g RECORD;
  used INTEGER;
BEGIN
  IF NEW.group_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.group_id IS NOT DISTINCT FROM OLD.group_id THEN RETURN NEW; END IF;

  SELECT capacity, status INTO g FROM groups WHERE id = NEW.group_id FOR UPDATE;
  IF g.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'Group % is not active', NEW.group_id USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO used FROM class_enrollments WHERE group_id = NEW.group_id AND id <> NEW.id;
  IF used >= g.capacity THEN
    RAISE EXCEPTION 'Group % is full (% of % places used)', NEW.group_id, used, g.capacity USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER class_enrollments_group_capacity ON class_enrollments;
CREATE TRIGGER class_enrollments_group_capacity
  BEFORE INSERT OR UPDATE OF group_id ON class_enrollments
  FOR EACH ROW EXECUTE FUNCTION enforce_group_capacity();

CREATE OR REPLACE FUNCTION enforce_group_integrity() RETURNS trigger AS $$
DECLARE
  used INTEGER;
BEGIN
  SELECT count(*) INTO used FROM class_enrollments WHERE group_id = NEW.id;
  IF NEW.capacity < used THEN
    RAISE EXCEPTION 'Capacity % is below the % members already in group %', NEW.capacity, used, NEW.id USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER groups_integrity
  BEFORE UPDATE OF capacity ON groups
  FOR EACH ROW EXECUTE FUNCTION enforce_group_integrity();

CREATE VIEW group_overview AS
SELECT
  g.id,
  g.class_id,
  c.name AS class_name,
  g.name,
  g.group_number,
  g.capacity,
  g.status,
  g.whatsapp_link,
  g.group_leader_id,
  lp.full_name AS group_leader_name,
  g.created_at,
  count(e.id)::int AS current_members,
  (g.capacity - count(e.id))::int AS available_spaces
FROM groups g
JOIN classes c ON c.id = g.class_id
LEFT JOIN class_enrollments e ON e.group_id = g.id
LEFT JOIN class_enrollments le ON le.id = g.group_leader_id
LEFT JOIN participants lp ON lp.id = le.participant_id
GROUP BY g.id, c.name, lp.full_name;
