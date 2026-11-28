/** @typedef {{ logoUrl?: string | null, wordmarkLine1?: string | null, wordmarkLine2?: string | null }} OrgBrandingSettings */

export function wordmarkFromSalonName(name) {
  const trimmed = String(name ?? '').trim() || 'Salon';
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) {
    return { line1: 'THE', line2: trimmed.toUpperCase().slice(0, 18) };
  }
  return { line1: parts[0].toUpperCase(), line2: parts.slice(1).join(' ').toUpperCase().slice(0, 22) };
}

/**
 * @param {Record<string, unknown> | null | undefined} settings
 * @param {string} orgName
 */
export function guestBrandingFromOrg(settings, orgName) {
  const raw = settings?.branding;
  const branding = raw && typeof raw === 'object' ? /** @type {OrgBrandingSettings} */ (raw) : {};
  const fallback = wordmarkFromSalonName(orgName);
  const logoUrl = typeof branding.logoUrl === 'string' && branding.logoUrl.trim() ? branding.logoUrl.trim() : null;
  const line1 =
    typeof branding.wordmarkLine1 === 'string' && branding.wordmarkLine1.trim()
      ? branding.wordmarkLine1.trim().toUpperCase()
      : fallback.line1;
  const line2 =
    typeof branding.wordmarkLine2 === 'string' && branding.wordmarkLine2.trim()
      ? branding.wordmarkLine2.trim().toUpperCase()
      : fallback.line2;

  return { logoUrl, wordmarkLine1: line1, wordmarkLine2: line2 };
}