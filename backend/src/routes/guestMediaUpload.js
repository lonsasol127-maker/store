import { API_PREFIX } from '@lon-crm/shared';
import express from 'express';
import verifyToken from '../Middlewares/verifyToken.js';
import attachTenantContext from '../Middlewares/attachTenantContext.js';
import requireManagerOrOwner from '../Middlewares/requireManagerOrOwner.js';
import { requireDatabase } from '../lib/requireDatabase.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import * as guestMediaService from '../services/guestMediaService.js';

const guestMediaUpload = express.Router();

guestMediaUpload.use(express.json({ limit: '4mb' }));

guestMediaUpload.post(
  `${API_PREFIX}/guest/media/upload`,
  verifyToken,
  requireDatabase,
  attachTenantContext,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const dataUrl = req.body?.dataUrl;
    const folder = req.body?.folder === 'banner' ? 'banner' : 'catalog';
    if (typeof dataUrl !== 'string' || !dataUrl.trim()) {
      res.status(400).json({ error: { message: 'dataUrl required' } });
      return;
    }
    try {
      const result = await guestMediaService.uploadOrgGuestImage(req.context.orgId, {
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

export default guestMediaUpload;