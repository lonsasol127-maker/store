-- Owner-managed guest categories & subcategories (not Superadmin).
-- Top-level circles: parent_slug IS NULL. Subcategories: parent_slug = parent slug.

ALTER TABLE org_guest_category
  ADD COLUMN IF NOT EXISTS parent_slug text,
  ADD COLUMN IF NOT EXISTS full_label text,
  ADD COLUMN IF NOT EXISTS show_in_guest_header boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_packages_badge boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN org_guest_category.parent_slug IS
  'When set, row is a subcategory; services use guest_category_slug = this row slug.';
COMMENT ON COLUMN org_guest_category.show_in_guest_header IS
  'Owner: show on guest home carousel (usually true for top-level only).';

CREATE INDEX IF NOT EXISTS org_guest_category_parent_idx ON org_guest_category(org_id, parent_slug);