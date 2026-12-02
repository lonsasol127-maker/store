import { API_PREFIX } from '@lon-crm/shared';
import express from 'express';
import verifyToken from '../Middlewares/verifyToken.js';
import attachTenantContext from '../Middlewares/attachTenantContext.js';
import requireManagerOrOwner from '../Middlewares/requireManagerOrOwner.js';
import { requirePermission } from '../middleware/requirePermission.js';
import { requireDatabase } from '../lib/requireDatabase.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { skipUnlessApiPrefix } from '../Middlewares/skipUnlessApiPrefix.js';
import * as whatsappService from '../services/whatsappService.js';
import * as whatsappInboxService from '../services/whatsappInboxService.js';

const whatsappApp = express.Router();

whatsappApp.use(skipUnlessApiPrefix);
whatsappApp.use(verifyToken);
whatsappApp.use(requireDatabase);
whatsappApp.use(attachTenantContext);

whatsappApp.get(
  `${API_PREFIX}/whatsapp/integration`,
  asyncHandler(async (req, res) => {
    res.json(await whatsappService.getOrgWhatsAppIntegration(req.context.orgId));
  }),
);

whatsappApp.patch(
  `${API_PREFIX}/whatsapp/integration`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    res.json(await whatsappService.saveOrgWhatsAppIntegration(req.context.orgId, req.body ?? {}));
  }),
);

whatsappApp.delete(
  `${API_PREFIX}/whatsapp/integration`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    res.json(await whatsappService.disconnectOrgWhatsAppIntegration(req.context.orgId));
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/embedded-signup/complete`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      res.json(await whatsappService.completeEmbeddedSignup(req.context.orgId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Embedded Signup completion failed' } });
    }
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/register-phone`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      res.json(await whatsappService.registerOrgWhatsAppPhone(req.context.orgId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Phone registration failed' } });
    }
  }),
);

whatsappApp.get(
  `${API_PREFIX}/whatsapp/status`,
  asyncHandler(async (req, res) => {
    res.json(await whatsappService.getOrgWhatsAppDashboard(req.context.orgId));
  }),
);

whatsappApp.get(
  `${API_PREFIX}/whatsapp/templates`,
  asyncHandler(async (req, res) => {
    try {
      res.json(await whatsappService.listTemplates(req.context.orgId));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not load templates' } });
    }
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/templates`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    try {
      res.status(201).json(await whatsappService.createTemplate(req.context.orgId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not create template' } });
    }
  }),
);

whatsappApp.delete(
  `${API_PREFIX}/whatsapp/templates`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    try {
      const name = String(req.query.name ?? req.body?.name ?? '').trim();
      const hsmId = String(req.query.hsmId ?? req.body?.hsmId ?? '').trim() || undefined;
      res.json(await whatsappService.deleteTemplate(req.context.orgId, { name, hsmId }));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not delete template' } });
    }
  }),
);

whatsappApp.patch(
  `${API_PREFIX}/whatsapp/templates/assignments`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    res.json(await whatsappService.saveTemplateAssignments(req.context.orgId, req.body ?? {}));
  }),
);

whatsappApp.get(
  `${API_PREFIX}/whatsapp/inbox`,
  asyncHandler(async (req, res) => {
    res.json(await whatsappInboxService.getInboxSnapshot(req.context.orgId));
  }),
);

whatsappApp.get(
  `${API_PREFIX}/whatsapp/inbox/summary`,
  asyncHandler(async (req, res) => {
    res.json(await whatsappInboxService.getInboxSummary(req.context.orgId));
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/inbox/reply`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    try {
      const body = req.body ?? {};
      res.json(
        await whatsappInboxService.sendInboxReply(req.context.orgId, {
          waId: body.waId,
          text: body.text,
          contactName: body.contactName,
          phoneDisplay: body.phoneDisplay,
        }),
      );
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not send reply' } });
    }
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/inbox/new`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    try {
      const body = req.body ?? {};
      res.json(
        await whatsappInboxService.sendInboxReply(req.context.orgId, {
          waId: body.phone,
          text: body.message,
          contactName: body.name,
          phoneDisplay: body.phoneDisplay,
        }),
      );
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not start WhatsApp chat' } });
    }
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/inbox/template`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    try {
      res.json(await whatsappService.sendTestMessage(req.context.orgId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Template send failed' } });
    }
  }),
);

whatsappApp.patch(
  `${API_PREFIX}/whatsapp/inbox/thread`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    await whatsappInboxService.setThreadStatus(req.context.orgId, body.waId, {
      status: body.status,
      unreadCount: body.unreadCount,
    });
    res.json({ ok: true });
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/test`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    try {
      res.json(await whatsappService.sendTestMessage(req.context.orgId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Test send failed' } });
    }
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/broadcast`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    try {
      res.json(await whatsappService.broadcastTemplate(req.context.orgId, req.body ?? {}));
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Broadcast failed' } });
    }
  }),
);

whatsappApp.post(
  `${API_PREFIX}/whatsapp/appointment-reminders`,
  requirePermission('marketing:write'),
  asyncHandler(async (req, res) => {
    res.json(await whatsappService.sendAppointmentReminders(req.context.orgId, req.body ?? {}));
  }),
);

export default whatsappApp;