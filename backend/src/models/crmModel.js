import { normalizeStaffAccess } from '@lon-crm/shared';
import { getSupabaseAdmin } from '../lib/supabase.js';

function sb() {
  return getSupabaseAdmin();
}

const APPT_PULSE_COLUMNS =
  'id, branch_id, staff_member_id, customer_name, service_name, starts_at, duration_hours, status, price';

export async function listBranches(orgId) {
  const { data, error } = await sb()
    .from('branch')
    .select('id, name, area, pricing_factor, is_active')
    .eq('org_id', orgId)
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return (data ?? []).map((b) => ({
    id: b.id,
    name: b.name,
    area: b.area,
    factor: Number(b.pricing_factor ?? 1),
  }));
}

export async function getOrgGstin(orgId) {
  const { data } = await sb().from('organization').select('gstin').eq('id', orgId).maybeSingle();
  return data?.gstin ?? null;
}

export async function getOrganizationRow(orgId) {
  const { data, error } = await sb()
    .from('organization')
    .select('id, name, slug, vertical, settings')
    .eq('id', orgId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

function isMissingTable(error) {
  return error?.code === '42P01' || /does not exist/i.test(String(error?.message ?? ''));
}

function mapGuestBrandingRow(data) {
  if (!data) return null;
  return {
    orgId: data.org_id,
    logoUrl: data.logo_url ?? null,
    wordmarkLine1: data.wordmark_line1 ?? null,
    wordmarkLine2: data.wordmark_line2 ?? null,
    updatedAt: data.updated_at,
    updatedBy: data.updated_by ?? null,
  };
}

export async function getOrgGuestBrandingRow(orgId) {
  const { data, error } = await sb()
    .from('org_guest_branding')
    .select('org_id, logo_url, wordmark_line1, wordmark_line2, updated_at, updated_by')
    .eq('org_id', orgId)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return mapGuestBrandingRow(data);
}

export async function listOrgGuestBrandingRows(orgIds) {
  if (!orgIds?.length) return new Map();
  const { data, error } = await sb()
    .from('org_guest_branding')
    .select('org_id, logo_url, wordmark_line1, wordmark_line2, updated_at, updated_by')
    .in('org_id', orgIds);
  if (error) {
    if (isMissingTable(error)) return new Map();
    throw error;
  }
  const map = new Map();
  for (const row of data ?? []) {
    map.set(row.org_id, mapGuestBrandingRow(row));
  }
  return map;
}

/** Salon WhatsApp (Meta) settings — merged into organization.settings.whatsapp (multi-tenant). */
export async function mergeOrgWhatsappSettings(orgId, patch) {
  const row = await getOrganizationRow(orgId);
  if (!row) {
    const err = new Error('Organization not found');
    err.status = 404;
    throw err;
  }

  const settings = row.settings && typeof row.settings === 'object' ? { ...row.settings } : {};
  const wa =
    settings.whatsapp && typeof settings.whatsapp === 'object' ? { ...settings.whatsapp } : {};

  for (const [key, value] of Object.entries(patch ?? {})) {
    if (value === undefined) continue;
    if (key === 'templates' && value && typeof value === 'object') {
      const prevTemplates =
        wa.templates && typeof wa.templates === 'object' ? { ...wa.templates } : {};
      for (const [tKey, tVal] of Object.entries(value)) {
        if (tVal === undefined) continue;
        const tTrimmed = String(tVal ?? '').trim();
        if (!tTrimmed) delete prevTemplates[tKey];
        else prevTemplates[tKey] = tTrimmed;
      }
      wa.templates = prevTemplates;
      continue;
    }
    const trimmed = String(value ?? '').trim();
    if (key === 'cloudToken') {
      if (trimmed) wa.cloudToken = trimmed;
      continue;
    }
    if (!trimmed) delete wa[key];
    else wa[key] = trimmed;
  }

  settings.whatsapp = wa;
  const { error } = await sb().from('organization').update({ settings }).eq('id', orgId);
  if (error) throw error;
  return wa;
}

/** Reads Staff page/alert visibility toggles stored on organization.settings.staffAccess. */
export async function getStaffAccessSettings(orgId) {
  const row = await getOrganizationRow(orgId);
  if (!row) {
    const err = new Error('Organization not found');
    err.status = 404;
    throw err;
  }
  const settings = row.settings && typeof row.settings === 'object' ? row.settings : {};
  return normalizeStaffAccess(settings.staffAccess);
}

/** Merges & saves Staff page/alert visibility toggles on organization.settings.staffAccess. */
export async function saveStaffAccessSettings(orgId, patch) {
  const row = await getOrganizationRow(orgId);
  if (!row) {
    const err = new Error('Organization not found');
    err.status = 404;
    throw err;
  }
  const settings = row.settings && typeof row.settings === 'object' ? { ...row.settings } : {};
  const merged = normalizeStaffAccess({
    ...(settings.staffAccess && typeof settings.staffAccess === 'object' ? settings.staffAccess : {}),
    ...(patch && typeof patch === 'object' ? patch : {}),
  });
  settings.staffAccess = merged;
  const { error } = await sb()
    .from('organization')
    .update({ settings, updated_at: new Date().toISOString() })
    .eq('id', orgId);
  if (error) throw error;
  return merged;
}

/** Disconnect salon WhatsApp integration (clears encrypted token and WABA/phone bindings, keeps template prefs). */
export async function clearOrgWhatsappIntegration(orgId) {
  const row = await getOrganizationRow(orgId);
  if (!row) {
    const err = new Error('Organization not found');
    err.status = 404;
    throw err;
  }

  const settings = row.settings && typeof row.settings === 'object' ? { ...row.settings } : {};
  const prevWa =
    settings.whatsapp && typeof settings.whatsapp === 'object' ? { ...settings.whatsapp } : {};

  settings.whatsapp = prevWa.templates ? { templates: prevWa.templates } : {};
  const { error } = await sb().from('organization').update({ settings }).eq('id', orgId);
  if (error) throw error;
  return settings.whatsapp;
}

/** Superadmin: upsert guest header branding (org_guest_branding). */
export async function mergeOrganizationBranding(orgId, patch, updatedBy = null) {
  const row = await getOrganizationRow(orgId);
  if (!row) {
    const err = new Error('Organization not found');
    err.status = 404;
    throw err;
  }

  const existing = (await getOrgGuestBrandingRow(orgId)) ?? {
    orgId,
    logoUrl: null,
    wordmarkLine1: null,
    wordmarkLine2: null,
  };

  const next = { ...existing };
  if (patch.logoUrl === null || patch.logoUrl === '') {
    next.logoUrl = null;
  } else if (typeof patch.logoUrl === 'string' && patch.logoUrl.trim()) {
    next.logoUrl = patch.logoUrl.trim();
  }
  if (patch.wordmarkLine1 === null || patch.wordmarkLine1 === '') {
    next.wordmarkLine1 = null;
  } else if (typeof patch.wordmarkLine1 === 'string' && patch.wordmarkLine1.trim()) {
    next.wordmarkLine1 = patch.wordmarkLine1.trim();
  }
  if (patch.wordmarkLine2 === null || patch.wordmarkLine2 === '') {
    next.wordmarkLine2 = null;
  } else if (typeof patch.wordmarkLine2 === 'string' && patch.wordmarkLine2.trim()) {
    next.wordmarkLine2 = patch.wordmarkLine2.trim();
  }

  const payload = {
    org_id: orgId,
    logo_url: next.logoUrl,
    wordmark_line1: next.wordmarkLine1,
    wordmark_line2: next.wordmarkLine2,
    updated_at: new Date().toISOString(),
    updated_by: updatedBy,
  };

  const { error } = await sb().from('org_guest_branding').upsert(payload, { onConflict: 'org_id' });
  if (error) {
    if (isMissingTable(error)) {
      const err = new Error('Run migration 015_org_guest_branding.sql in Supabase.');
      err.status = 503;
      throw err;
    }
    throw error;
  }

  return {
    ...row,
    guestBranding: next,
  };
}

export async function listCustomers(orgId, { q, tier }) {
  let query = sb()
    .from('customer')
    .select('*, branch:branch_id(name)')
    .eq('org_id', orgId)
    .order('full_name')
    .limit(100);

  if (tier && tier !== 'all') query = query.eq('tier', tier);
  if (q) {
    const esc = String(q).trim().replace(/%/g, '');
    if (esc) {
      query = query.or(`full_name.ilike.%${esc}%,phone.ilike.%${esc}%`);
    }
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function countCustomers(orgId) {
  const { count, error } = await sb()
    .from('customer')
    .select('id', { count: 'exact', head: true })
    .eq('org_id', orgId);
  if (error) throw error;
  return count ?? 0;
}

export async function listCatalog(orgId, { servicesOnly, productsOnly } = {}) {
  let query = sb().from('catalog_item').select('*').eq('org_id', orgId).order('name');
  if (servicesOnly) query = query.eq('item_type', 'SERVICE');
  if (productsOnly) query = query.eq('item_type', 'PRODUCT');
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function listAppointmentsForBranch(orgId, branchId, { from, to } = {}) {
  let query = sb()
    .from('appointment')
    .select(APPT_PULSE_COLUMNS)
    .eq('org_id', orgId)
    .eq('branch_id', branchId)
    .order('starts_at');

  if (from) query = query.gte('starts_at', from);
  if (to) query = query.lte('starts_at', to);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

/** One round-trip for dashboard pulse (all branches). */
export async function listAppointmentsForOrg(orgId, { from, to } = {}) {
  let query = sb()
    .from('appointment')
    .select(APPT_PULSE_COLUMNS)
    .eq('org_id', orgId)
    .order('starts_at');

  if (from) query = query.gte('starts_at', from);
  if (to) query = query.lte('starts_at', to);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

/** Recent non-cancelled bookings ordered newest-first for live notifications. */
export async function listRecentAppointmentsForOrg(
  orgId,
  { branchId = null, sinceIso = null, limit = 15 } = {},
) {
  let query = sb()
    .from('appointment')
    .select(
      'id, branch_id, staff_member_id, customer_name, service_name, starts_at, duration_hours, status, price, created_at',
    )
    .eq('org_id', orgId)
    .neq('status', 'CANCELLED')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (branchId) query = query.eq('branch_id', branchId);
  if (sinceIso) query = query.gte('created_at', sinceIso);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function findOrgMemberByProfileId(orgId, profileId) {
  if (!profileId) return null;
  const { data, error } = await sb()
    .from('org_member')
    .select('id, role')
    .eq('org_id', orgId)
    .eq('profile_id', profileId)
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

export async function listStaffForOrg(orgId) {
  const { data, error } = await sb()
    .from('org_member')
    .select('id, profile_id, role, job_title, display_color, stats, profile:profile_id(full_name, email)')
    .eq('org_id', orgId)
    .in('role', ['TEAM', 'MANAGER', 'RECEPTIONIST'])
    .order('created_at');
  if (error) throw error;
  return data ?? [];
}

/** Guest booking fallback when no stylists added yet (common in dev / new salons). */
export async function getOwnerMemberIdForOrg(orgId) {
  const { data, error } = await sb()
    .from('org_member')
    .select('id')
    .eq('org_id', orgId)
    .eq('role', 'OWNER')
    .order('created_at')
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

export async function getOrgMember(orgId, memberId) {
  const { data, error } = await sb()
    .from('org_member')
    .select('id, org_id, role, job_title, display_color, stats, profile_id, profile:profile_id(full_name, email)')
    .eq('org_id', orgId)
    .eq('id', memberId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateOrgMember(orgId, memberId, row) {
  let { data, error } = await sb()
    .from('org_member')
    .update(row)
    .eq('org_id', orgId)
    .eq('id', memberId)
    .select('id, role, job_title, display_color, stats, profile:profile_id(full_name, email)')
    .single();
  if (error && (String(error.message ?? '').includes('staff_code') || String(error.message ?? '').includes('pin_hash'))) {
    const { staff_code: _sc, pin_hash: _ph, ...safeRow } = row;
    ({ data, error } = await sb()
      .from('org_member')
      .update(safeRow)
      .eq('org_id', orgId)
      .eq('id', memberId)
      .select('id, role, job_title, display_color, stats, profile:profile_id(full_name, email)')
      .single());
  }
  if (error) throw error;
  return data;
}

export async function deleteOrgMember(orgId, memberId) {
  const { error } = await sb().from('org_member').delete().eq('org_id', orgId).eq('id', memberId);
  if (error) throw error;
}

export async function updateProfileFields(profileId, fields) {
  const { error } = await sb()
    .from('profile')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', profileId);
  if (error) throw error;
}

export async function listCampaigns(orgId) {
  const { data, error } = await sb()
    .from('campaign')
    .select('*')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

function isMissingCampaignColumnError(error) {
  const msg = String(error?.message ?? '');
  return error?.code === '42703' || /template_name|message_category|meta/i.test(msg);
}

export async function insertCampaign(row) {
  const { data, error } = await sb().from('campaign').insert(row).select('*').single();
  if (error && isMissingCampaignColumnError(error)) {
    const baseRow = {
      org_id: row.org_id,
      channel: row.channel,
      audience: row.audience,
      status: row.status,
      reach: row.reach ?? 0,
      sent_label: row.sent_label ?? null,
    };
    const fallback = await sb().from('campaign').insert(baseRow).select('*').single();
    if (fallback.error) throw fallback.error;
    return fallback.data;
  }
  if (error) throw error;
  return data;
}

export async function updateCampaign(id, patch) {
  const { data, error } = await sb()
    .from('campaign')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error && isMissingCampaignColumnError(error)) {
    const basePatch = {};
    if (patch.status !== undefined) basePatch.status = patch.status;
    if (patch.sent_label !== undefined) basePatch.sent_label = patch.sent_label;
    if (patch.reach !== undefined) basePatch.reach = patch.reach;
    if (patch.audience !== undefined) basePatch.audience = patch.audience;
    const fallback = await sb().from('campaign').update(basePatch).eq('id', id).select('*').single();
    if (fallback.error) throw fallback.error;
    return fallback.data;
  }
  if (error) throw error;
  return data;
}

/** Appointments that count toward same-day revenue on the dashboard. */
export const COUNTABLE_APPT_STATUSES = ['COMPLETED', 'IN_PROGRESS'];

/** Revenue + completed service count per staff_member.id for a period. */
export async function staffAppointmentRollup(orgId, { from, to, branchId } = {}) {
  let query = sb()
    .from('appointment')
    .select('staff_member_id, price, status')
    .eq('org_id', orgId)
    .gte('starts_at', from)
    .lte('starts_at', to)
    .in('status', COUNTABLE_APPT_STATUSES);

  if (branchId) query = query.eq('branch_id', branchId);

  const { data, error } = await query;
  if (error) throw error;

  const byStaff = new Map();
  for (const row of data ?? []) {
    const id = row.staff_member_id;
    if (!id) continue;
    const prev = byStaff.get(id) ?? { revenue: 0, services: 0 };
    prev.revenue += Number(row.price ?? 0);
    prev.services += 1;
    byStaff.set(id, prev);
  }
  return byStaff;
}

export async function countNewCustomersSince(orgId, sinceIso, branchId = null) {
  let query = sb()
    .from('customer')
    .select('id', { count: 'exact', head: true })
    .eq('org_id', orgId)
    .gte('created_at', sinceIso);
  if (branchId) query = query.eq('branch_id', branchId);
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

/** Signup timestamps for dashboard sparklines (week range). */
export async function listCustomerSignupsSince(orgId, sinceIso, toIso, branchId = null) {
  let query = sb()
    .from('customer')
    .select('created_at')
    .eq('org_id', orgId)
    .gte('created_at', sinceIso)
    .lte('created_at', toIso);
  if (branchId) query = query.eq('branch_id', branchId);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function insertCatalogItem(orgId, row) {
  const { data, error } = await sb()
    .from('catalog_item')
    .insert({ org_id: orgId, ...row })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function insertCustomer(orgId, row) {
  const { data, error } = await sb().from('customer').insert({ org_id: orgId, ...row }).select('*').single();
  if (error) throw error;
  return data;
}

export async function getCustomerById(orgId, id) {
  const { data, error } = await sb()
    .from('customer')
    .select('*, branch:branch_id(name)')
    .eq('org_id', orgId)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Match stored phone (exact or same digits, e.g. +91 vs 10-digit). */
export async function findCustomerByPhone(orgId, phone) {
  const trimmed = String(phone ?? '').trim();
  if (!trimmed) return null;

  const { data: exact, error: exactErr } = await sb()
    .from('customer')
    .select('*')
    .eq('org_id', orgId)
    .eq('phone', trimmed)
    .maybeSingle();
  if (exactErr) throw exactErr;
  if (exact) return exact;

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 6) return null;

  const { data: rows, error } = await sb()
    .from('customer')
    .select('*')
    .eq('org_id', orgId)
    .ilike('phone', `%${digits.slice(-10)}%`)
    .limit(20);
  if (error) throw error;

  const norm = digits.length >= 10 ? digits.slice(-10) : digits;
  return (
    (rows ?? []).find((r) => {
      const d = String(r.phone ?? '').replace(/\D/g, '');
      if (!d) return false;
      return d === digits || d.endsWith(norm) || digits.endsWith(d.slice(-10));
    }) ?? null
  );
}

export async function updateCustomer(orgId, id, row) {
  const { data, error } = await sb()
    .from('customer')
    .update(row)
    .eq('org_id', orgId)
    .eq('id', id)
    .select('*, branch:branch_id(name)')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCustomer(orgId, id) {
  const { error } = await sb().from('customer').delete().eq('org_id', orgId).eq('id', id);
  if (error) throw error;
}

export async function getCatalogItemById(orgId, id) {
  const { data, error } = await sb()
    .from('catalog_item')
    .select('*')
    .eq('org_id', orgId)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateCatalogItem(orgId, id, row) {
  const { data, error } = await sb()
    .from('catalog_item')
    .update(row)
    .eq('org_id', orgId)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCatalogItem(orgId, id) {
  const { error } = await sb().from('catalog_item').delete().eq('org_id', orgId).eq('id', id);
  if (error) throw error;
}

export async function listAppointmentsForCustomer(orgId, customerId, { from, to, limit = 50 } = {}) {
  let query = sb()
    .from('appointment')
    .select('*')
    .eq('org_id', orgId)
    .eq('customer_id', customerId)
    .order('starts_at', { ascending: false })
    .limit(limit);

  if (from) query = query.gte('starts_at', from);
  if (to) query = query.lte('starts_at', to);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function insertAppointment(row) {
  const { data, error } = await sb().from('appointment').insert(row).select('*').single();
  if (error) throw error;
  return data;
}

export async function updateAppointment(orgId, id, patch) {
  const { data, error } = await sb()
    .from('appointment')
    .update(patch)
    .eq('org_id', orgId)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function getAppointment(orgId, id) {
  const { data, error } = await sb()
    .from('appointment')
    .select('*')
    .eq('org_id', orgId)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

const WA_NOTICE_COLUMNS = {
  confirmation: 'wa_confirmation_sent_at',
  reminder_1h: 'wa_reminder_1h_sent_at',
  reminder_day: 'wa_reminder_day_sent_at',
};

export async function markAppointmentWaNotice(appointmentId, kind) {
  const col = WA_NOTICE_COLUMNS[kind];
  if (!col) return;
  const { error } = await sb()
    .from('appointment')
    .update({ [col]: new Date().toISOString() })
    .eq('id', appointmentId);
  if (error && !/wa_.*_sent_at/i.test(String(error.message ?? ''))) throw error;
}

function mapApptNotifyRow(row) {
  const phone = row.customer?.phone ?? null;
  return {
    ...row,
    customer: undefined,
    customer_phone: phone,
  };
}

/** Appointments in [from, to) for WhatsApp utility sends. */
export async function listAppointmentsForNotify(
  orgId,
  { from, to, onlyIfNotSent = null } = {},
) {
  let query = sb()
    .from('appointment')
    .select(
      `id, customer_name, service_name, starts_at, status, customer_id, org_id,
      wa_confirmation_sent_at, wa_reminder_1h_sent_at, wa_reminder_day_sent_at,
      customer:customer_id ( phone )`,
    )
    .eq('org_id', orgId)
    .gte('starts_at', from)
    .lt('starts_at', to)
    .in('status', ['CONFIRMED', 'PENDING']);

  if (onlyIfNotSent && WA_NOTICE_COLUMNS[onlyIfNotSent]) {
    query = query.is(WA_NOTICE_COLUMNS[onlyIfNotSent], null);
  } else if (onlyIfNotSent && onlyIfNotSent.startsWith('wa_')) {
    query = query.is(onlyIfNotSent, null);
  }

  const { data, error } = await query.order('starts_at', { ascending: true });
  if (error) {
    if (/wa_.*_sent_at|does not exist/i.test(String(error.message ?? ''))) {
      return listAppointmentsForNotifyLegacy(orgId, { from, to });
    }
    throw error;
  }
  return (data ?? []).map(mapApptNotifyRow);
}

async function listAppointmentsForNotifyLegacy(orgId, { from, to }) {
  const { data, error } = await sb()
    .from('appointment')
    .select('id, customer_name, service_name, starts_at, status, customer_id, org_id')
    .eq('org_id', orgId)
    .gte('starts_at', from)
    .lt('starts_at', to)
    .in('status', ['CONFIRMED', 'PENDING'])
    .order('starts_at', { ascending: true });
  if (error) throw error;
  const rows = data ?? [];
  const withPhone = await Promise.all(
    rows.map(async (row) => {
      let customer_phone = null;
      if (row.customer_id) {
        const c = await getCustomerById(orgId, row.customer_id);
        customer_phone = c?.phone ?? null;
      }
      return { ...row, customer_phone };
    }),
  );
  return withPhone;
}

/** Legacy name — day-before reminders for a given IST day offset. */
export async function listAppointmentsForReminders(orgId, { dayOffset = 1 } = {}) {
  const { istDayBounds } = await import('../lib/formatters.js');
  const { from, to } = istDayBounds(dayOffset);
  return listAppointmentsForNotify(orgId, { from, to, onlyIfNotSent: 'reminder_day' });
}

/** Count appointments per IST day offset for one branch (inclusive range). */
export async function listAppointmentStartsForRange(orgId, branchId, from, to) {
  const { data, error } = await sb()
    .from('appointment')
    .select('starts_at, status')
    .eq('org_id', orgId)
    .eq('branch_id', branchId)
    .gte('starts_at', from)
    .lt('starts_at', to);
  if (error) throw error;
  return data ?? [];
}

export async function countLapsedCustomers(orgId, days = 60) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await sb()
    .from('customer')
    .select('id', { count: 'exact', head: true })
    .eq('org_id', orgId)
    .gte('visit_count', 3)
    .lt('last_visit_at', cutoff);
  if (error) throw error;
  return count ?? 0;
}

export async function listLapsedCustomers(orgId, days = 60) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await sb()
    .from('customer')
    .select('id, full_name, phone, last_visit_at, visit_count')
    .eq('org_id', orgId)
    .gte('visit_count', 3)
    .lt('last_visit_at', cutoff)
    .order('last_visit_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}