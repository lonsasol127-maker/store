import { API_PREFIX } from '@lon-crm/shared';
import express from 'express';
import verifyToken from '../Middlewares/verifyToken.js';
import attachTenantContext from '../Middlewares/attachTenantContext.js';
import requireManagerOrOwner from '../Middlewares/requireManagerOrOwner.js';
import { requireDatabase } from '../lib/requireDatabase.js';
import { resolveBranchId } from '../lib/resolveBranch.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import * as staffMemberService from '../services/staffMemberService.js';
import * as staffMemberUpdateService from '../services/staffMemberUpdateService.js';
import * as passwordResetService from '../services/passwordResetService.js';
import * as staffService from '../services/staffService.js';
import * as staffSelfService from '../services/staffSelfService.js';
import { subscribeOrgEvents } from '../lib/realtimeHub.js';
import { skipUnlessApiPrefix } from '../Middlewares/skipUnlessApiPrefix.js';

const staffApp = express.Router();

staffApp.use(skipUnlessApiPrefix);
staffApp.use(verifyToken);
staffApp.use(requireDatabase);
staffApp.use(attachTenantContext);

staffApp.get(
  `${API_PREFIX}/events/stream`,
  (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const myMemberId = req.context.memberId ?? null;
    const isStaff = req.context.role === 'staff' || req.context.role === 'team';

    const unsubscribe = subscribeOrgEvents(req.context.orgId, (ev) => {
      if (isStaff && myMemberId && ev.staffMemberId && ev.staffMemberId !== myMemberId) {
        return;
      }
      res.write(`event: ${ev.type ?? 'appointment'}\ndata: ${JSON.stringify(ev)}\n\n`);
    });

    const hb = setInterval(() => {
      res.write(': ping\n\n');
    }, 25_000);

    req.on('close', () => {
      clearInterval(hb);
      unsubscribe();
    });
  },
);

staffApp.get(
  `${API_PREFIX}/staff`,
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
    res.json(await staffService.getStaffPayroll(req.context.orgId, branchId));
  }),
);

staffApp.get(
  `${API_PREFIX}/staff/me/dashboard`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.query.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    res.json(await staffSelfService.getSelfDashboard(req.context, branchId));
  }),
);

staffApp.post(
  `${API_PREFIX}/staff/me/check-in`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.body?.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    res.json(await staffSelfService.checkInSelf(req.context, branchId));
  }),
);

staffApp.post(
  `${API_PREFIX}/staff/me/check-out`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.body?.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    res.json(await staffSelfService.checkOutSelf(req.context, branchId));
  }),
);

staffApp.post(
  `${API_PREFIX}/staff/me/leave-request`,
  asyncHandler(async (req, res) => {
    const branchId = await resolveBranchId(
      req.context.orgId,
      req.body?.branchId,
      req.context.branchId,
      req.context.branchIds,
    );
    res.json(await staffSelfService.requestLeaveSelf(req.context, branchId, req.body ?? {}));
  }),
);

staffApp.get(
  `${API_PREFIX}/staff/members`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    res.json({ members: await staffMemberService.listStaffMembers(req.context.orgId) });
  }),
);

staffApp.post(
  `${API_PREFIX}/staff/members`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    const member = await staffMemberService.addStaffMember(req.context, req.body ?? {});
    res.status(201).json({ message: 'staff member added', member });
  }),
);

staffApp.patch(
  `${API_PREFIX}/staff/members/:memberId`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const member = await staffMemberUpdateService.updateStaffMember(
        req.context,
        req.params.memberId,
        req.body ?? {},
      );
      res.json({ member });
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not update staff' } });
    }
  }),
);

staffApp.post(
  `${API_PREFIX}/staff/members/:memberId/reset-password`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const result = await passwordResetService.resetStaffMemberPassword(
        req.context,
        req.params.memberId,
        req.body ?? {},
      );
      res.json(result);
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not reset password' } });
    }
  }),
);

staffApp.post(
  `${API_PREFIX}/staff/members/:memberId/dismiss-reset`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const result = await passwordResetService.dismissStaffPasswordReset(
        req.context,
        req.params.memberId,
      );
      res.json(result);
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not dismiss request' } });
    }
  }),
);

staffApp.delete(
  `${API_PREFIX}/staff/members/:memberId`,
  requireManagerOrOwner,
  asyncHandler(async (req, res) => {
    try {
      const result = await staffMemberUpdateService.removeStaffMember(req.context, req.params.memberId);
      res.json(result);
    } catch (e) {
      res.status(e.status ?? 500).json({ error: { message: e.message ?? 'Could not remove staff' } });
    }
  }),
);

export default staffApp;