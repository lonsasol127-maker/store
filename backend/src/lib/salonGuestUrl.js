import { LONSA_PUBLIC_ORIGIN } from '@lon-crm/shared';

/** Customer Smart Link — book again, login, view visits. */
export function buildSalonGuestUrl(orgSlug) {
  const slug = String(orgSlug ?? '').trim() || 'default';
  return `${LONSA_PUBLIC_ORIGIN.replace(/\/$/, '')}/s/${encodeURIComponent(slug)}`;
}