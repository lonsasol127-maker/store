-- Staff ID + PIN authentication support (no email/password required for staff).

ALTER TABLE org_member
  ADD COLUMN IF NOT EXISTS staff_code text,
  ADD COLUMN IF NOT EXISTS pin_hash text;

CREATE UNIQUE INDEX IF NOT EXISTS org_member_org_staff_code_uidx
  ON org_member (org_id, lower(staff_code))
  WHERE staff_code IS NOT NULL;
