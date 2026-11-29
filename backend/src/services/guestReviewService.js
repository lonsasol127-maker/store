import { findOrganizationByIdOrSlug } from '../models/tenantModel.js';
import * as guestReviewModel from '../models/guestReviewModel.js';
import * as crmModel from '../models/crmModel.js';
import { requireGuestSession } from './guestSalonService.js';

export async function submitSalonReview(req, orgSlug, body) {
  const stars = Number(body?.stars);
  if (!Number.isFinite(stars) || stars < 1 || stars > 5) {
    const err = new Error('stars must be 1–5');
    err.status = 400;
    throw err;
  }

  const session = requireGuestSession(req, orgSlug);
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org || org.id !== session.orgId) {
    const err = new Error('Salon not found');
    err.status = 404;
    throw err;
  }

  const row = await guestReviewModel.upsertSalonReview({
    orgId: org.id,
    customerId: session.customerId,
    stars,
    tags: body?.tags,
    note: body?.note,
  });

  return { ok: true, review: { id: row.id, stars: row.stars } };
}

export async function submitVisitReview(req, orgSlug, body) {
  const stars = Number(body?.stars);
  const appointmentId = String(body?.appointmentId ?? '').trim();
  if (!appointmentId || !Number.isFinite(stars) || stars < 1 || stars > 5) {
    const err = new Error('appointmentId and stars (1–5) required');
    err.status = 400;
    throw err;
  }

  const session = requireGuestSession(req, orgSlug);
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org || org.id !== session.orgId) {
    const err = new Error('Salon not found');
    err.status = 404;
    throw err;
  }

  const appt = await crmModel.getAppointment(org.id, appointmentId);
  if (!appt || appt.customer_id !== session.customerId) {
    const err = new Error('Appointment not found');
    err.status = 404;
    throw err;
  }

  const row = await guestReviewModel.upsertVisitReview({
    orgId: org.id,
    customerId: session.customerId,
    appointmentId,
    stars,
  });

  return { ok: true, review: { appointmentId, stars: row.stars } };
}

export async function getVisitRatingsForGuest(req, orgSlug) {
  const session = requireGuestSession(req, orgSlug);
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org || org.id !== session.orgId) {
    const err = new Error('Salon not found');
    err.status = 404;
    throw err;
  }
  const visitRatings = await guestReviewModel.listVisitRatingsForCustomer(org.id, session.customerId);
  return { visitRatings };
}