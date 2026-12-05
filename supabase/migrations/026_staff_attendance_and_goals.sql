-- Daily staff attendance, shift check-in/out, leave requests, and per-staff commission goals.

ALTER TABLE org_member
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,4) NOT NULL DEFAULT 0.30,
  ADD COLUMN IF NOT EXISTS monthly_commission_goal numeric(10,2) NOT NULL DEFAULT 50000;

CREATE TABLE IF NOT EXISTS staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branch(id) ON DELETE SET NULL,
  staff_member_id uuid NOT NULL REFERENCES org_member(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  status text NOT NULL DEFAULT 'PRESENT',
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_member_id, work_date)
);

CREATE INDEX IF NOT EXISTS staff_attendance_org_date_idx
  ON staff_attendance (org_id, work_date DESC);

COMMENT ON TABLE staff_attendance IS
  'Daily staff check-in/check-out and leave status used for availability and payroll attendance.';
