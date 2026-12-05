import { API_PREFIX } from '@lon-crm/shared';
import express from 'express';
import verifyToken from '../Middlewares/verifyToken.js';
import attachTenantContext from '../Middlewares/attachTenantContext.js';
import requireManagerOrOwner from '../Middlewares/requireManagerOrOwner.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { requireDatabase } from '../lib/requireDatabase.js';
import { resolveBranchId } from '../lib/resolveBranch.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import * as branchService from '../services/branchService.js';
import * as calendarService from '../services/calendarService.js';
import * as posService from '../services/posService.js';
import * as posChargeService from '../services/posChargeService.js';
import * as customerService from '../services/customerService.js';
import * as inventoryService from '../services/inventoryService.js';
import * as marketingService from '../services/marketingService.js';
import * as aiService from '../services/aiService.js';
import * as catalogService from '../services/catalogService.js';
import * as customerCreateService from '../services/customerCreateService.js';
import * as customerUpdateService from '../services/customerUpdateService.js';
import * as notificationsService from '../services/notificationsService.js';
import * as guestCatalogService from '../services/guestCatalogService.js';
import * as crmModel from '../models/crmModel.js';
import { invalidateOrganizationLookup } from '../models/tenantModel.js';
import { clearMembershipCache } from '../lib/membershipCache.js';
import { clearBootstrapCache } from '../services/tenantBootstrapService.js';
import { skipUnlessApiPrefix } from '../Middlewares/skipUnlessApiPrefix.js';

const modulesApp = express.Router();

modulesApp.use(skipUnlessApiPrefix);
modulesApp.use(verifyToken);
modulesApp.use(requireDatabase);
modulesApp.use(attachTenantContext);

modulesApp.get(
  `${API_PREFIX}/branches`,
  asyncHandler(async (req, res) => {
    res.json(await branchService.listBranches(req.context.orgId));
  }),
);

modulesApp.get(
  `${API_PREFIX}/calendar`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.query.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    if (!branchId) {
      res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'No branch available' } });
      return;
    }
    const dayOffset = Number(req.query.dayOffset ?? 0);
    res.json(await calendarService.getCalendar(req.context.orgId, branchId, dayOffset));
  }),
);

modulesApp.post(
  `${API_PREFIX}/calendar/appointments`,
  requirePermission('calendar:write'),
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.body?.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    if (!branchId) {
      res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'No branch available' } });
      return;
    }
    try {
      const appt = await calendarService.createAppointment(req.context.orgId, branchId, req.body ?? {});
      res.status(201).json(appt);
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not create appointment' } });
    }
  }),
);

modulesApp.patch(
  `${API_PREFIX}/calendar/appointments/:id`,
  requirePermission('calendar:write'),
  asyncHandler(async (req, res) => {
    try {
      const appt = await calendarService.patchAppointmentStatus(
        req.context.orgId,
        req.params.id,
        req.body?.status,
      );
      res.json(appt);
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not update appointment' } });
    }
  }),
);

modulesApp.get(
  `${API_PREFIX}/catalog/services`,
  asyncHandler(async (req, res) => {
    res.json({ services: await catalogService.listCatalogServices(req.context.orgId) });
  }),
);

modulesApp.post(
  `${API_PREFIX}/catalog`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const item = await catalogService.createCatalogItem(req.context.orgId, req.body ?? {});
      res.status(201).json({ item });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not create catalog item' } });
    }
  }),
);

modulesApp.patch(
  `${API_PREFIX}/catalog/:id`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const item = await catalogService.updateCatalogItem(req.context.orgId, req.params.id, req.body ?? {});
      res.json({ item });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not update catalog item' } });
    }
  }),
);

modulesApp.delete(
  `${API_PREFIX}/catalog/:id`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const result = await catalogService.deleteCatalogItem(req.context.orgId, req.params.id);
      res.json(result);
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not delete catalog item' } });
    }
  }),
);

modulesApp.post(
  `${API_PREFIX}/customers`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const customer = await customerCreateService.createCustomer(
        req.context.orgId,
        req.body ?? {},
        req.context.branchId,
      );
      res.status(201).json({ customer });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not create customer' } });
    }
  }),
);

modulesApp.post(
  `${API_PREFIX}/pos/charge`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.body?.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    if (!branchId) {
      res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'No branch available' } });
      return;
    }
    try {
      res.status(201).json(await posChargeService.chargePos(req.context.orgId, branchId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not record charge' } });
    }
  }),
);

modulesApp.get(
  `${API_PREFIX}/pos/catalog`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.query.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    if (!branchId) {
      res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'No branch available' } });
      return;
    }
    res.json(await posService.getPosCatalog(req.context.orgId, branchId));
  }),
);

modulesApp.get(
  `${API_PREFIX}/customers`,
  asyncHandler(async (req, res) => {
    res.json(
      await customerService.listCustomers(req.context.orgId, {
        q: String(req.query.q ?? ''),
        tier: String(req.query.tier ?? 'all'),
      }),
    );
  }),
);

