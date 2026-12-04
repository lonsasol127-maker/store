import { API_PREFIX } from '@lon-crm/shared';
import express from 'express';
import verifyPlatformAdmin from '../Middlewares/verifyPlatformAdmin.js';
import { requireDatabase } from '../lib/requireDatabase.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import * as platformAdminService from '../services/platformAdminService.js';
import * as guestCatalogService from '../services/guestCatalogService.js';
import * as guestCatalogModel from '../models/guestCatalogModel.js';
import * as platformServiceSuggestionModel from '../models/platformServiceSuggestionModel.js';
import * as guestMediaService from '../services/guestMediaService.js';
import * as passwordResetService from '../services/passwordResetService.js';

/** Superadmin only — mounted at `${API_PREFIX}/admin` (no global tenant middleware). */
const platformAdminApp = express.Router();

platformAdminApp.use(requireDatabase);
platformAdminApp.use(verifyPlatformAdmin);

platformAdminApp.get(
  '/service-suggestions',
  asyncHandler(async (req, res) => {
    const vertical = String(req.query.vertical ?? 'SALON').toUpperCase();
    const mainSlug = String(req.query.mainSlug ?? '').trim();
    if (!mainSlug) {
      res.status(400).json({ error: { message: 'mainSlug required' } });
      return;
    }
    const suggestions = await platformServiceSuggestionModel.listServiceSuggestions(vertical, mainSlug);
    res.json({ mainSlug, vertical, suggestions });
  }),
);

platformAdminApp.put(
  '/service-suggestions',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? 'SALON').toUpperCase();
    const mainSlug = String(req.body?.mainSlug ?? '').trim();
    const suggestions = Array.isArray(req.body?.suggestions) ? req.body.suggestions : [];
    if (!mainSlug) {
      res.status(400).json({ error: { message: 'mainSlug required' } });
      return;
    }
    res.json({
      suggestions: await platformServiceSuggestionModel.replaceServiceSuggestions(vertical, mainSlug, suggestions),
    });
  }),
);

platformAdminApp.post(
  '/service-suggestions/import-defaults',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? 'SALON').toUpperCase();
    res.json(await platformServiceSuggestionModel.importDefaultServiceSuggestions(vertical));
  }),
);

platformAdminApp.post(
  '/service-suggestions/bulk',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? 'SALON').toUpperCase();
    const mainSlug = String(req.body?.mainSlug ?? '').trim().toLowerCase();
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    try {
      res.json(await platformServiceSuggestionModel.bulkImportServiceSuggestions(vertical, mainSlug, records));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Bulk import failed' } });
    }
  }),
);

platformAdminApp.get(
  '/guest-categories',
  asyncHandler(async (req, res) => {
    const vertical = String(req.query.vertical ?? 'SALON').toUpperCase();
    const categories = await guestCatalogService.listPlatformGuestCategories(vertical);
    res.json({ categories, vertical });
  }),
);

platformAdminApp.post(
  '/guest-categories',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? req.query.vertical ?? 'SALON').toUpperCase();
    try {
      const category = await guestCatalogService.createPlatformGuestCategory(vertical, req.body ?? {});
      res.status(201).json({ category });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not create category' } });
    }
  }),
);

platformAdminApp.post(
  '/guest-categories/bulk',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? req.query.vertical ?? 'SALON').toUpperCase();
    const records = Array.isArray(req.body?.records) ? req.body.records : [];
    try {
      res.json(await guestCatalogModel.bulkUpsertPlatformGuestCategories(vertical, records));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Bulk import failed' } });
    }
  }),
);

platformAdminApp.patch(
  '/guest-categories/:id',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? 'SALON').toUpperCase();
    try {
      const category = await guestCatalogService.updatePlatformGuestCategory(
        req.params.id,
        vertical,
        req.body ?? {},
      );
      res.json({ category });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not update category' } });
    }
  }),
);

platformAdminApp.delete(
  '/guest-categories/:id',
  asyncHandler(async (req, res) => {
    try {
      res.json(await guestCatalogService.deletePlatformGuestCategory(req.params.id));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not delete category' } });
    }
  }),
);

platformAdminApp.get(
  '/guest-app-branding',
  asyncHandler(async (req, res) => {
    const vertical = String(req.query.vertical ?? 'SALON').toUpperCase();
    res.json({ branding: await platformAdminService.getGuestAppBranding(vertical) });
  }),
);

platformAdminApp.patch(
  '/guest-app-branding',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? 'SALON').toUpperCase();
    const reviewerId = req.platformAdmin?.id ?? req.authUser?.id ?? null;
    res.json({
      branding: await platformAdminService.saveGuestAppBranding(
        vertical,
        { logoUrl: req.body?.logoUrl },
        reviewerId,
      ),
    });
  }),
);

platformAdminApp.post(
  '/guest-app-branding/logo-upload',
  asyncHandler(async (req, res) => {
    const vertical = String(req.body?.vertical ?? 'SALON').toUpperCase();
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
      res.status(400).json({ error: { message: 'dataUrl required' } });
      return;
    }
    try {
      res.json(await platformAdminService.uploadGuestAppBrandingLogo(vertical, dataUrl.trim()));
    } catch (err) {
      const status = err.statusCode === 400 ? 400 : 500;
      res.status(status).json({ error: { message: err.message || 'Upload failed' } });
    }
  }),
);

