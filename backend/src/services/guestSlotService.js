import { istDayBounds, slotToStartsAtIso, startsAtToSlot } from '../lib/formatters.js';
import * as crmModel from '../models/crmModel.js';
import * as guestCatalogModel from '../models/guestCatalogModel.js';
import * as staffAttendanceModel from '../models/staffAttendanceModel.js';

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

export function overlaps(aStart, aDurHours, bStart, bDurHours) {
  const a0 = new Date(aStart).getTime();
  const a1 = a0 + aDurHours * 3600 * 1000;
  const b0 = new Date(bStart).getTime();
  const b1 = b0 + bDurHours * 3600 * 1000;
  return a0 < b1 && b0 < a1;
}

export async function listActiveAppointmentsForDay(orgId, branchId, dayOffset) {
  const bounds = istDayBounds(dayOffset);
  const rows = await crmModel.listAppointmentsForBranch(orgId, branchId, {
    from: bounds.from,
    to: bounds.to,
  });
  return (rows ?? []).filter((a) => a.status !== 'CANCELLED');
}

async function listBookableStaffIds(orgId, dayOffset = 0) {
  const staff = await crmModel.listStaffForOrg(orgId);
  const workDate = staffAttendanceModel.istDateString(dayOffset);
  const attMap = await staffAttendanceModel.getAttendanceMapForDate(orgId, workDate);
  const available = staff.filter((s) => {
    const row = attMap.get(s.id);
    if (!row) return true;
    const st = String(row.status ?? '').toUpperCase();
    return st !== 'LEAVE_APPROVED' && st !== 'ABSENT' && st !== 'CHECKED_OUT';
  });
  const ids = (available.length ? available : staff).map((s) => s.id).filter(Boolean);
  if (ids.length) return ids;
  const owner = await crmModel.getOwnerMemberIdForOrg(orgId);
  return owner ? [owner] : [];
}

function staffIsFreeForBlock(appointments, staffId, startsAt, durationHours) {
  return !appointments.some(
    (a) =>
      a.staff_member_id === staffId &&
      overlaps(startsAt, durationHours, a.starts_at, Number(a.duration_hours ?? 0.5)),
  );
}

/**
 * Guest "Any specialist" → first stylist free for the whole visit block.
 * Named specialist → must be free or 409.
 */
export async function resolveStaffForGuestBooking(
  orgId,
  branchId,
  { staffMemberId, dayOffset, slotDecimal, durationHours },
) {
  const ids = await listBookableStaffIds(orgId, dayOffset);
  if (!ids.length) {
    const err = new Error('No stylist available — add staff in CRM first');
    err.status = 400;
    throw err;
  }

  const startsAt = slotToStartsAtIso(dayOffset, slotDecimal);
  const appointments = await listActiveAppointmentsForDay(orgId, branchId, dayOffset);
  const preferred = String(staffMemberId ?? '').trim();

  if (preferred) {
    if (!ids.includes(preferred)) {
      const err = new Error('That specialist is not available at this salon');
      err.status = 400;
      throw err;
    }
    if (!staffIsFreeForBlock(appointments, preferred, startsAt, durationHours)) {
      const err = new Error(
        'That time is no longer free for the stylist you chose — pick another slot or specialist',
      );
      err.status = 409;
      throw err;
    }
    return preferred;
  }

  for (const id of ids) {
    if (staffIsFreeForBlock(appointments, id, startsAt, durationHours)) return id;
  }

  const err = new Error('No specialist is free at this time — choose another slot');
  err.status = 409;
  throw err;
}

/** Owner calendar — block double-booking the same stylist. */
export async function assertStaffSlotAvailable(
  orgId,
  branchId,
  staffMemberId,
  { dayOffset, startHour, durationHours, excludeAppointmentId },
) {
  const startsAt =
    typeof startHour === 'string' && startHour.includes('T')
      ? startHour
      : slotToStartsAtIso(Number(dayOffset ?? 0), Number(startHour ?? 10));
  const appointments = await listActiveAppointmentsForDay(orgId, branchId, dayOffset ?? 0);
  const filtered = excludeAppointmentId
    ? appointments.filter((a) => a.id !== excludeAppointmentId)
    : appointments;
  if (!staffIsFreeForBlock(filtered, staffMemberId, startsAt, durationHours)) {
    const err = new Error('This stylist already has an appointment in that time — choose another time or stylist');
    err.status = 409;
    throw err;
  }
}

export async function getAvailableGuestSlots(
  orgId,
  branchId,
  { dayOffset = 0, durationMinutes = 30, staffMemberId } = {},
) {
  const bounds = istDayBounds(dayOffset);
  const dow = bounds.date.getDay();

  const hours = await guestCatalogModel.getBranchHours(branchId, dow);
  if (!hours || hours.is_closed) {
    return {
      closed: true,
      groups: [],
      dayLabel: bounds.date.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }),
    };
  }

  const interval = Number(hours.slot_interval_minutes ?? 30);
  const durationHours = durationMinutes / 60;
  const openMin = timeToMinutes(hours.opens_at);
  const closeMin = timeToMinutes(hours.closes_at);

  const appointments = await listActiveAppointmentsForDay(orgId, branchId, dayOffset);
  const staffIds = staffMemberId ? [staffMemberId] : await listBookableStaffIds(orgId);

  const slots = [];
  const nowMin = dayOffset === 0 ? istNowMinutes() : -1;

  for (let m = openMin; m + durationMinutes <= closeMin; m += interval) {
    if (dayOffset === 0 && m <= nowMin) continue;
    const slotDecimal = m / 60;
    const startsAt = slotToStartsAtIso(dayOffset, slotDecimal);

    const available =
      staffMemberId != null && String(staffMemberId).length > 0
        ? staffIsFreeForBlock(appointments, staffMemberId, startsAt, durationHours)
        : staffIds.some((id) => staffIsFreeForBlock(appointments, id, startsAt, durationHours));

    if (!available) continue;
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

export { startsAtToSlot, slotToStartsAtIso };