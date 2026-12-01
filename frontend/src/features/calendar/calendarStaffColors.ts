/** LonSa Plum-Purple-Rose Palette (#9333EA · #A855F7 · #E0409B · #F59E7A · #C084FC). */
export const CALENDAR_STYLIST_COLORS = [
  '#9333EA',
  '#A855F7',
  '#E0409B',
  '#F59E7A',
  '#C084FC',
] as const;

export function calendarStylistColor(stylistIndex: number): string {
  return CALENDAR_STYLIST_COLORS[stylistIndex % CALENDAR_STYLIST_COLORS.length];
}
