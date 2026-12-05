-- Simplify org_role enum to only OWNER and STAFF.
BEGIN;

CREATE TYPE org_role_v2 AS ENUM ('OWNER', 'STAFF');

ALTER TABLE org_member
  ALTER COLUMN role TYPE org_role_v2
  USING (
    CASE
      WHEN role::text = 'OWNER' THEN 'OWNER'::org_role_v2
      ELSE 'STAFF'::org_role_v2
    END
  );

ALTER TABLE staff_invite
  ALTER COLUMN role DROP DEFAULT,
  ALTER COLUMN role TYPE org_role_v2
  USING (
    CASE
      WHEN role::text = 'OWNER' THEN 'OWNER'::org_role_v2
      ELSE 'STAFF'::org_role_v2
    END
  ),
  ALTER COLUMN role SET DEFAULT 'STAFF'::org_role_v2;

ALTER TABLE access_request
  ALTER COLUMN requested_role TYPE org_role_v2
  USING (
    CASE
      WHEN requested_role IS NULL THEN NULL
      WHEN requested_role::text = 'OWNER' THEN 'OWNER'::org_role_v2
      ELSE 'STAFF'::org_role_v2
    END
  );

DROP TYPE org_role;
ALTER TYPE org_role_v2 RENAME TO org_role;

COMMIT;
