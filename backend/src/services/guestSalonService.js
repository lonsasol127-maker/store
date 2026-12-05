import {
  appointmentStatusToApi,
  slotToStartsAtIso,
  startsAtToSlot,
} from '../lib/formatters.js';
import { signGuestToken, guestTokenFromRequest } from '../lib/guestToken.js';
import { findOrganizationByIdOrSlug } from '../models/tenantModel.js';
import * as crmModel from '../models/crmModel.js';
import * as customerVisitService from './customerVisitService.js';
import { resolveStaffForGuestBooking } from './guestSlotService.js';
import { ensureGuestAuthUser, phoneToE164 } from './authUserService.js';
import { upsertProfile } from '../models/tenantModel.js';
import * as guestReviewModel from '../models/guestReviewModel.js';
import { emitAppointmentEvent } from '../lib/realtimeHub.js';

const DEMO_OTP = () => (process.env.GUEST_OTP_DEMO ?? '123456').trim();
const DEFAULT_SLOT = 11.75;
const BOOKING_DAY_OFFSET = 1;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizePhoneInput(phone) {
  const raw = String(phone ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 10) {
    const last10 = digits.slice(-10);
    return `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`;
  }
  return raw;
}

function formatWhenLabel(startsAt) {
  const d = new Date(startsAt);
  const day = d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const slot = startsAtToSlot(startsAt);
  const h = Math.floor(slot);
  const m = Math.round((slot - h) * 60);
  const hh = h % 12 || 12;
  const ampm = h >= 12 ? 'pm' : 'am';
  const time = m > 0 ? `${hh}:${String(m).padStart(2, '0')} ${ampm}` : `${hh} ${ampm}`;
  return `${day} · ${time}`;
}

function appointmentRefCode(id) {
  const hex = String(id ?? '').replace(/-/g, '').slice(0, 4).toUpperCase();
  return hex ? `THL-${hex}` : 'THL-0000';
}

function mapGuestAppointment(row, ctx = {}) {
  const when = formatWhenLabel(row.starts_at);
  const split = when.split('·').map((s) => s.trim());
  const specialist =
    (ctx.staffById && row.staff_member_id && ctx.staffById[row.staff_member_id]) ||
    'Any Specialist';
  const branchName =
    (ctx.branchById && row.branch_id && ctx.branchById[row.branch_id]) || 'Main';

  return {
    id: row.id,
    title: row.service_name,
    when,
    dateLabel: split[0] ?? when,
    timeLabel: split[1] ?? '',
    status: appointmentStatusToApi(row.status),
    price: Math.round(Number(row.price ?? 0)),
    startsAt: row.starts_at,
    specialist,
    branchName,
    locationLabel: `At Salon (${branchName})`,
    refCode: appointmentRefCode(row.id),
  };
}

async function guestAppointmentContext(orgId) {
  const [staff, branches] = await Promise.all([
    crmModel.listStaffForOrg(orgId),
    crmModel.listBranches(orgId),
  ]);
  const staffById = Object.fromEntries(
    staff.map((s) => [s.id, s.profile?.full_name ?? s.job_title ?? 'Stylist']),
  );
  const branchById = Object.fromEntries(branches.map((b) => [b.id, b.name]));
  return { staffById, branchById };
}

