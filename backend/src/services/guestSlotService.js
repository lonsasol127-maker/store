import { istDayBounds, slotToStartsAtIso, startsAtToSlot } from '../lib/formatters.js';
import * as crmModel from '../models/crmModel.js';
import * as guestCatalogModel from '../models/guestCatalogModel.js';

function timeToMinutes(t) {
  const s = String(t ?? '10:00:00');
  const [hh, mm] = s.split(':').map((x) => Number(x) || 0);
  return hh * 60 + mm;
}

function formatSlotLabel(slotDecimal) {
  const h = Math.floor(slotDecimal);
  const m = Math.round((slotDecimal - h) * 60);
  const hh = h % 12 || 12;
  const ampm = h >= 12 ? 'pm' : 'am';
  return m > 0 ? `${hh}:${String(m).padStart(2, '0')} ${ampm}` : `${hh} ${ampm}`;
}

function groupLabel(slotDecimal) {
  if (slotDecimal < 12) return 'Morning';
  if (slotDecimal < 17) return 'Afternoon';
  return 'Evening';
}

function istNowMinutes() {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

function overlaps(aStart, aDurHours, bStart, bDurHours) {
  const a0 = new Date(aStart).getTime();
  const a1 = a0 + aDurHours * 3600 * 1000;
  const b0 = new Date(bStart).getTime();
  const b1 = b0 + bDurHours * 3600 * 1000;
  return a0 < b1 && b0 < a1;
}

export async function getAvailableGuestSlots(orgId, branchId, { dayOffset = 0, durationMinutes = 30, staffMemberId } = {}) {
  const bounds = istDayBounds(dayOffset);
  const dow = bounds.date.getDay();

  const hours = await guestCatalogModel.getBranchHours(branchId, dow);
  if (!hours || hours.is_closed) {
    return { closed: true, groups: [], dayLabel: bounds.date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) };
  }

  const interval = Number(hours.slot_interval_minutes ?? 30);
  const durationHours = durationMinutes / 60;
  const openMin = timeToMinutes(hours.opens_at);
  const closeMin = timeToMinutes(hours.closes_at);

  const from = bounds.from;
  const to = bounds.to;
  let appointments = await crmModel.listAppointmentsForBranch(orgId, branchId, { from, to });
  appointments = (appointments ?? []).filter((a) => a.status !== 'CANCELLED');

  if (staffMemberId) {
    appointments = appointments.filter((a) => a.staff_member_id === staffMemberId);
  }

  const slots = [];
  const nowMin = dayOffset === 0 ? istNowMinutes() : -1;

  for (let m = openMin; m + durationMinutes <= closeMin; m += interval) {
    if (dayOffset === 0 && m <= nowMin) continue;
    const slotDecimal = m / 60;
    const startsAt = slotToStartsAtIso(dayOffset, slotDecimal);
    const taken = appointments.some((a) =>
      overlaps(startsAt, durationHours, a.starts_at, Number(a.duration_hours ?? 0.5)),
    );
    if (taken) continue;
    slots.push({
      label: formatSlotLabel(slotDecimal),
      value: slotDecimal,
      startsAt,
    });
  }

  const byGroup = new Map();
  for (const slot of slots) {
    const g = groupLabel(slot.value);
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(slot);
  }

  const order = ['Morning', 'Afternoon', 'Evening'];
  const groups = order.filter((k) => byGroup.has(k)).map((label) => ({
    label,
    slots: byGroup.get(label),
  }));

  let dayLabel = 'Today';
  if (dayOffset === 1) dayLabel = 'Tomorrow';
  else if (dayOffset > 1) {
    dayLabel = bounds.date.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }

  return { closed: false, groups, dayLabel, defaultSlot: slots[0]?.value ?? null };
}