import { appointmentStatusToApi, startsAtToSlot } from '../lib/formatters.js';
import { getBranchPricingFactor } from '../lib/resolveBranch.js';
import * as crmModel from '../models/crmModel.js';
const { COUNTABLE_APPT_STATUSES } = crmModel;

function startOfTodayIso() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function endOfTodayIso() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d.toISOString();
}

function startOfDayOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

const SALON_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];

function localDateKey(iso) {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildRevenueByHour(appts, factor) {
  const buckets = SALON_HOURS.map((hour) => ({ hour, label: `${hour % 12 || 12}${hour < 12 ? 'a' : 'p'}`, revenue: 0, bookings: 0 }));
  const byHour = new Map(buckets.map((b) => [b.hour, b]));

  for (const a of appts) {
    const h = new Date(a.starts_at).getHours();
    const slot = byHour.get(h);
    if (!slot) continue;
    if (a.status !== 'CANCELLED') slot.bookings += 1;
    if (isCountableStatus(a.status)) slot.revenue += Number(a.price ?? 0);
  }

  return buckets.map((b) => ({
    ...b,
    revenue: Math.round(b.revenue * factor),
  }));
}

function buildStatusBreakdown(appts) {
  const counts = new Map();
  for (const a of appts) {
    counts.set(a.status, (counts.get(a.status) ?? 0) + 1);
  }
  const order = ['IN_PROGRESS', 'COMPLETED', 'SCHEDULED', 'NO_SHOW', 'CANCELLED'];
  const rows = [...counts.entries()].map(([status, count]) => ({ status, count }));
  rows.sort((a, b) => {
    const ai = order.indexOf(a.status);
    const bi = order.indexOf(b.status);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return rows;
}

function buildRevenueTrend7d(appts, factor) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const date = localDateKey(d.toISOString());
    days.push({
      date,
      label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
      revenue: 0,
      bookings: 0,
    });
  }
  const byDate = new Map(days.map((d) => [d.date, d]));

  for (const a of appts) {
    const key = localDateKey(a.starts_at);
    const day = byDate.get(key);
    if (!day) continue;
    if (a.status !== 'CANCELLED') day.bookings += 1;
    if (isCountableStatus(a.status)) day.revenue += Number(a.price ?? 0);
  }

  return days.map((d) => ({ ...d, revenue: Math.round(d.revenue * factor) }));
}

function emptyDaySeries() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    days.push(localDateKey(d.toISOString()));
  }
  return days;
}

function buildNoShowTrend7d(appts) {
  const keys = emptyDaySeries();
  const stats = new Map(keys.map((k) => [k, { outcomes: 0, noShows: 0 }]));
  for (const a of appts) {
    const key = localDateKey(a.starts_at);
    const slot = stats.get(key);
    if (!slot) continue;
    if (a.status === 'COMPLETED' || a.status === 'NO_SHOW') slot.outcomes += 1;
    if (a.status === 'NO_SHOW') slot.noShows += 1;
  }
  return keys.map((date) => {
    const s = stats.get(date) ?? { outcomes: 0, noShows: 0 };
    const rate = s.outcomes ? (s.noShows / s.outcomes) * 100 : 0;
    return { date, rate: Number(rate.toFixed(1)) };
  });
}

