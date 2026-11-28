export type FlashBanner = {
  id?: string;
  title: string;
  subtitle: string;
  badgeText: string;
  promoLine: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
};

export type BranchHour = {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function defaultHours(): BranchHour[] {
  return Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    opensAt: '10:00:00',
    closesAt: '20:00:00',
    isClosed: dayOfWeek === 0,
  }));
}

export function rowsToForm(
  rows: {
    day_of_week?: number;
    dayOfWeek?: number;
    opens_at?: string;
    opensAt?: string;
    closes_at?: string;
    closesAt?: string;
    is_closed?: boolean;
    isClosed?: boolean;
  }[],
): BranchHour[] {
  if (!rows?.length) return defaultHours();
  return rows.map((r) => ({
    dayOfWeek: r.day_of_week ?? r.dayOfWeek ?? 0,
    opensAt: r.opens_at ?? r.opensAt ?? '10:00:00',
    closesAt: r.closes_at ?? r.closesAt ?? '20:00:00',
    isClosed: r.is_closed ?? r.isClosed ?? false,
  }));
}