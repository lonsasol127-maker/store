/** Cart booking schedule — mirrors the HTML guest cart (IST day + time chips). */

export type GuestCartSchedule = {
  dayOffset: number;
  slot: number;
  staffMemberId: string;
};

export const DEFAULT_GUEST_SCHEDULE: GuestCartSchedule = {
  dayOffset: 1,
  slot: 11.75,
  staffMemberId: '',
};

export type GuestSlotOption = { label: string; value: number };

export const GUEST_SLOT_GROUPS: { label: string; slots: GuestSlotOption[] }[] = [
  {
    label: 'Morning',
    slots: [
      { label: '10:30 am', value: 10.5 },
      { label: '11:45 am', value: 11.75 },
    ],
  },
  {
    label: 'Afternoon',
    slots: [
      { label: '01:30 pm', value: 13.5 },
      { label: '03:15 pm', value: 15.25 },
    ],
  },
  {
    label: 'Evening',
    slots: [
      { label: '05:00 pm', value: 17 },
      { label: '06:45 pm', value: 18.75 },
    ],
  },
];

export function guestDayOptions(count = 6): { label: string; offset: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (i === 0) return { label: 'Today', offset: 0 };
    if (i === 1) return { label: 'Tomorrow', offset: 1 };
    const label = d.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    return { label, offset: i };
  });
}

export function slotLabelForValue(slot: number): string {
  for (const group of GUEST_SLOT_GROUPS) {
    const hit = group.slots.find((s) => Math.abs(s.value - slot) < 0.02);
    if (hit) return hit.label;
  }
  const h = Math.floor(slot);
  const m = Math.round((slot - h) * 60);
  const hh = h % 12 || 12;
  const ampm = h >= 12 ? 'pm' : 'am';
  return m > 0 ? `${hh}:${String(m).padStart(2, '0')} ${ampm}` : `${hh} ${ampm}`;
}

export function dayLabelForOffset(offset: number): string {
  return guestDayOptions(14).find((d) => d.offset === offset)?.label ?? `Day +${offset}`;
}

export function scheduleSummary(schedule: GuestCartSchedule, specialistName?: string): string {
  const day = dayLabelForOffset(schedule.dayOffset);
  const time = slotLabelForValue(schedule.slot);
  const who = specialistName?.trim() || 'Any Specialist';
  return `${day} · ${time} · ${who}`;
}