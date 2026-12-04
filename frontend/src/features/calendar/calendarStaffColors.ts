/** LonSa Sky-Violet-Magenta Palette (#3598CB · #7B5CFF · #D13095 · #FF8A4C · #5FB6E3). */
export const CALENDAR_STYLIST_COLORS = [
  '#3598CB',
  '#7B5CFF',
  '#D13095',
  '#FF8A4C',
  '#5FB6E3',
] as const;

export function calendarStylistColor(stylistIndex: number): string {
  return CALENDAR_STYLIST_COLORS[stylistIndex % CALENDAR_STYLIST_COLORS.length];
}
