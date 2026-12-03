-- Add Men / Women / Unisex (ALL) audience support to platform categories and service suggestions.

ALTER TABLE platform_salon_category
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'ALL';

ALTER TABLE platform_service_suggestion
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'ALL';

COMMENT ON COLUMN platform_salon_category.audience IS
  'Target audience for this category: ALL (unisex), WOMEN, or MEN.';

COMMENT ON COLUMN platform_service_suggestion.audience IS
  'Target audience for this suggested service: ALL (unisex), WOMEN, or MEN.';
