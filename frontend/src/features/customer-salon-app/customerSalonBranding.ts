/** Shared header seal for every salon until superadmin sets a custom platform logo. */
export const DEFAULT_GUEST_APP_SEAL = '/brand/guest-app-seal.png';

export function effectiveGuestAppSealUrl(logoUrl?: string | null): string {
  const trimmed = logoUrl?.trim() ?? '';
  return trimmed || DEFAULT_GUEST_APP_SEAL;
}

export function brandWordmarkFromSalonName(name: string): { line1: string; line2: string } {
  const trimmed = name.trim() || 'Salon';
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) {
    return { line1: 'THE', line2: trimmed.toUpperCase().slice(0, 18) };
  }
  return { line1: parts[0].toUpperCase(), line2: parts.slice(1).join(' ').toUpperCase().slice(0, 22) };
}