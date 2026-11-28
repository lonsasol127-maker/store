/** Magenta family only — matches CRM theme (ignores legacy DB blues on calendar). */
export const CALENDAR_STYLIST_COLORS = [
  '#D13095',
  '#BE185D',
  '#F472B6',
  '#9D174D',
  '#C084FC',
] as const;

export function calendarStylistColor(stylistIndex: number): string {
  return CALENDAR_STYLIST_COLORS[stylistIndex % CALENDAR_STYLIST_COLORS.length];
}