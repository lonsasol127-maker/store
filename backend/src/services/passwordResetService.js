import { getSupabaseAdmin } from '../lib/supabase.js';
import * as crmModel from '../models/crmModel.js';
import * as platformRequestModel from '../models/platformRequestModel.js';
import { setAuthUserPasswordById } from './authUserService.js';

const ipBuckets = new Map();
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_MAX_REQUESTS = 15;

const GENERIC_RESPONSE = {
  ok: true,
  message:
    'If an account exists for that email, a password reset request has been sent to your salon admin or superadmin.',
};

function allowIp(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const entry = ipBuckets.get(key);
  if (!entry || now - entry.start > IP_WINDOW_MS) {
    ipBuckets.set(key, { start: now, count: 1 });
    return true;
  }
  if (entry.count >= IP_MAX_REQUESTS) return false;
  entry.count += 1;
  return true;
}

async function isPlatformAdminUser(profileId) {
  const sb = getSupabaseAdmin();
  const [{ data: adminRow }, { data: opRow }] = await Promise.all([
    sb.from('admin_users').select('user_id').eq('user_id', profileId).maybeSingle(),
    sb
      .from('platform_operator')
      .select('id')
      .eq('profile_id', profileId)
      .eq('is_active', true)
      .maybeSingle(),
  ]);
  return Boolean(adminRow?.user_id || opRow?.id);
}

/**
 * Public "Forgot password?" submission:
 * - OWNER or MANAGER -> routed to Superadmin (`platform_request` with kind='PASSWORD_RESET')
 * - TEAM / RECEPTIONIST -> routed to that org's Owner & Managers (`org_member.stats.passwordReset`)
 * - Superadmin, unknown email, or Customer App user -> silently returns generic success.
 */
export async function submitForgotPasswordRequest(body, { ip } = {}) {
  const email = String(body?.email ?? '').trim().toLowerCase();
  const note = String(body?.note ?? '').trim().slice(0, 240) || null;

  if (!email || !email.includes('@')) {
    const err = new Error('Please enter a valid email address');
    err.status = 400;
    throw err;
  }

  if (!allowIp(ip)) {
    const err = new Error('Too many reset requests. Please wait a few minutes.');
    err.status = 429;
    throw err;
  }

  const sb = getSupabaseAdmin();
  const { data: prof, error: profErr } = await sb
    .from('profile')
    .select('id, email, full_name')
    .eq('email', email)
    .maybeSingle();

  if (profErr) throw profErr;
  if (!prof?.id) return GENERIC_RESPONSE;

  if (await isPlatformAdminUser(prof.id)) {
    return GENERIC_RESPONSE;
  }

  const { data: memberships, error: memErr } = await sb
    .from('org_member')
    .select('id, org_id, role, stats, organization:org_id(id, name, slug)')
    .eq('profile_id', prof.id);

  if (memErr) throw memErr;
  const rows = memberships ?? [];
  if (rows.length === 0) return GENERIC_RESPONSE;

  const ownerOrManager =
    rows.find((r) => r.role === 'OWNER') ?? rows.find((r) => r.role === 'MANAGER');

  if (ownerOrManager) {
    const { data: existing } = await sb
      .from('platform_request')
      .select('id, payload')
      .eq('requested_by_id', prof.id)
      .eq('status', 'PENDING');

    const alreadyPending = (existing ?? []).some(
      (r) => r.payload?.kind === 'PASSWORD_RESET',
    );
    if (!alreadyPending) {
      const orgName = ownerOrManager.organization?.name ?? 'Organization';
      const roleLabel = ownerOrManager.role === 'OWNER' ? 'Owner' : 'Manager';
      await platformRequestModel.createRequest({
        orgId: ownerOrManager.org_id,
        requestedById: prof.id,
        type: 'OTHER',
        title: `Password reset — ${prof.full_name || email} (${roleLabel})`,
        description: note,
        payload: {
          kind: 'PASSWORD_RESET',
          targetUserId: prof.id,
          orgMemberId: ownerOrManager.id,
          email,
          fullName: prof.full_name || email,
          role: ownerOrManager.role,
          orgName,
          requestedAt: new Date().toISOString(),
        },
      });
    }
    return GENERIC_RESPONSE;
  }

  const nowIso = new Date().toISOString();
  const staffRows = rows.filter((r) => r.role === 'TEAM' || r.role === 'RECEPTIONIST');
  await Promise.all(
    staffRows.map((m) => {
      const stats = { ...(m.stats ?? {}) };
      stats.passwordReset = {
        pending: true,
        requestedAt: nowIso,
        note,
      };
      return sb.from('org_member').update({ stats }).eq('id', m.id);
    }),
  );

  return GENERIC_RESPONSE;
}

