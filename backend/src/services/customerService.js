import { appointmentStatusToApi, mapCustomerRow } from '../lib/formatters.js';
import * as crmModel from '../models/crmModel.js';
import * as guestReviewModel from '../models/guestReviewModel.js';

function daysSinceIso(iso) {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

function resolveSalonSegment(row) {
  const visits = Number(row.visit_count ?? 0);
  const spend = Number(row.lifetime_spend ?? 0);
  if (spend >= 15000 || visits >= 12) return 'Platinum';
  if (spend >= 6000 || visits >= 6) return 'Gold';
  if (spend >= 2000 || visits >= 3) return 'Silver';
  const stored = String(row.tier ?? '').trim();
  if (stored === 'Platinum' || stored === 'Gold' || stored === 'Silver') return stored;
  return 'New';
}

export async function listCustomers(orgId, { q = '', tier = 'all' } = {}) {
  const [rows, total] = await Promise.all([
    crmModel.listCustomers(orgId, { q, tier }),
    crmModel.countCustomers(orgId),
  ]);

  return {
    customers: rows.map((row) => ({
      ...mapCustomerRow(row, row.branch?.name),
      tier: resolveSalonSegment(row),
    })),
    total,
  };
}

export async function getCustomerHistory(orgId, customerId) {
  const row = await crmModel.getCustomerById(orgId, customerId);
  if (!row) {
    const err = new Error('Customer not found');
    err.status = 404;
    throw err;
  }

  const [appts, staffRows, visitRatings] = await Promise.all([
    crmModel.listAppointmentsForCustomer(orgId, customerId, { limit: 30 }),
    crmModel.listStaffForOrg(orgId),
    guestReviewModel.listVisitRatingsForCustomer(orgId, customerId),
  ]);

  const staffById = new Map(
    staffRows.map((s) => [s.id, s.profile?.full_name?.trim() || s.job_title || 'Stylist']),
  );

  const stylistCounts = new Map();
  const completedDates = [];
  const history = appts.map((a) => {
    const stylist = a.staff_member_id ? (staffById.get(a.staff_member_id) ?? 'Stylist') : 'Walk-in / Desk';
    if (a.status !== 'CANCELLED' && a.staff_member_id) {
      stylistCounts.set(stylist, (stylistCounts.get(stylist) ?? 0) + 1);
    }
    if (a.status === 'COMPLETED' && a.starts_at) {
      completedDates.push(new Date(a.starts_at).getTime());
    }
    return {
      id: a.id,
      service: a.service_name || 'Service',
      price: Math.round(Number(a.price ?? 0)),
      startsAt: a.starts_at,
      daysAgo: daysSinceIso(a.starts_at),
      status: appointmentStatusToApi(a.status),
      stylist,
      rating: visitRatings[a.id] ?? null,
    };
  });

  const preferredStylist =
    [...stylistCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  let avgCadenceDays = null;
  if (completedDates.length >= 2) {
    const sorted = [...completedDates].sort((a, b) => b - a);
    let gaps = 0;
    for (let i = 0; i < sorted.length - 1; i++) {
      gaps += Math.max(1, Math.round((sorted[i] - sorted[i + 1]) / (24 * 60 * 60 * 1000)));
    }
    avgCadenceDays = Math.round(gaps / (sorted.length - 1));
  }

  const customer = {
    ...mapCustomerRow(row, row.branch?.name),
    tier: resolveSalonSegment(row),
  };
  const avgTicket =
    customer.visits > 0 ? Math.round(customer.spend / customer.visits) : 0;

  return {
    customer,
    avgTicket,
    preferredStylist,
    avgCadenceDays,
    history,
  };
}
