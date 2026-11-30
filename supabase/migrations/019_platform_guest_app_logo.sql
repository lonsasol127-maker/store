-- One guest-app logo for all salons; title/wordmark comes from each organization.name on /s/:slug.

CREATE TABLE IF NOT EXISTS platform_guest_app_branding (
  vertical vertical PRIMARY KEY DEFAULT 'SALON',
  logo_url text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES profile(id) ON DELETE SET NULL
);

COMMENT ON TABLE platform_guest_app_branding IS
  'Single Smart Link / PWA seal logo for every salon. Wordmark is derived per org from organization.name.';

INSERT INTO platform_guest_app_branding (vertical, logo_url)
SELECT
  'SALON',
  (
    SELECT logo_url
    FROM org_guest_branding
    WHERE logo_url IS NOT NULL AND TRIM(logo_url) <> ''
    ORDER BY updated_at DESC NULLS LAST
    LIMIT 1
  )
ON CONFLICT (vertical) DO NOTHING;

COMMENT ON COLUMN org_guest_branding.logo_url IS
  'Deprecated: use platform_guest_app_branding. Per-org rows may remain for legacy wordmark overrides only.';