platformAdminApp.post(
  '/media/upload',
  asyncHandler(async (req, res) => {
    const dataUrl = req.body?.dataUrl;
    const folder = req.body?.folder === 'banner' ? 'banner' : 'catalog';
    const vertical = String(req.body?.vertical ?? 'SALON').toUpperCase();
    if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
      res.status(400).json({ error: { message: 'dataUrl required' } });
      return;
    }
    try {
      const result = await guestMediaService.uploadPlatformGuestImage(vertical, {
        dataUrl: dataUrl.trim(),
        folder,
      });
      res.json(result);
    } catch (err) {
      const status = err.statusCode === 400 ? 400 : 500;
      res.status(status).json({ error: { message: err.message || 'Upload failed' } });
    }
  }),
);

platformAdminApp.get(
  '/organizations',
  asyncHandler(async (_req, res) => {
    const organizations = await platformAdminService.listOrganizations();
    res.json({ organizations });
  }),
);

platformAdminApp.get(
  '/organizations/:orgId',
  asyncHandler(async (req, res) => {
    res.json({ organization: await platformAdminService.getOrganization(req.params.orgId) });
  }),
);

platformAdminApp.patch(
  '/organizations/:orgId/branding',
  asyncHandler(async (req, res) => {
    res.json(
      await platformAdminService.updateOrganizationBranding(
        req.params.orgId,
        req.body ?? {},
        req.authUser?.id,
      ),
    );
  }),
);

platformAdminApp.post(
  '/organizations/:orgId/logo-upload',
  asyncHandler(async (req, res) => {
    const dataUrl = req.body?.dataUrl;
    if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
      res.status(400).json({ error: { message: 'dataUrl required' } });
      return;
    }
    try {
      res.json(await platformAdminService.uploadOrganizationGuestLogo(req.params.orgId, dataUrl.trim()));
    } catch (err) {
      const status = err.statusCode === 400 ? 400 : err.status === 404 ? 404 : 500;
      res.status(status).json({ error: { message: err.message || 'Upload failed' } });
    }
  }),
);

platformAdminApp.get(
  '/access-requests',
  asyncHandler(async (req, res) => {
    const status = String(req.query.status ?? 'PENDING').toUpperCase();
    const requests = await platformAdminService.listAccessRequests(status);
    res.json({ requests });
  }),
);

platformAdminApp.post(
  '/access-requests/:id/approve',
  asyncHandler(async (req, res) => {
    const reviewerId = req.authUser.id;
    const result = await platformAdminService.approveAccessRequest(req.params.id, reviewerId, {
      reviewNote: req.body?.reviewNote,
      vertical: req.body?.vertical,
      createOrg: req.body?.createOrg,
      orgRole: req.body?.orgRole ?? req.body?.role,
    });
    res.json({ message: 'access approved', ...result });
  }),
);

platformAdminApp.post(
  '/access-requests/:id/reject',
  asyncHandler(async (req, res) => {
    const reviewerId = req.authUser.id;
    const request = await platformAdminService.rejectAccessRequest(
      req.params.id,
      reviewerId,
      req.body?.reviewNote,
    );
    res.json({ message: 'access rejected', request });
  }),
);

platformAdminApp.get(
  '/platform-requests',
  asyncHandler(async (req, res) => {
    const status = String(req.query.status ?? 'PENDING').toUpperCase();
    const requests = await platformAdminService.listPlatformRequests(status);
    res.json({ requests });
  }),
);

platformAdminApp.get(
  '/platform-requests/:id',
  asyncHandler(async (req, res) => {
    const request = await platformAdminService.getPlatformRequest(req.params.id);
    if (!request) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'request not found' } });
      return;
    }
    res.json({ request });
  }),
);

platformAdminApp.post(
  '/platform-requests/:id/approve',
  asyncHandler(async (req, res) => {
    const reviewerId = req.authUser.id;
    const request = await platformAdminService.decidePlatformRequest(req.params.id, reviewerId, {
      status: 'APPROVED',
      reviewNote: req.body?.reviewNote,
    });
    res.json({ message: 'request approved', request });
  }),
);

platformAdminApp.post(
  '/platform-requests/:id/reject',
  asyncHandler(async (req, res) => {
    const reviewerId = req.authUser.id;
    const request = await platformAdminService.decidePlatformRequest(req.params.id, reviewerId, {
      status: 'REJECTED',
      reviewNote: req.body?.reviewNote,
    });
    res.json({ message: 'request rejected', request });
  }),
);

platformAdminApp.get(
  '/password-resets',
  asyncHandler(async (_req, res) => {
    const requests = await passwordResetService.listSuperadminPasswordResetRequests();
    res.json({ requests });
  }),
);

platformAdminApp.post(
  '/password-resets/:id/reset',
  asyncHandler(async (req, res) => {
    const reviewerId = req.authUser.id;
    const result = await passwordResetService.resolveSuperadminPasswordReset(
      req.params.id,
      reviewerId,
      req.body ?? {},
    );
    res.json(result);
  }),
);

platformAdminApp.post(
  '/password-resets/:id/dismiss',
  asyncHandler(async (req, res) => {
    const reviewerId = req.authUser.id;
    const result = await passwordResetService.dismissSuperadminPasswordReset(
      req.params.id,
      reviewerId,
      req.body ?? {},
    );
    res.json(result);
  }),
);

export function mountPlatformAdminRoutes(apiRouter) {
  apiRouter.use(`${API_PREFIX}/admin`, platformAdminApp);
}

export default platformAdminApp;