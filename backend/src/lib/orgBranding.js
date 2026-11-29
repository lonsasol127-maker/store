/** @typedef {{ logoUrl?: string | null, wordmarkLine1?: string | null, wordmarkLine2?: string | null }} OrgBrandingSettings */

/** Same seal on every /s/:slug when platform table has no custom URL yet. */
export const DEFAULT_GUEST_APP_SEAL = '/brand/guest-app-seal.png';

export function effectivePlatformGuestLogoUrl(platformLogoUrl) {
  const trimmed = typeof platformLogoUrl === 'string' ? platformLogoUrl.trim() : '';
  return trimmed || DEFAULT_GUEST_APP_SEAL;
}

export function wordmarkFromSalonName(name) {
  const trimmed = String(name ?? '').trim() || 'Salon';
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) {
    return { line1: 'THE', line2: trimmed.toUpperCase().slice(0, 18) };
  }
  return { line1: parts[0].toUpperCase(), line2: parts.slice(1).join(' ').toUpperCase().slice(0, 22) };
}

/**
 * @param {{ logo_url?: string | null, wordmark_line1?: string | null, wordmark_line2?: string | null } | null | undefined} row
 */
export function guestBrandingFromTableRow(row) {
  if (!row) return null;
  const logoUrl =
    typeof row.logo_url === 'string' && row.logo_url.trim() ? row.logo_url.trim() : null;
  const wordmarkLine1 =
    typeof row.wordmark_line1 === 'string' && row.wordmark_line1.trim()
      ? row.wordmark_line1.trim()
      : null;
  const wordmarkLine2 =
    typeof row.wordmark_line2 === 'string' && row.wordmark_line2.trim()
      ? row.wordmark_line2.trim()
      : null;
  if (!logoUrl && !wordmarkLine1 && !wordmarkLine2) return null;
  return { logoUrl, wordmarkLine1, wordmarkLine2 };
}

/**
 * @param {Record<string, unknown> | null | undefined} settings
 * @param {string} orgName
 */
export function guestBrandingFromOrg(settings, orgName) {
  const raw = settings?.branding;
  const branding = raw && typeof raw === 'object' ? /** @type {OrgBrandingSettings} */ (raw) : {};
  return resolveGuestBrandingDisplay(
    {
      logoUrl:
        typeof branding.logoUrl === 'string' && branding.logoUrl.trim() ? branding.logoUrl.trim() : null,
      wordmarkLine1:
        typeof branding.wordmarkLine1 === 'string' && branding.wordmarkLine1.trim()
          ? branding.wordmarkLine1.trim()
          : null,
      wordmarkLine2:
        typeof branding.wordmarkLine2 === 'string' && branding.wordmarkLine2.trim()
          ? branding.wordmarkLine2.trim()
          : null,
    },
    orgName,
  );
}

/**
 * Prefer org_guest_branding row; fall back to legacy settings.branding fields.
 * @param {{ logoUrl?: string | null, wordmarkLine1?: string | null, wordmarkLine2?: string | null } | null} fromTable
 * @param {string} orgName
 * @param {Record<string, unknown> | null | undefined} [settings]
 */
export function resolveGuestBranding(fromTable, orgName, settings) {
  if (fromTable) {
    return resolveGuestBrandingDisplay(fromTable, orgName);
  }
  return guestBrandingFromOrg(settings, orgName);
}

function resolveGuestBrandingDisplay(partial, orgName) {
  const fallback = wordmarkFromSalonName(orgName);
  const logoUrl = partial.logoUrl ?? null;
  const line1 = partial.wordmarkLine1?.trim()
    ? partial.wordmarkLine1.trim().toUpperCase()
    : fallback.line1;
  const line2 = partial.wordmarkLine2?.trim()
    ? partial.wordmarkLine2.trim().toUpperCase()
    : fallback.line2;
  return { logoUrl, wordmarkLine1: line1, wordmarkLine2: line2 };
}

/** Guest Smart Link: shared platform logo + wordmark from org name only. */
export function resolveGuestBrandingForApp(orgName, platformLogoUrl) {
  return resolveGuestBrandingDisplay(
    { logoUrl: effectivePlatformGuestLogoUrl(platformLogoUrl), wordmarkLine1: null, wordmarkLine2: null },
    orgName,
  );
}