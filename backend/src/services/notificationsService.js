import {
  appointmentStatusToApi,
  istDayBounds,
  startsAtToSlot,
} from '../lib/formatters.js';
import { getBranchPricingFactor } from '../lib/resolveBranch.js';
import { normalizeStaffAccess } from '@lon-crm/shared';
import * as crmModel from '../models/crmModel.js';
import * as dashboardService from './dashboardService.js';
import * as inventoryService from './inventoryService.js';

function formatBookingTime(slotDecimal) {
  const h = Math.floor(slotDecimal);
  const m = Math.round((slotDecimal - h) * 60);
  const hh = h % 12 || 12;
  const ampm = h >= 12 ? 'PM' : 'AM';
  return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
}

function formatBookingDateLabel(startsAt) {
  const istKey = (d) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(d));
  const targetKey = istKey(startsAt);
  const todayKey = istKey(Date.now());
  const tomorrowKey = istKey(Date.now() + 24 * 60 * 60 * 1000);
  if (targetKey === todayKey) return 'Today';
  if (targetKey === tomorrowKey) return 'Tomorrow';
  return new Date(startsAt).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export async function getNotifications(
  orgId,
  branchId,
  { role = null, profileId = null, memberId = null, staffAccess = null } = {},
) {
  const access = normalizeStaffAccess(staffAccess);
  const isStaff = role === 'staff' || role === 'team';
  const appointmentsOnly = isStaff && Boolean(access.appointmentNotificationsOnly);
  const allowInventoryAlerts = !appointmentsOnly && (!isStaff || Boolean(access.inventory));
  const allowCustomerAlerts = !appointmentsOnly && (!isStaff || Boolean(access.customers));
  const useLightweightQuery = !allowInventoryAlerts && !allowCustomerAlerts;

  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { from, to } = istDayBounds(0);

  const [
    { branch, factor },
    staffRows,
    recentRows,
    memberRow,
    inventory,
    detail,
    staffTodayRows,
  ] = await Promise.all([
    getBranchPricingFactor(orgId, branchId),
    crmModel.listStaffForOrg(orgId),
    crmModel.listRecentAppointmentsForOrg(orgId, { branchId, sinceIso, limit: 15 }),
    memberId
      ? Promise.resolve({ id: memberId })
      : profileId
        ? crmModel.findOrgMemberByProfileId(orgId, profileId)
        : Promise.resolve(null),
    allowInventoryAlerts ? inventoryService.getInventory(orgId) : Promise.resolve(null),
    useLightweightQuery ? Promise.resolve(null) : dashboardService.getDashboardDetail(orgId, branchId),
    useLightweightQuery
      ? crmModel.listAppointmentsForBranch(orgId, branchId, { from, to })
      : Promise.resolve([]),
  ]);

  const staffById = Object.fromEntries(
    staffRows.map((s) => [s.id, s.profile?.full_name ?? s.job_title ?? 'Staff']),
  );

  const recentBookings = recentRows
    .filter((r) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED')
    .filter((r) => !isStaff || !memberRow?.id || !r.staff_member_id || r.staff_member_id === memberRow.id)
    .map((row) => {
      const startSlot = startsAtToSlot(row.starts_at);
      return {
        id: row.id,
        customerName: row.customer_name,
        serviceName: row.service_name,
        startsAt: row.starts_at,
        startSlot,
        dateLabel: formatBookingDateLabel(row.starts_at),
        timeLabel: formatBookingTime(startSlot),
        stylistName: (row.staff_member_id && staffById[row.staff_member_id]) || 'Any Specialist',
        price: Math.round(Number(row.price ?? 0) * factor),
        status: appointmentStatusToApi(row.status),
        createdAt: row.created_at,
        assignedToMe: Boolean(memberRow?.id && row.staff_member_id === memberRow.id),
      };
    });

  const items = [];

  if (!isStaff) {
    for (const s of staffRows) {
      if (s.stats?.passwordReset?.pending) {
        const staffName = s.profile?.full_name ?? s.profile?.email ?? 'Staff member';
        items.push({
          id: `pwd-reset-${s.id}`,
          type: 'password_reset',
          title: 'Password reset requested',
          body: `${staffName} asked for a temporary password`,
          meta: s.stats.passwordReset.note || undefined,
          to: '/staff',
          severity: 'urgent',
        });
      }
    }
  }

  if (allowInventoryAlerts && inventory) {
    for (const p of inventory.lowStock.slice(0, 6)) {
      items.push({
        id: `low-stock-${p.id}`,
        type: 'low_stock',
        title: p.stock <= 0 ? 'Out of stock' : 'Low stock',
        body: `${p.name} · ${p.stock} on hand (min ${p.min})`,
        to: '/inventory',
        severity: p.stock <= 0 ? 'urgent' : 'warn',
      });
    }
  }

  const todayAppointments = useLightweightQuery
    ? staffTodayRows
        .filter((a) => a.status !== 'COMPLETED' && a.status !== 'CANCELLED')
        .slice(0, 6)
        .map((a) => ({
          id: a.id,
          customer: a.customer_name,
          service: a.service_name,
          stylist: (a.staff_member_id && staffById[a.staff_member_id]) || '—',
          start: startsAtToSlot(a.starts_at),
          status: appointmentStatusToApi(a.status),
        }))
    : (detail?.upcoming ?? []).slice(0, 6);

  const seenUpcomingIds = new Set();
  for (const b of recentBookings.slice(0, 5)) {
    seenUpcomingIds.add(b.id);
    items.push({
      id: `booking-${b.id}`,
      type: 'appointment',
      title: b.assignedToMe ? 'Assigned to you' : 'Booked appointment',
      body: `${b.customerName} · ${b.serviceName}`,
      meta: `${b.dateLabel} · ${b.stylistName}`,
      to: '/calendar',
      severity: 'info',
      startSlot: b.startSlot,
    });
  }

  for (const a of todayAppointments) {
    if (seenUpcomingIds.has(a.id)) continue;
    items.push({
      id: `appt-${a.id}`,
      type: 'appointment',
      title: 'Upcoming today',
      body: `${a.customer} · ${a.service}`,
      meta: a.stylist,
      to: '/calendar',
      severity: 'info',
      startSlot: a.start,
    });
  }

  if (allowCustomerAlerts && (detail?.summary?.newCustomers ?? 0) > 0) {
    items.push({
      id: 'new-customers-today',
      type: 'customers',
      title: 'New customers',
      body: `${detail.summary.newCustomers} profile${detail.summary.newCustomers === 1 ? '' : 's'} added today`,
      to: '/customers',
      severity: 'info',
    });
  }

  return {
    items,
    recentBookings,
    count: items.length,
    branchName: branch?.name ?? detail?.branch?.name ?? 'Branch',
  };
}