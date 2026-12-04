import { resolveGuestBranding } from '../lib/orgBranding.js';
import { getSupabaseAdmin } from '../lib/supabase.js';
import * as crmModel from '../models/crmModel.js';
import { clearMembershipCache } from '../lib/membershipCache.js';
import { invalidateOrganizationLookup } from '../models/tenantModel.js';
import { clearBootstrapCache } from './tenantBootstrapService.js';
import * as guestMediaService from './guestMediaService.js';
import * as platformGuestAppBrandingModel from '../models/platformGuestAppBrandingModel.js';
import * as accessRequestModel from '../models/accessRequestModel.js';
import * as platformRequestModel from '../models/platformRequestModel.js';
import { applyApprovedPlatformRequest } from './decidePlatformRequest.js';
import { provisionOwnerOrg } from './ownerOrgProvisionService.js';

async function resolveAuthUserIdForAccessRequest(row) {
  if (row.authUserId) {
    return { userId: row.authUserId, invited: false };
  }

  const sb = getSupabaseAdmin();
  const email = String(row.email).trim().toLowerCase();
  const { data: prof } = await sb.from('profile').select('id').eq('email', email).maybeSingle();
  if (prof?.id) {
    return { userId: prof.id, invited: false };
  }

  const err = new Error(
    'No login account linked to this request. Ask the applicant to submit a new request with a password.',
  );
  err.status = 400;
  err.code = 'NO_AUTH_USER';
  throw err;
}

export async function listOrganizations() {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('organization')
    .select('id, name, slug, vertical, created_at, settings')
    .order('created_at', { ascending: false });
  if (error) throw error;
  const orgRows = data ?? [];
  return orgRows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    vertical: row.vertical,
    createdAt: row.created_at,
    disconnected: Boolean(row.settings?.disconnected),
    disconnectedAt: row.settings?.disconnectedAt ?? null,
    disconnectedReason: row.settings?.disconnectedReason ?? null,
  }));
}

export async function getGuestAppBranding(vertical = 'SALON') {
  return platformGuestAppBrandingModel.getPlatformGuestAppBranding(vertical);
}

export async function saveGuestAppBranding(vertical, { logoUrl }, reviewerId = null) {
  return platformGuestAppBrandingModel.upsertPlatformGuestAppLogo(vertical, logoUrl, reviewerId);
}

export async function uploadGuestAppBrandingLogo(vertical, dataUrl) {
  return guestMediaService.uploadPlatformGuestImage(vertical, { dataUrl, folder: 'branding' });
}

export async function getOrganization(orgId) {
  const sb = getSupabaseAdmin();
  const { data: row, error } = await sb
    .from('organization')
    .select('id, name, slug, vertical, created_at, settings')
    .eq('id', orgId)
    .maybeSingle();
  if (error) throw error;
  if (!row) {
    const err = new Error('Organization not found');
    err.status = 404;
    throw err;
  }
  const [platformLogo, branches, staffRes, serviceRes, customerRes] = await Promise.all([
    platformGuestAppBrandingModel.getPlatformGuestAppLogo(row.vertical ?? 'SALON'),
    crmModel.listBranches(row.id),
    sb.from('org_member').select('id', { count: 'exact', head: true }).eq('org_id', row.id),
    sb
      .from('catalog_item')
      .select('id', { count: 'exact', head: true })
      .eq('org_id', row.id)
      .eq('item_type', 'SERVICE'),
    sb.from('customer').select('id', { count: 'exact', head: true }).eq('org_id', row.id),
  ]);
  const resolved = resolveGuestBranding(
    { logoUrl: platformLogo, wordmarkLine1: null, wordmarkLine2: null },
    row.name,
    row.settings,
  );
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    vertical: row.vertical,
    createdAt: row.created_at,
    disconnected: Boolean(row.settings?.disconnected),
    disconnectedAt: row.settings?.disconnectedAt ?? null,
    disconnectedReason: row.settings?.disconnectedReason ?? null,
    guestUrl: `/s/${row.slug}`,
    branches: branches.map((b) => ({ id: b.id, name: b.name, area: b.area ?? '' })),
    counts: {
      branches: branches.length,
      staff: staffRes.count ?? 0,
      services: serviceRes.count ?? 0,
      customers: customerRes.count ?? 0,
    },
    branding: {
      logoUrl: platformLogo ?? '',
      wordmarkLine1: '',
      wordmarkLine2: '',
      displayLine1: resolved.wordmarkLine1,
      displayLine2: resolved.wordmarkLine2,
    },
  };
}

