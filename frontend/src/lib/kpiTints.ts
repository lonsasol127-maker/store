export type KpiTint = 'revenue' | 'bookings' | 'noShow' | 'customers';

export type KpiSparkVariant = 'area' | 'bars' | 'waves' | 'line';

const LIGHT_ACCENT: Record<KpiTint, string> = {
  revenue: '#D13095',
  bookings: '#F472B6',
  noShow: '#BE185D',
  customers: '#9D174D',
};

const DARK_ACCENT: Record<KpiTint, string> = {
  revenue: '#2563EB',
  bookings: '#BE185D',
  noShow: '#D97706',
  customers: '#0D9488',
};

const DARK_ACCENT_ALT: Partial<Record<KpiTint, string>> = {
  bookings: '#9333EA',
};

export function kpiAccentFor(tint: KpiTint, isDark: boolean): string {
  return isDark ? DARK_ACCENT[tint] : LIGHT_ACCENT[tint];
}

export function kpiAccentAltFor(tint: KpiTint, isDark: boolean): string | undefined {
  if (!isDark) return undefined;
  return DARK_ACCENT_ALT[tint];
}

export function kpiSparkVariant(tint: KpiTint): KpiSparkVariant {
  switch (tint) {
    case 'revenue':
      return 'area';
    case 'bookings':
      return 'waves';
    case 'noShow':
      return 'line';
    case 'customers':
      return 'bars';
    default:
      return 'bars';
  }
}