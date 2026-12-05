import {
  appointmentStatusToApi,
  slotToStartsAtIso,
} from '../lib/formatters.js';
import { findOrganizationByIdOrSlug } from '../models/tenantModel.js';
import * as crmModel from '../models/crmModel.js';
import * as customerVisitService from './customerVisitService.js';
import * as guestCatalogService from './guestCatalogService.js';
import { emitAppointmentEvent } from '../lib/realtimeHub.js';

export async function getBookingOptions(orgSlug) {
  const payload = await guestCatalogService.getGuestMerchandising(orgSlug);
  if (!payload) {
    const err = new Error(
      `Salon not found for "${orgSlug}". Open Smart Link in your CRM (Grow → Smart Link) and use that exact URL.`,
    );
    err.status = 404;
    err.code = 'ORG_NOT_FOUND';
    throw err;
  }
  return payload;
}

export async function createBooking({ name, phone, serviceId, slot, orgSlug, dayOffset = 1 }) {
  if (!name || !phone || !serviceId || slot == null) {
    const err = new Error('Missing booking fields');
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const org = await findOrganizationByIdOrSlug(orgSlug ?? 'lon-demo');
  if (!org) {
    const err = new Error(`Salon not found for "${orgSlug ?? 'lon-demo'}"`);
    err.status = 404;
    err.code = 'ORG_NOT_FOUND';
    throw err;
  }

  const branches = await crmModel.listBranches(org.id);
  const branchId = branches[0]?.id;
  let staffMemberId = (await crmModel.listStaffForOrg(org.id))[0]?.id;
  if (!staffMemberId) {
    staffMemberId = await crmModel.getOwnerMemberIdForOrg(org.id);
  }

  if (!branchId || !staffMemberId) {
    const err = new Error('Salon is not ready for online booking yet');
    err.status = 400;
    throw err;
  }

  const item = await crmModel.getCatalogItemById(org.id, serviceId);
  const serviceName = item?.name ?? String(serviceId);
  const price = Math.round(Number(item?.price ?? 0));
  const durationHours = Number(item?.duration_hours ?? 0.5);

  const customer = await customerVisitService.ensureCustomerForCheckout(org.id, branchId, {
    customerName: name,
    customerPhone: phone,
    newCustomer: { fullName: name, phone },
  });

  const starts_at = slotToStartsAtIso(Number(dayOffset) || 1, slot);

  const row = await crmModel.insertAppointment({
    org_id: org.id,
    branch_id: branchId,
    staff_member_id: staffMemberId,
    customer_id: customer?.id ?? null,
    customer_name: customer?.full_name ?? name,
    service_name: serviceName,
    catalog_item_id: item?.id ?? null,
    starts_at,
    duration_hours: durationHours,
    status: 'CONFIRMED',
    price,
  });

  const { queueBookingConfirmationWhatsApp } = await import('./whatsappAppointmentMessages.js');
  queueBookingConfirmationWhatsApp(org.id, row, { phoneHint: phone });

  emitAppointmentEvent(org.id, {
    action: 'created',
    branchId,
    staffMemberId: row.staff_member_id,
    appointment: {
      id: row.id,
      stylistId: row.staff_member_id,
      customer: row.customer_name,
      service: serviceName,
      start: slot,
      price,
      status: appointmentStatusToApi(row.status),
    },
  });

  return {
    ok: true,
    appointmentId: row.id,
    confirmation: {
      name: row.customer_name,
      phone,
      service: serviceName,
      slot,
      status: appointmentStatusToApi(row.status),
      message: 'Your appointment is confirmed. See you at the salon!',
    },
  };
}

export function submitFeedback({ stars, text }) {
  if (!stars) {
    const err = new Error('Rating required');
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return { ok: true, points: stars >= 4 ? 50 : 10, message: 'Thank you!', text };
}