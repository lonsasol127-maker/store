const SALON_SLUG_KEY = 'lonsa_salon_slug';

export function buildSalonCustomerUrl(orgSlug: string): string {
  const slug = orgSlug.trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  return `${origin}/s/${encodeURIComponent(slug)}`;
}

export function buildSalonStaffUrl(orgSlug: string): string {
  const slug = orgSlug.trim();
  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  return `${origin}/team/${encodeURIComponent(slug)}`;
}

export function rememberSalonSlug(orgSlug: string) {
  try {
    localStorage.setItem(SALON_SLUG_KEY, orgSlug.trim());
  } catch {
    /* private mode */
  }
}

export function getRememberedSalonSlug(): string | null {
  try {
    return localStorage.getItem(SALON_SLUG_KEY);
  } catch {
    return null;
  }
}