export async function verifyGuestOtp({ phone, otp, orgSlug, customerName }) {
  const code = String(otp ?? '').trim();
  if (code !== DEMO_OTP()) {
    const err = new Error('Invalid OTP');
    err.status = 401;
    err.code = 'INVALID_OTP';
    throw err;
  }

  const normalizedPhone = normalizePhoneInput(phone);
  if (normalizedPhone.replace(/\D/g, '').length < 10) {
    const err = new Error('Enter a valid mobile number');
    err.status = 400;
    throw err;
  }

  const org = await findOrganizationByIdOrSlug(orgSlug ?? 'lon-demo');
  if (!org) {
    const err = new Error('Salon not found');
    err.status = 404;
    throw err;
  }

  const branches = await crmModel.listBranches(org.id);
  const branchId = branches[0]?.id ?? null;
  const existing = await crmModel.findCustomerByPhone(org.id, normalizedPhone);
  const displayName =
    String(customerName ?? '').trim() || existing?.full_name || 'Guest';

  let customer = await customerVisitService.ensureCustomerForCheckout(org.id, branchId, {
    customerPhone: normalizedPhone,
    customerName: displayName,
    newCustomer: { fullName: displayName, phone: normalizedPhone, branchId },
  });

  if (!customer) {
    const err = new Error('Could not create customer profile');
    err.status = 500;
    throw err;
  }

  let authUserId = customer.auth_user_id ?? null;
  try {
    const resolvedAuthId = await ensureGuestAuthUser({
      phone: normalizedPhone,
      fullName: displayName,
    });
    if (resolvedAuthId) {
      authUserId = resolvedAuthId;
      await upsertProfile({
        id: authUserId,
        phone: phoneToE164(normalizedPhone) ?? normalizedPhone,
        user_metadata: { full_name: displayName, role: 'salon_customer' },
      });
      if (customer.auth_user_id !== authUserId) {
        customer = await crmModel.updateCustomer(org.id, customer.id, {
          auth_user_id: authUserId,
        });
      }
    }
  } catch (authErr) {
    console.warn('[guest-auth] profile link failed:', authErr?.message ?? authErr);
  }

  const guestToken = signGuestToken({
    orgId: org.id,
    customerId: customer.id,
    phone: normalizedPhone,
  });

  const appointments = await listAppointmentsForGuest(org.id, customer.id);

  return {
    guestToken,
    customer: {
      id: customer.id,
      fullName: customer.full_name,
      phone: customer.phone,
      authUserId: authUserId ?? null,
    },
    orgName: org.name,
    orgSlug: org.slug,
    appointments,
  };
}

export async function listAppointmentsForGuest(orgId, customerId) {
  const from = new Date();
  from.setDate(from.getDate() - 90);
  const rows = await crmModel.listAppointmentsForCustomer(orgId, customerId, {
    from: from.toISOString(),
    limit: 40,
  });
  const ctx = await guestAppointmentContext(orgId);
  return rows.map((row) => mapGuestAppointment(row, ctx));
}

export function requireGuestSession(req, orgSlug) {
  const payload = guestTokenFromRequest(req);
  if (!payload) {
    const err = new Error('Guest session required');
    err.status = 401;
    throw err;
  }
  return payload;
}

export async function getGuestAppointments(req, orgSlug) {
  const session = requireGuestSession(req, orgSlug);
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org || org.id !== session.orgId) {
    const err = new Error('Salon mismatch');
    err.status = 403;
    throw err;
  }
  if (session.customerId) {
    const visitRatings = await guestReviewModel.listVisitRatingsForCustomer(org.id, session.customerId);
    return {
      appointments: await listAppointmentsForGuest(org.id, session.customerId),
      visitRatings,
      customer: await crmModel.getCustomerById(org.id, session.customerId),
    };
  }
  return { appointments: [], visitRatings: {} };
}

async function cartLinesWithDuration(orgId, items) {
  const lines = [];
  for (const line of items) {
    const qty = Math.max(1, Number(line.qty ?? 1));
    let durationHours = 0.5;
    const durationMin = Number(line.durationMinutes ?? line.duration_minutes);
    if (Number.isFinite(durationMin) && durationMin > 0) {
      durationHours = durationMin / 60;
    }
    let catalogItemId = line.id ?? line.serviceId ?? null;
    if (catalogItemId && !UUID_RE.test(String(catalogItemId))) {
      catalogItemId = null;
    }
    if (catalogItemId && !(Number.isFinite(durationMin) && durationMin > 0)) {
      const item = await crmModel.getCatalogItemById(orgId, catalogItemId);
      if (item) {
        durationHours = Number(item.duration_hours ?? 0.5);
        if (item.duration_minutes != null) {
          durationHours = Number(item.duration_minutes) / 60;
        }
      }
    }
    lines.push({ raw: line, qty, durationHours, catalogItemId });
  }
  return lines;
}