/** Disconnects or reconnects an organization (blocks CRM & public Smart Link when disconnected). */
export async function setOrganizationConnection(orgId, { connected, reason }, actorId = null) {
  const sb = getSupabaseAdmin();
  const { data: row, error } = await sb
    .from('organization')
    .select('id, slug, settings')
    .eq('id', orgId)
    .maybeSingle();
  if (error) throw error;
  if (!row) {
    const err = new Error('Organization not found');
    err.status = 404;
    throw err;
  }

  const prevSettings = row.settings && typeof row.settings === 'object' ? row.settings : {};
  const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : null;
  const now = new Date().toISOString();

  const nextSettings = connected
    ? {
        ...prevSettings,
        disconnected: false,
        disconnectedAt: null,
        disconnectedReason: null,
        reconnectedAt: now,
        reconnectedBy: actorId ?? null,
      }
    : {
        ...prevSettings,
        disconnected: true,
        disconnectedAt: now,
        disconnectedBy: actorId ?? null,
        disconnectedReason: cleanReason,
      };

  const { error: updateErr } = await sb
    .from('organization')
    .update({ settings: nextSettings, updated_at: now })
    .eq('id', row.id);
  if (updateErr) throw updateErr;

  invalidateOrganizationLookup(row.id, row.slug);
  clearMembershipCache();
  clearBootstrapCache();
  return getOrganization(row.id);
}

/** @deprecated Per-org branding removed — use saveGuestAppBranding / PATCH /admin/guest-app-branding. */
export async function updateOrganizationBranding(orgId, body = {}, reviewerId = null) {
  if (body.logoUrl != null) {
    const row = await crmModel.getOrganizationRow(orgId);
    if (!row) {
      const err = new Error('Organization not found');
      err.status = 404;
      throw err;
    }
    await saveGuestAppBranding(row.vertical ?? 'SALON', { logoUrl: body.logoUrl }, reviewerId);
  }
  return getOrganization(orgId);
}

/** @deprecated Use POST /admin/guest-app-branding/logo-upload */
export async function uploadOrganizationGuestLogo(_orgId, dataUrl) {
  return uploadGuestAppBrandingLogo('SALON', dataUrl);
}

export async function listAccessRequests(status) {
  return accessRequestModel.listByStatus(status ?? 'PENDING');
}

export async function listPlatformRequests(status) {
  return platformRequestModel.listByStatus(status ?? 'PENDING');
}

export async function getPlatformRequest(id) {
  return platformRequestModel.findById(id);
}

export async function rejectAccessRequest(id, reviewerId, reviewNote) {
  const row = await accessRequestModel.findById(id);
  if (!row) {
    const err = new Error('Request not found');
    err.status = 404;
    throw err;
  }
  if (row.status !== 'PENDING') {
    const err = new Error('Request is not pending');
    err.status = 409;
    throw err;
  }
  return accessRequestModel.decideAccessRequest(id, {
    status: 'REJECTED',
    reviewedBy: reviewerId,
    reviewNote,
  });
}

export async function approveAccessRequest(id, reviewerId, options = {}) {
  const row = await accessRequestModel.findById(id);
  if (!row) {
    const err = new Error('Request not found');
    err.status = 404;
    throw err;
  }
  if (row.status !== 'PENDING') {
    const err = new Error('Request is not pending');
    err.status = 409;
    throw err;
  }

  const createOrg = options.createOrg !== false;
  const { userId } = await resolveAuthUserIdForAccessRequest(row);
  const orgRole = 'OWNER';

  let org = null;
  if (createOrg && userId) {
    org = await provisionOwnerOrg({
      userId,
      email: row.email,
      fullName: row.fullName,
      phone: row.phone,
      companyName: row.companyName,
      vertical: options.vertical,
      orgRole,
    });
  } else if (userId) {
    const profileRow = {
      id: userId,
      email: row.email,
      full_name: row.fullName,
      updated_at: new Date().toISOString(),
    };
    if (row.phone?.trim()) {
      profileRow.phone = row.phone.trim();
    }
    await getSupabaseAdmin().from('profile').upsert(profileRow);
  }

  const updated = await accessRequestModel.decideAccessRequest(id, {
    status: 'APPROVED',
    reviewedBy: reviewerId,
    reviewNote: options.reviewNote ?? (org ? `Org ${org.slug} created` : null),
  });

  return { request: updated, org, userId };
}

export async function decidePlatformRequest(id, reviewerId, { status, reviewNote }) {
  const normalized = String(status ?? '').toUpperCase();
  if (normalized !== 'APPROVED' && normalized !== 'REJECTED') {
    const err = new Error('status must be APPROVED or REJECTED');
    err.status = 400;
    throw err;
  }

  const existing = await platformRequestModel.findById(id);
  if (!existing) {
    const err = new Error('Request not found');
    err.status = 404;
    throw err;
  }
  if (existing.status !== 'PENDING') {
    const err = new Error('Request is not pending');
    err.status = 409;
    throw err;
  }

  const updated = await platformRequestModel.decideRequest(id, {
    status: normalized,
    reviewedBy: reviewerId,
    reviewNote,
  });

  if (normalized === 'APPROVED') {
    await applyApprovedPlatformRequest(updated);
  }

  return updated;
}