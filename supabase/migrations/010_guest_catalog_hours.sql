-- Guest Smart Link: platform category templates, org overrides, branch hours, service images.
-- Run after 001–009. Superadmin seeds platform rows; owners map services & hours per branch.

-- ── 1) Platform (Superadmin): header category templates for SALON vertical ──
-- These drive the home carousel (Makeup, Packages, Nails, Facial, …) and default icons.
CREATE TABLE IF NOT EXISTS platform_salon_category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  vertical vertical NOT NULL DEFAULT 'SALON',
  label text NOT NULL,
  full_label text,
  sort_order int NOT NULL DEFAULT 0,
  is_packages_badge boolean NOT NULL DEFAULT false,
  show_in_guest_header boolean NOT NULL DEFAULT true,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (vertical, slug)
);

COMMENT ON TABLE platform_salon_category IS
  'Superadmin: default guest-app category circles + labels. image_url = Supabase Storage (platform bucket).';

-- ── 2) Org (Owner/Manager): enable categories, optional image override, map to POS ──
CREATE TABLE IF NOT EXISTS org_guest_category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  platform_category_id uuid REFERENCES platform_salon_category(id) ON DELETE SET NULL,
  slug text NOT NULL,
  label text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_visible boolean NOT NULL DEFAULT true,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, slug)
);

CREATE INDEX IF NOT EXISTS org_guest_category_org_idx ON org_guest_category(org_id);

COMMENT ON TABLE org_guest_category IS
  'Per-salon guest categories. image_url overrides platform; null = use platform_salon_category.image_url.';

-- Link POS services to guest category (sheet when guest taps a circle).
ALTER TABLE catalog_item
  ADD COLUMN IF NOT EXISTS guest_category_slug text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS duration_minutes int;

COMMENT ON COLUMN catalog_item.guest_category_slug IS
  'Matches org_guest_category.slug (e.g. pedicure). Guest sheet lists services with this slug.';
COMMENT ON COLUMN catalog_item.image_url IS
  'Service card thumbnail; owner uploads. Overrides category image on that row only.';

-- Optional backfill: copy duration_hours → duration_minutes where missing
UPDATE catalog_item
SET duration_minutes = GREATEST(15, ROUND(COALESCE(duration_hours, 0.5) * 60))
WHERE duration_minutes IS NULL AND item_type = 'SERVICE';

-- ── 3) Branch hours Mon–Sun → API generates 30‑min slots (not stored in DB) ──
CREATE TABLE IF NOT EXISTS branch_operating_hours (
  branch_id uuid NOT NULL REFERENCES branch(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  opens_at time NOT NULL,
  closes_at time NOT NULL,
  is_closed boolean NOT NULL DEFAULT false,
  slot_interval_minutes smallint NOT NULL DEFAULT 30,
  PRIMARY KEY (branch_id, day_of_week)
);

COMMENT ON TABLE branch_operating_hours IS
  'day_of_week: 0=Sunday … 6=Saturday (JS Date.getDay()). Guest API emits slots every slot_interval_minutes.';

COMMENT ON COLUMN branch_operating_hours.slot_interval_minutes IS
  'Usually 30. Slots from opens_at up to closes_at minus service duration.';

-- Default Mon–Sat 10:00–20:00, Sun closed for existing branches (idempotent per branch/day)
INSERT INTO branch_operating_hours (branch_id, day_of_week, opens_at, closes_at, is_closed)
SELECT b.id, d.dow,
  CASE WHEN d.dow = 0 THEN '00:00'::time ELSE '10:00'::time END,
  CASE WHEN d.dow = 0 THEN '00:00'::time ELSE '20:00'::time END,
  d.dow = 0
FROM branch b
CROSS JOIN (SELECT generate_series(0, 6) AS dow) d
ON CONFLICT (branch_id, day_of_week) DO NOTHING;

-- ── 4) Seed platform header categories (Superadmin can edit URLs in DB / future UI) ──
INSERT INTO platform_salon_category (slug, label, full_label, sort_order, is_packages_badge, show_in_guest_header)
VALUES
  ('makeup', 'Makeup', 'Makeup & Styling', 10, false, true),
  ('packages', 'Packages', 'Beauty Packages', 20, true, true),
  ('nails', 'Nails', 'Nails', 30, false, true),
  ('facial', 'Facial', 'Facial', 40, false, true),
  ('korean-facial', 'Korean Facial', 'Korean Facial', 50, false, false),
  ('hydra-facial', 'Hydra Facial', 'Hydra Facial', 60, false, false),
  ('waxing', 'Waxing', 'Waxing', 70, false, false),
  ('massage', 'Massage', 'Massage', 80, false, false),
  ('threading', 'Threading', 'Threading & Face Wax', 90, false, false),
  ('pedicure', 'Pedicure', 'Pedicure', 100, false, false),
  ('manicure', 'Manicure', 'Manicure', 110, false, false),
  ('hair-colour', 'Hair Colour', 'Hair Colour Application', 120, false, false)
ON CONFLICT (vertical, slug) DO NOTHING;

-- ── 5) Owner: hero / flash-sale slides on guest home ──
CREATE TABLE IF NOT EXISTS org_guest_flash_banner (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organization(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  subtitle text,
  badge_text text,
  promo_line text,
  image_url text,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS org_guest_flash_banner_org_idx ON org_guest_flash_banner(org_id, sort_order);

COMMENT ON TABLE org_guest_flash_banner IS
  'Owner-configured guest home hero / flash-sale carousel (replaces static HTML hero slides).';