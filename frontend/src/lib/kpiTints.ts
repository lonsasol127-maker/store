export type KpiTint = 'revenue' | 'bookings' | 'noShow' | 'customers';

export type KpiSparkVariant = 'area' | 'bars' | 'waves' | 'line';

const ACCENT: Record<KpiTint, string> = {
  revenue: '#9333EA',
  bookings: '#A855F7',
  noShow: '#E0409B',
  customers: '#F59E7A',
};

const ACCENT_ALT: Partial<Record<KpiTint, string>> = {
  revenue: '#E0409B',
  bookings: '#E0409B',
};

export function kpiAccentFor(tint: KpiTint, isDark: boolean): string {
  if (tint === 'revenue' && isDark) return '#A855F7';
  return ACCENT[tint];
}

export function kpiAccentAltFor(tint: KpiTint, _isDark: boolean): string | undefined {
  return ACCENT_ALT[tint];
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