/** Owner or Manager sets a temporary password for a staff member in their org. */
export async function resetStaffMemberPassword(ctx, memberId, body) {
  const password = String(body?.password ?? '');
  if (password.length < 6) {
    const err = new Error('Temporary password must be at least 6 characters');
    err.status = 400;
    throw err;
  }

  const member = await crmModel.getOrgMember(ctx.orgId, memberId);
  if (!member) {
    const err = new Error('Staff member not found');
    err.status = 404;
    throw err;
  }
  if (member.role === 'OWNER') {
    const err = new Error('Owners must reset their password through Superadmin');
    err.status = 403;
    throw err;
  }
  if (ctx.role === 'manager' && member.role === 'MANAGER') {
    const err = new Error('Managers cannot reset another manager password');
    err.status = 403;
    throw err;
  }
  if (await isPlatformAdminUser(member.profile_id)) {
    const err = new Error('Cannot reset a superadmin account from here');
    err.status = 403;
    throw err;
  }

  await setAuthUserPasswordById(member.profile_id, password);

  const stats = { ...(member.stats ?? {}) };
  if (stats.passwordReset) {
    delete stats.passwordReset;
    await crmModel.updateOrgMember(ctx.orgId, memberId, { stats });
  }

  return {
    reset: true,
    memberId: member.id,
    fullName: member.profile?.full_name ?? 'Staff',
    email: member.profile?.email ?? '',
  };
}

/** Owner or Manager dismisses a pending staff password reset flag without changing password. */
export async function dismissStaffPasswordReset(ctx, memberId) {
  const member = await crmModel.getOrgMember(ctx.orgId, memberId);
  if (!member) {
    const err = new Error('Staff member not found');
    err.status = 404;
    throw err;
  }
  const stats = { ...(member.stats ?? {}) };
  if (stats.passwordReset) {
    delete stats.passwordReset;
    await crmModel.updateOrgMember(ctx.orgId, memberId, { stats });
  }
  return { dismissed: true, memberId: member.id };
}

/** Superadmin: list pending Owner/Manager password reset requests. */
export async function listSuperadminPasswordResetRequests() {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('platform_request')
    .select('*')
    .eq('status', 'PENDING')
    .order('created_at', { ascending: false });
  if (error) throw error;

  return (data ?? [])
    .filter((r) => r.payload?.kind === 'PASSWORD_RESET')
    .map((r) => ({
      id: r.id,
      orgId: r.org_id,
      orgName: r.payload?.orgName ?? 'Organization',
      targetUserId: r.payload?.targetUserId ?? r.requested_by_id,
      email: r.payload?.email ?? '',
      fullName: r.payload?.fullName ?? r.title,
      role: r.payload?.role ?? 'OWNER',
      note: r.description ?? null,
      createdAt: r.created_at,
    }));
}

/** Superadmin: set temporary password for an Owner/Manager reset request. */
export async function resolveSuperadminPasswordReset(requestId, reviewerId, body) {
  const password = String(body?.password ?? '');
  if (password.length < 6) {
    const err = new Error('Temporary password must be at least 6 characters');
    err.status = 400;
    throw err;
  }

  const reqRow = await platformRequestModel.findById(requestId);
  if (!reqRow || reqRow.payload?.kind !== 'PASSWORD_RESET') {
    const err = new Error('Password reset request not found');
    err.status = 404;
    throw err;
  }
  if (reqRow.status !== 'PENDING') {
    const err = new Error('Password reset request is no longer pending');
    err.status = 409;
    throw err;
  }

  const targetUserId = reqRow.payload?.targetUserId ?? reqRow.requestedById;
  await setAuthUserPasswordById(targetUserId, password);

  await platformRequestModel.decideRequest(requestId, {
    status: 'APPROVED',
    reviewedBy: reviewerId,
    reviewNote: String(body?.reviewNote ?? '').trim() || 'Temporary password issued by Superadmin',
  });

  return {
    reset: true,
    id: reqRow.id,
    fullName: reqRow.payload?.fullName ?? '',
    email: reqRow.payload?.email ?? '',
  };
}

/** Superadmin: dismiss an Owner/Manager password reset request. */
export async function dismissSuperadminPasswordReset(requestId, reviewerId, body) {
  const reqRow = await platformRequestModel.findById(requestId);
  if (!reqRow || reqRow.payload?.kind !== 'PASSWORD_RESET') {
    const err = new Error('Password reset request not found');
    err.status = 404;
    throw err;
  }
  await platformRequestModel.decideRequest(requestId, {
    status: 'REJECTED',
    reviewedBy: reviewerId,
    reviewNote: String(body?.reviewNote ?? '').trim() || 'Dismissed by Superadmin',
  });
  return { dismissed: true, id: reqRow.id };
}