modulesApp.get(
  `${API_PREFIX}/customers/:id/history`,
  asyncHandler(async (req, res) => {
    try {
      res.json(await customerService.getCustomerHistory(req.context.orgId, req.params.id));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not load customer history' } });
    }
  }),
);

modulesApp.patch(
  `${API_PREFIX}/customers/:id`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const customer = await customerUpdateService.updateCustomer(
        req.context.orgId,
        req.params.id,
        req.body ?? {},
      );
      res.json({ customer });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not update customer' } });
    }
  }),
);

modulesApp.delete(
  `${API_PREFIX}/customers/:id`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const result = await customerUpdateService.deleteCustomer(req.context.orgId, req.params.id);
      res.json(result);
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not delete customer' } });
    }
  }),
);

modulesApp.get(
  `${API_PREFIX}/notifications`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.query.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    if (!branchId) {
      res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'No branch available' } });
      return;
    }
    res.json(
      await notificationsService.getNotifications(req.context.orgId, branchId, {
        role: req.context.role,
        profileId: req.context.profileId,
        memberId: req.context.memberId ?? null,
        staffAccess: req.context.staffAccess,
      }),
    );
  }),
);

modulesApp.get(
  `${API_PREFIX}/settings/staff-access`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const staffAccess = await crmModel.getStaffAccessSettings(req.context.orgId);
    res.json({ staffAccess });
  }),
);

modulesApp.patch(
  `${API_PREFIX}/settings/staff-access`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const staffAccess = await crmModel.saveStaffAccessSettings(
      req.context.orgId,
      req.body?.staffAccess ?? req.body ?? {},
    );
    invalidateOrganizationLookup(req.context.orgId, req.context.orgSlug);
    clearMembershipCache();
    clearBootstrapCache();
    res.json({ staffAccess });
  }),
);

modulesApp.get(
  `${API_PREFIX}/inventory`,
  requirePermission('inventory:read'),
  asyncHandler(async (req, res) => {
    res.json(await inventoryService.getInventory(req.context.orgId));
  }),
);

modulesApp.get(
  `${API_PREFIX}/marketing`,
  requirePermission('marketing:read'),
  asyncHandler(async (req, res) => {
    res.json(await marketingService.getMarketing(req.context.orgId));
  }),
);

modulesApp.get(
  `${API_PREFIX}/ai/studio`,
  requirePermission('ai:read'),
  asyncHandler(async (req, res) => {
    res.json(await aiService.getAiStudio(req.context.orgId));
  }),
);

modulesApp.get(
  `${API_PREFIX}/ai/service-suggestions`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const mainSlug = String(req.query.mainSlug ?? '').trim();
      res.json(await aiService.getServiceSuggestionsForMain(mainSlug));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not load suggestions' } });
    }
  }),
);

modulesApp.post(
  `${API_PREFIX}/catalog/services/bulk`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      res.json(await catalogService.bulkImportServices(req.context.orgId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({
        error: {
          message: e.message ?? 'Import failed',
          details: e.details,
        },
      });
    }
  }),
);

modulesApp.get(
  `${API_PREFIX}/guest/settings`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    res.json(await guestCatalogService.getOwnerGuestSettings(req.context.orgId));
  }),
);

modulesApp.put(
  `${API_PREFIX}/guest/categories`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const categories = Array.isArray(req.body?.categories) ? req.body.categories : [];
    res.json({ categories: await guestCatalogService.saveOwnerGuestCategories(req.context.orgId, categories) });
  }),
);

modulesApp.post(
  `${API_PREFIX}/guest/categories`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const category = await guestCatalogService.createOwnerGuestCategory(req.context.orgId, req.body ?? {});
      res.status(201).json({ category });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not create category' } });
    }
  }),
);

modulesApp.patch(
  `${API_PREFIX}/guest/categories/:id`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const category = await guestCatalogService.updateOwnerGuestCategory(
        req.context.orgId,
        req.params.id,
        req.body ?? {},
      );
      res.json({ category });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not update category' } });
    }
  }),
);

modulesApp.delete(
  `${API_PREFIX}/guest/categories/:id`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      res.json(await guestCatalogService.deleteOwnerGuestCategory(req.context.orgId, req.params.id));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not delete category' } });
    }
  }),
);

modulesApp.put(
  `${API_PREFIX}/guest/flash-banners`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const banners = Array.isArray(req.body?.banners) ? req.body.banners : [];
    res.json({ flashBanners: await guestCatalogService.saveOwnerFlashBanners(req.context.orgId, banners) });
  }),
);

modulesApp.put(
  `${API_PREFIX}/guest/packages`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const packages = Array.isArray(req.body?.packages) ? req.body.packages : [];
    res.json({ packages: await guestCatalogService.saveOwnerGuestPackages(req.context.orgId, packages) });
  }),
);

modulesApp.put(
  `${API_PREFIX}/guest/branch-hours`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const branchId = String(req.body?.branchId ?? '');
    const hours = Array.isArray(req.body?.hours) ? req.body.hours : [];
    if (!branchId) {
      res.status(400).json({ error: { message: 'branchId required' } });
      return;
    }
    await guestCatalogService.saveOwnerBranchHours(branchId, hours);
    res.json({ ok: true });
  }),
);

export default modulesApp;