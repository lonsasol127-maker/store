import { API_PREFIX } from '@lon-crm/shared';
import express from 'express';
import { requireDatabase } from '../lib/requireDatabase.js';
import * as publicBookingService from '../services/publicBookingService.js';
import * as guestSalonService from '../services/guestSalonService.js';
import * as guestCatalogService from '../services/guestCatalogService.js';
import * as guestSlotService from '../services/guestSlotService.js';
import { findOrganizationByIdOrSlug } from '../models/tenantModel.js';
import * as crmModel from '../models/crmModel.js';
import * as accessRequestService from '../services/accessRequestService.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { skipUnlessApiPrefix } from '../Middlewares/skipUnlessApiPrefix.js';

const publicApp = express.Router();

publicApp.use(skipUnlessApiPrefix);
publicApp.use(requireDatabase);

publicApp.get(
  `${API_PREFIX}/public/booking/options`,
  asyncHandler(async (req, res) => {
    const org = String(req.query.org ?? 'lon-demo');
    res.json(await publicBookingService.getBookingOptions(org));
  }),
);

publicApp.post(
  `${API_PREFIX}/public/booking`,
  asyncHandler(async (req, res) => {
    res.json(await publicBookingService.createBooking(req.body ?? {}));
  }),
);

publicApp.post(
  `${API_PREFIX}/public/access-request`,
  asyncHandler(async (req, res) => {
    const payload = await accessRequestService.submitAccessRequest(req.body ?? {});
    res.status(201).json(payload);
  }),
);

publicApp.post(
  `${API_PREFIX}/public/feedback`,
  asyncHandler(async (req, res) => {
    res.json(publicBookingService.submitFeedback(req.body ?? {}));
  }),
);

publicApp.post(
  `${API_PREFIX}/public/guest/verify-otp`,
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    res.json(
      await guestSalonService.verifyGuestOtp({
        phone: body.phone,
        otp: body.otp,
        orgSlug: body.orgSlug,
        customerName: body.customerName,
      }),
    );
  }),
);

publicApp.get(
  `${API_PREFIX}/public/guest/appointments`,
  asyncHandler(async (req, res) => {
    const org = String(req.query.org ?? '');
    res.json(await guestSalonService.getGuestAppointments(req, org));
  }),
);

publicApp.post(
  `${API_PREFIX}/public/guest/bookings`,
  asyncHandler(async (req, res) => {
    const org = String(req.body?.orgSlug ?? req.query.org ?? '');
    res.status(201).json(await guestSalonService.createGuestCartBookings(req, org, req.body ?? {}));
  }),
);

publicApp.get(
  `${API_PREFIX}/public/booking/slots`,
  asyncHandler(async (req, res) => {
    const orgSlug = String(req.query.org ?? '');
    const branchId = String(req.query.branchId ?? '');
    const dayOffset = Number(req.query.dayOffset ?? 0);
    const durationMinutes = Number(req.query.durationMinutes ?? 30);
    const staffMemberId = req.query.staffMemberId ? String(req.query.staffMemberId) : undefined;
    const org = await findOrganizationByIdOrSlug(orgSlug);
    if (!org) {
      res.status(404).json({ error: { message: 'Salon not found' } });
      return;
    }
    let resolvedBranch = branchId;
    if (!resolvedBranch) {
      const branches = await crmModel.listBranches(org.id);
      resolvedBranch = branches[0]?.id;
    }
    if (!resolvedBranch) {
      res.status(400).json({ error: { message: 'No branch configured' } });
      return;
    }
    res.json(
      await guestSlotService.getAvailableGuestSlots(org.id, resolvedBranch, {
        dayOffset,
        durationMinutes,
        staffMemberId,
      }),
    );
  }),
);

publicApp.get(
  `${API_PREFIX}/public/guest/categories/:slug/services`,
  asyncHandler(async (req, res) => {
    const org = String(req.query.org ?? 'lon-demo');
    res.json(await guestCatalogService.getCategoryServices(org, req.params.slug));
  }),
);

export default publicApp;