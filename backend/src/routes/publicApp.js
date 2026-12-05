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
import * as passwordResetService from '../services/passwordResetService.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { skipUnlessApiPrefix } from '../Middlewares/skipUnlessApiPrefix.js';
import { resolveGuestBrandingForApp, DEFAULT_GUEST_APP_SEAL } from '../lib/orgBranding.js';
import * as platformGuestAppBrandingModel from '../models/platformGuestAppBrandingModel.js';
import { getWhatsAppConfig } from '../config/whatsapp.js';
import * as whatsappService from '../services/whatsappService.js';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { signStaffToken, verifyPin } from '../lib/staffSessionToken.js';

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
  `${API_PREFIX}/public/forgot-password`,
  asyncHandler(async (req, res) => {
    const ip = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.ip;
    const payload = await passwordResetService.submitForgotPasswordRequest(req.body ?? {}, { ip });
    res.json(payload);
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

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapSalonCrestLines(rawName) {
  const clean = String(rawName ?? 'SALON').trim().replace(/\s+/g, ' ').toUpperCase();
  const words = clean.split(' ').filter(Boolean);
  if (!words.length) return ['SALON'];
  if (words.length <= 3) return words;
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= 10 || !cur) {
      cur = next;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function buildSalonCrestSvg(salonName, maskable = false) {
  const lines = wrapSalonCrestLines(salonName);
  const longest = Math.max(...lines.map((l) => l.length), 4);
  const fontSize = longest <= 6 ? 42 : longest <= 9 ? 34 : longest <= 12 ? 27 : 22;
  const lineHeight = Math.round(fontSize * 1.18);
  const startY = 264 - ((lines.length - 1) * lineHeight) / 2;
  const scale = maskable ? 0.8 : 0.94;
  const tx = 256 * (1 - scale);

  const textEls = lines
    .map(
      (line, idx) =>
        `<text x="256" y="${Math.round(startY + idx * lineHeight)}" text-anchor="middle" dominant-baseline="central" font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}" font-weight="500" letter-spacing="2.5" fill="#F0D9D0">${escapeXml(line)}</text>`,
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#1D0D2E"/>
  <g transform="translate(${tx.toFixed(1)}, ${tx.toFixed(1)}) scale(${scale})">
    <circle cx="256" cy="264" r="144" fill="none" stroke="#C99E92" stroke-width="3.2"/>
    <circle cx="256" cy="264" r="134" fill="none" stroke="#DFB9AD" stroke-width="1.6"/>
    <circle cx="256" cy="264" r="168" fill="none" stroke="#C99E92" stroke-width="1.4" stroke-dasharray="4 7" opacity="0.7"/>
    <circle cx="256" cy="264" r="186" fill="none" stroke="#D9B2A6" stroke-width="1.2" stroke-dasharray="2 10" opacity="0.55"/>
    <!-- Top Crown -->
    <g transform="translate(256, 86)" fill="none" stroke="#E2BDB1" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
      <path d="M-26 14 L-32 -8 L-14 4 L0 -14 L14 4 L32 -8 L26 14 Z" fill="#1D0D2E"/>
      <line x1="-24" y1="20" x2="24" y2="20"/>
      <circle cx="-32" cy="-11" r="2.2" fill="#E2BDB1"/>
      <circle cx="0" cy="-17" r="2.6" fill="#E2BDB1"/>
      <circle cx="32" cy="-11" r="2.2" fill="#E2BDB1"/>
    </g>
    <!-- Ornate Floral Wreath Accents (Top/Bottom/Sides) -->
    <g fill="#D8B0A4" opacity="0.92">
      <path d="M256 108 L262 118 L256 128 L250 118 Z"/>
      <path d="M256 400 L262 410 L256 420 L250 410 Z"/>
      <path d="M88 264 L98 258 L108 264 L98 270 Z"/>
      <path d="M404 264 L414 258 L424 264 L414 270 Z"/>
    </g>
    <g fill="none" stroke="#C99E92" stroke-width="1.8" stroke-linecap="round" opacity="0.88">
      <path d="M220 116 Q170 128 136 168 Q110 202 104 246"/>
      <path d="M292 116 Q342 128 376 168 Q402 202 408 246"/>
      <path d="M104 282 Q110 326 136 360 Q170 400 220 412"/>
      <path d="M408 282 Q402 326 376 360 Q342 400 292 412"/>
      <path d="M190 128 Q176 112 162 122 Q178 134 190 128 Z"/>
      <path d="M322 128 Q336 112 350 122 Q334 134 322 128 Z"/>
      <path d="M144 166 Q124 156 116 172 Q134 178 144 166 Z"/>
      <path d="M368 166 Q388 156 396 172 Q378 178 368 166 Z"/>
      <path d="M116 216 Q96 212 94 228 Q110 230 116 216 Z"/>
      <path d="M396 216 Q416 212 418 228 Q402 230 396 216 Z"/>
      <path d="M116 312 Q96 316 94 300 Q110 298 116 312 Z"/>
      <path d="M396 312 Q416 316 418 300 Q402 298 396 312 Z"/>
      <path d="M144 362 Q124 372 116 356 Q134 350 144 362 Z"/>
      <path d="M368 362 Q388 372 396 356 Q378 350 368 362 Z"/>
      <path d="M190 400 Q176 416 162 406 Q178 394 190 400 Z"/>
      <path d="M322 400 Q336 416 350 406 Q334 394 322 400 Z"/>
    </g>
    ${textEls}
  </g>
</svg>`;
}

/** Dynamic per-salon ornate crest icon (used for PWA launcher icon & splash screen). */
publicApp.get(
  `${API_PREFIX}/public/guest/icon.svg`,
  asyncHandler(async (req, res) => {
    const orgKey = String(req.query.org ?? 'lon-demo').trim();
    const org = await findOrganizationByIdOrSlug(orgKey);
    const name = org?.name ?? 'Salon';
    const maskable = req.query.maskable === '1' || req.query.maskable === 'true';
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('image/svg+xml');
    res.send(buildSalonCrestSvg(name, maskable));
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
    const iconBase = `${API_PREFIX}/public/guest/icon.svg?org=${encodeURIComponent(slug)}`;

    const manifest = {
      id: startUrl,
      name: `${name} — Book & visit`,
      short_name: short,
      description: `Book appointments and manage visits at ${name}.`,
      start_url: startUrl,
      scope: startUrl,
      display: 'standalone',
      display_override: ['standalone', 'minimal-ui'],
      background_color: '#1D0D2E',
      theme_color: '#1D0D2E',
      orientation: 'portrait-primary',
      icons: [
        { src: iconBase, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        { src: `${iconBase}&maskable=1`, sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
      ],
    };

    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('application/manifest+json');
    res.send(JSON.stringify(manifest));
  }),
);

/** Per-salon Staff & Manager PWA manifest — start_url / scope = /team/:orgSlug. */
publicApp.get(
  `${API_PREFIX}/public/staff/manifest.webmanifest`,
  asyncHandler(async (req, res) => {
    const orgKey = String(req.query.org ?? 'lon-demo').trim();
    const org = await findOrganizationByIdOrSlug(orgKey);
    const slug = org?.slug ?? orgKey;
    const name = org?.name ?? 'Salon';
    const short =
      `${name} Team`.replace(/\s+/g, ' ').trim().slice(0, 12) || 'Team';
    const startUrl = `/team/${encodeURIComponent(slug)}`;
    const iconBase = `${API_PREFIX}/public/guest/icon.svg?org=${encodeURIComponent(slug)}`;

    const manifest = {
      id: startUrl,
      name: `${name} — Staff & Manager`,
      short_name: short,
      description: `Daily schedule, clients, stock & shift tracker for ${name} team.`,
      start_url: startUrl,
      scope: startUrl,
      display: 'standalone',
      display_override: ['standalone', 'minimal-ui'],
      background_color: '#171017',
      theme_color: '#2a1520',
      orientation: 'portrait-primary',
      icons: [
        { src: iconBase, sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        { src: `${iconBase}&maskable=1`, sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
      ],
    };

    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('application/manifest+json');
    res.send(JSON.stringify(manifest));
  }),
);

publicApp.post(
  `${API_PREFIX}/public/staff/pin-login`,
  asyncHandler(async (req, res) => {
    const orgSlug = String(req.body?.orgSlug ?? '').trim();
    const staffCode = String(req.body?.staffCode ?? '').trim().toUpperCase();
    const pin = String(req.body?.pin ?? '').trim();

    if (!orgSlug || !staffCode || !pin) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Salon, Staff ID, and PIN are required.' },
      });
      return;
    }

    const org = await findOrganizationByIdOrSlug(orgSlug);
    if (!org) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Salon not found.' } });
      return;
    }

    const sb = getSupabaseAdmin();
    let { data: members, error } = await sb
      .from('org_member')
      .select('id, profile_id, role, job_title, stats, staff_code, pin_hash, profile:profile_id(full_name)')
      .eq('org_id', org.id);

    if (error && String(error.message ?? '').includes('staff_code')) {
      const fb = await sb
        .from('org_member')
        .select('id, profile_id, role, job_title, stats, profile:profile_id(full_name)')
        .eq('org_id', org.id);
      members = fb.data;
      error = fb.error;
    }
    if (error) throw error;

    const match = (members ?? []).find((m) => {
      const code = String(m.staff_code ?? m.stats?.staff_code ?? '').trim().toUpperCase();
      return code && code === staffCode;
    });

    const storedHash = match ? match.pin_hash ?? match.stats?.pin_hash ?? null : null;
    if (!match || !verifyPin(pin, storedHash)) {
      res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid Staff ID or PIN.' },
      });
      return;
    }

    const { data: branchRows } = await sb
      .from('org_member_branch')
      .select('branch_id')
      .eq('member_id', match.id);
    const branchIds = (branchRows ?? []).map((b) => b.branch_id).filter(Boolean);

    const name = match.profile?.full_name || staffCode;
    const roleMap = { OWNER: 'owner', STAFF: 'staff', MANAGER: 'manager', RECEPTIONIST: 'staff', TEAM: 'staff' };
    const apiRole = roleMap[String(match.role ?? 'TEAM').toUpperCase()] ?? 'staff';

    const token = signStaffToken({
      orgId: org.id,
      orgSlug: org.slug,
      memberId: match.id,
      profileId: match.profile_id,
      role: apiRole,
      staffCode,
      name,
      branchIds,
    });

    res.json({
      token,
      staff: {
        id: match.id,
        profileId: match.profile_id,
        name,
        role: apiRole,
        jobTitle: match.job_title ?? 'Stylist',
        staffCode,
        orgId: org.id,
        orgSlug: org.slug,
        orgName: org.name,
      },
    });
  }),
);

export default publicApp;