function buildNewCustomersTrend7d(signups) {
  const keys = emptyDaySeries();
  const counts = new Map(keys.map((k) => [k, 0]));
  for (const row of signups) {
    const key = localDateKey(row.created_at);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return keys.map((date) => ({ date, count: counts.get(date) ?? 0 }));
}

function buildTopServices(appts, factor) {
  const byName = new Map();
  for (const a of appts) {
    if (!isCountableStatus(a.status)) continue;
    const name = a.service_name?.trim() || 'Service';
    const prev = byName.get(name) ?? { name, count: 0, revenue: 0 };
    prev.count += 1;
    prev.revenue += Number(a.price ?? 0);
    byName.set(name, prev);
  }
  return [...byName.values()]
    .map((row) => ({ ...row, revenue: Math.round(row.revenue * factor) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);
}

function isCountableStatus(status) {
  return COUNTABLE_APPT_STATUSES.includes(status);
}

/** Same-day service value: completed or currently in chair (excludes scheduled-only). */
function appointmentRevenue(appts) {
  return appts
    .filter((a) => isCountableStatus(a.status))
    .reduce((s, a) => s + Number(a.price ?? 0), 0);
}

function summaryFromAppointments(appts, factor) {
  const active = appts.filter((a) => a.status !== 'CANCELLED');
  const revenueToday = appointmentRevenue(appts);
  const noShows = appts.filter((a) => a.status === 'NO_SHOW').length;
  const withOutcome = appts.filter((a) => a.status === 'COMPLETED' || a.status === 'NO_SHOW');
  const noShowRate = withOutcome.length ? (noShows / withOutcome.length) * 100 : 0;

  return {
    revenueToday: Math.round(revenueToday * factor),
    bookingsToday: active.length,
    noShowRate: Number(noShowRate.toFixed(1)),
    servicesDone: appts.filter((a) => isCountableStatus(a.status)).length,
  };
}

export async function getDashboardSummary(orgId, branchId) {
  const { factor } = await getBranchPricingFactor(orgId, branchId);
  const from = startOfTodayIso();
  const to = endOfTodayIso();

  const appts = await crmModel.listAppointmentsForBranch(orgId, branchId, { from, to });
  const newCustomers = await crmModel.countNewCustomersSince(orgId, from, branchId);

  return {
    ...summaryFromAppointments(appts, factor),
    newCustomers,
  };
}

export async function getDashboardDetail(orgId, branchId) {
  const { branch, factor, org, branches } = await getBranchPricingFactor(orgId, branchId);
  const from = startOfTodayIso();
  const to = endOfTodayIso();

  const weekFrom = startOfDayOffset(6);
  const [allAppts, staffRows, newCustomers, weekAppts, weekSignups] = await Promise.all([
    crmModel.listAppointmentsForOrg(orgId, { from, to }),
    crmModel.listStaffForOrg(orgId),
    crmModel.countNewCustomersSince(orgId, from, branchId),
    crmModel.listAppointmentsForBranch(orgId, branchId, { from: weekFrom, to }),
    crmModel.listCustomerSignupsSince(orgId, weekFrom, to, branchId),
  ]);

  const appts = allAppts.filter((a) => a.branch_id === branchId);
  const summaryBase = {
    ...summaryFromAppointments(appts, factor),
    newCustomers,
  };

  const factorByBranch = new Map(branches.map((b) => [b.id, b.factor ?? 1]));
  const revenueByBranch = new Map();
  for (const a of allAppts) {
    if (!isCountableStatus(a.status)) continue;
    const id = a.branch_id;
    revenueByBranch.set(id, (revenueByBranch.get(id) ?? 0) + Number(a.price ?? 0));
  }

  const branchesPulse = branches.map((b) => ({
    id: b.id,
    name: b.name,
    revenueToday: Math.round((revenueByBranch.get(b.id) ?? 0) * (factorByBranch.get(b.id) ?? 1)),
  }));

  const upcoming = appts
    .filter((a) => a.status !== 'COMPLETED' && a.status !== 'CANCELLED')
    .slice(0, 6)
    .map((a) => ({
      id: a.id,
      stylistId: a.staff_member_id,
      customer: a.customer_name,
      service: a.service_name,
      start: startsAtToSlot(a.starts_at),
      duration: Number(a.duration_hours),
      status: appointmentStatusToApi(a.status),
      price: Math.round(Number(a.price) * factor),
      stylist: staffRows.find((s) => s.id === a.staff_member_id)?.profile?.full_name ?? '—',
    }));

  const todayByStaff = new Map();
  for (const a of appts) {
    if (!isCountableStatus(a.status)) continue;
    const id = a.staff_member_id;
    if (!id) continue;
    const prev = todayByStaff.get(id) ?? { revenue: 0, services: 0 };
    prev.revenue += Number(a.price ?? 0);
    prev.services += 1;
    todayByStaff.set(id, prev);
  }

  const topStylists = staffRows
    .map((s) => {
      const stats = s.stats ?? {};
      const day = todayByStaff.get(s.id) ?? { revenue: 0, services: 0 };
      return {
        id: s.id,
        name: s.profile?.full_name ?? 'Staff',
        role: s.job_title ?? 'Stylist',
        color: s.display_color ?? '#D13095',
        rating: stats.rating ?? null,
        revenue: Math.round(day.revenue * factor),
        services: day.services,
        attendance: stats.attendance ?? null,
        shift: stats.shift ?? null,
      };
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const revenueTrend7d = buildRevenueTrend7d(weekAppts, factor);
  const noShowTrend7d = buildNoShowTrend7d(weekAppts);
  const newCustomersTrend7d = buildNewCustomersTrend7d(weekSignups);

  return {
    summary: summaryBase,
    branch: branch ?? { id: branchId, name: '—', area: '—', factor: 1 },
    branchesPulse,
    upcoming,
    topStylists,
    orgName: org?.name,
    charts: {
      revenueTrend7d,
      revenueByHour: buildRevenueByHour(appts, factor),
      statusBreakdown: buildStatusBreakdown(appts),
      topServices: buildTopServices(appts, factor),
      sparklines: {
        revenue: revenueTrend7d.map((d) => d.revenue),
        appointments: revenueTrend7d.map((d) => d.bookings),
        noShowRate: noShowTrend7d.map((d) => d.rate),
        newCustomers: newCustomersTrend7d.map((d) => d.count),
      },
    },
  };
}