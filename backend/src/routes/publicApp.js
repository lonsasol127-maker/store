import { API_PREFIX } from '@lon-crm/shared';
import express from 'express';
import { requireDatabase } from '../lib/requireDatabase.js';
import * as publicBookingService from '../services/publicBookingService.js';
import * as guestSalonService from '../services/guestSalonService.js';
import * as guestCatalogService from '../services/guestCatalogService.js';
import * as guestSlotService from '../services/guestSlotService.js';
import * as guestReviewService from '../services/guestReviewService.js';
import { findOrganizationByIdOrSlug } from '../models/tenantModel.js';
import * as crmModel from '../models/crmModel.js';
import * as accessRequestService from '../services/accessRequestService.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { skipUnlessApiPrefix } from '../Middlewares/skipUnlessApiPrefix.js';
import { resolveGuestBrandingForApp, DEFAULT_GUEST_APP_SEAL } from '../lib/orgBranding.js';
import * as platformGuestAppBrandingModel from '../models/platformGuestAppBrandingModel.js';
import { getWhatsAppConfig } from '../config/whatsapp.js';
import * as whatsappService from '../services/whatsappService.js';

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
  `${API_PREFIX}/public/guest/reviews/salon`,
  asyncHandler(async (req, res) => {
    const orgSlug = String(req.body?.orgSlug ?? req.query.org ?? '');
    res.status(201).json(await guestReviewService.submitSalonReview(req, orgSlug, req.body ?? {}));
  }),
);

publicApp.post(
  `${API_PREFIX}/public/guest/reviews/visit`,
  asyncHandler(async (req, res) => {
    const orgSlug = String(req.body?.orgSlug ?? req.query.org ?? '');
    res.status(201).json(await guestReviewService.submitVisitReview(req, orgSlug, req.body ?? {}));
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

/** Meta WhatsApp webhook — shared URL for all salons; routing uses phone_number_id per org. */
publicApp.get(
  `${API_PREFIX}/public/whatsapp/webhook`,
  asyncHandler(async (req, res) => {
    const mode = String(req.query['hub.mode'] ?? '');
    const token = String(req.query['hub.verify_token'] ?? '');
    const challenge = req.query['hub.challenge'];
    const cfg = getWhatsAppConfig();
    if (mode === 'subscribe' && token && token === cfg.verifyToken) {
      res.status(200).send(String(challenge ?? ''));
      return;
    }
    res.sendStatus(403);
  }),
);

publicApp.post(
  `${API_PREFIX}/public/whatsapp/webhook`,
  asyncHandler(async (req, res) => {
    await whatsappService.handleWebhookStatusUpdate(req.body ?? {});
    res.sendStatus(200);
  }),
);

publicApp.get(
  `${API_PREFIX}/public/guest/categories/:slug/services`,
  asyncHandler(async (req, res) => {
    const org = String(req.query.org ?? 'lon-demo');
    res.json(await guestCatalogService.getCategoryServices(org, req.params.slug));
  }),
);

/** Per-salon PWA manifest — start_url / scope = Smart Link so “Install app” opens this salon. */
publicApp.get(
  `${API_PREFIX}/public/guest/manifest.webmanifest`,
  asyncHandler(async (req, res) => {
    const orgKey = String(req.query.org ?? 'lon-demo').trim();
    const org = await findOrganizationByIdOrSlug(orgKey);
    const slug = org?.slug ?? orgKey;
    const name = org?.name ?? 'Salon';
    const platformLogo = await platformGuestAppBrandingModel.getPlatformGuestAppLogo(org?.vertical ?? 'SALON');
    const branding = resolveGuestBrandingForApp(name, platformLogo);
    const short =
      (branding.wordmarkLine2 || branding.wordmarkLine1 || name).replace(/\s+/g, ' ').trim().slice(0, 12) ||
      'Salon';
    const startUrl = `/s/${encodeURIComponent(slug)}`;
    const rawLogoUrl =
      typeof branding.logoUrl === 'string' && branding.logoUrl.trim() ? branding.logoUrl.trim() : '';
    const customLogoUrl =
      rawLogoUrl && rawLogoUrl !== DEFAULT_GUEST_APP_SEAL && rawLogoUrl !== '/brand/lonsa-emblem.png'
        ? rawLogoUrl
        : '';

    const manifest = {
      id: startUrl,
      name: `${name} — Book & visit`,
      short_name: short,
      description: `Book appointments and manage visits at ${name}.`,
      start_url: startUrl,
      scope: startUrl,
      display: 'standalone',
      display_override: ['standalone', 'minimal-ui'],
      background_color: '#16052B',
      theme_color: '#D13095',
      orientation: 'portrait-primary',
      icons: [
        { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ...(customLogoUrl ? [{ src: customLogoUrl, sizes: '512x512', purpose: 'any' }] : []),
      ],
    };

    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('application/manifest+json');
    res.send(JSON.stringify(manifest));
  }),
);

export default publicApp;