export async function createGuestCartBookings(req, orgSlug, body) {
  const session = requireGuestSession(req, orgSlug);
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org || org.id !== session.orgId) {
    const err = new Error('Salon mismatch');
    err.status = 403;
    throw err;
  }

  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    const err = new Error('Cart is empty');
    err.status = 400;
    throw err;
  }

  const branches = await crmModel.listBranches(org.id);
  const branchId = body.branchId ?? branches[0]?.id;
  if (!branchId) {
    const err = new Error('No branch configured for this salon');
    err.status = 400;
    throw err;
  }

  const customer = await crmModel.getCustomerById(org.id, session.customerId);
  const customerName = customer?.full_name ?? 'Guest';
  const dayOffset = Number(body.dayOffset ?? BOOKING_DAY_OFFSET);
  const baseSlot = Number(body.slot ?? DEFAULT_SLOT);

  const parsedLines = await cartLinesWithDuration(org.id, items);
  const totalDurationHours = parsedLines.reduce((sum, l) => sum + l.qty * l.durationHours, 0);

  const staffMemberId = await resolveStaffForGuestBooking(org.id, branchId, {
    staffMemberId: String(body.staffMemberId ?? '').trim() || undefined,
    dayOffset,
    slotDecimal: baseSlot,
    durationHours: Math.max(0.25, totalDurationHours),
  });

  const created = [];
  let slotCursor = baseSlot;
  const ctx = await guestAppointmentContext(org.id);

  for (const { raw: line, qty, durationHours, catalogItemId: catalogId } of parsedLines) {
    let serviceName = String(line.name ?? '').trim();
    let price = Math.round(Number(line.price ?? 0));
    let catalogItemId = catalogId;

    if (catalogItemId) {
      const item = await crmModel.getCatalogItemById(org.id, catalogItemId);
      if (item) {
        serviceName = item.name;
        price = Math.round(Number(item.price ?? price));
      }
    }

    for (let q = 0; q < qty; q++) {
      const starts_at = slotToStartsAtIso(dayOffset, slotCursor);
      slotCursor += durationHours;

      const row = await crmModel.insertAppointment({
        org_id: org.id,
        branch_id: branchId,
        staff_member_id: staffMemberId,
        customer_id: session.customerId,
        customer_name: customerName,
        service_name: serviceName,
        catalog_item_id: catalogItemId,
        starts_at,
        duration_hours: durationHours,
        status: 'CONFIRMED',
        price,
      });
      if (created.length === 0) {
        const { queueBookingConfirmationWhatsApp } = await import('./whatsappAppointmentMessages.js');
        queueBookingConfirmationWhatsApp(org.id, row, { phoneHint: customer?.phone });
      }
      const mapped = mapGuestAppointment(row, ctx);
      emitAppointmentEvent(org.id, {
        action: 'created',
        branchId,
        staffMemberId: row.staff_member_id,
        appointment: {
          id: row.id,
          stylistId: row.staff_member_id,
          customer: row.customer_name,
          service: serviceName,
          start: slotCursor - durationHours,
          price,
          status: 'confirmed',
        },
      });
      created.push(mapped);
    }
  }

  const first = created[0];
  const whenBit = first?.timeLabel ? `${first.dateLabel} · ${first.timeLabel}` : first?.when;

  return {
    ok: true,
    appointments: created,
    message: first
      ? `Booked for ${whenBit} with ${first.specialist}. See you soon!`
      : `Booked ${created.length} visit(s). See you soon!`,
  };
}