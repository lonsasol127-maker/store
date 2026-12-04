export type KpiTint = 'revenue' | 'bookings' | 'noShow' | 'customers';

export type KpiSparkVariant = 'area' | 'bars' | 'waves' | 'line';

const ACCENT: Record<KpiTint, string> = {
  revenue: '#3598CB',
  bookings: '#7B5CFF',
  noShow: '#D13095',
  customers: '#F07B3F',
};

const ACCENT_ALT: Partial<Record<KpiTint, string>> = {};

export function kpiAccentFor(tint: KpiTint, _isDark: boolean): string {
  return ACCENT[tint];
}

export function kpiAccentAltFor(tint: KpiTint, _isDark: boolean): string | undefined {
  return ACCENT_ALT[tint];
}

export function kpiSparkVariant(tint: KpiTint): KpiSparkVariant {
  switch (tint) {
    case 'revenue':
    case 'bookings':
    case 'noShow':
    case 'customers':
      return 'area';
    default:
      return 'area';
  }
}
