import { normalizeStaffAccess } from '@lon-crm/shared';
import { getSupabaseAdmin, isSupabaseConfigured } from '../lib/supabase.js';
import { createTtlCache } from '../lib/ttlCache.js';

export const isDatabaseConfigured = isSupabaseConfigured;

const orgByKeyCache = createTtlCache(45_000);

/** Clear cached org rows after superadmin updates name/branding-related fields */
export function invalidateOrganizationLookup(...keys) {
  for (const key of keys) {
    const k = String(key ?? '').trim();
    if (k) orgByKeyCache.delete(k);
    const compact = compactSlug(k);
    if (compact.length >= 3) orgByKeyCache.delete(compact);
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function admin() {
  return getSupabaseAdmin();
}

function compactSlug(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

async function fetchOrganizationRow(sb, idOrSlug) {
  const key = String(idOrSlug).trim();
  if (!key) return null;

  if (UUID_RE.test(key)) {
    const { data, error } = await sb.from('organization').select('*').eq('id', key).maybeSingle();
    if (!error && data) return data;
  }

  const slugLower = key.toLowerCase();
  const { data: bySlug, error: slugErr } = await sb
    .from('organization')
    .select('*')
    .eq('slug', slugLower)
    .maybeSingle();
  if (!slugErr && bySlug) return bySlug;

  const compact = compactSlug(key);
  if (compact.length < 3) return null;

  const { data: rows, error: listErr } = await sb.from('organization').select('*').limit(200);
  if (listErr || !rows?.length) return null;

  return (
    rows.find((row) => compactSlug(row.slug) === compact) ??
    rows.find((row) => compactSlug(row.name) === compact) ??
    null
  );
}

export async function findOrganizationByIdOrSlug(idOrSlug, { includeDisconnected = false } = {}) {
  if (!isSupabaseConfigured() || !idOrSlug) return null;

  const cacheKey = String(idOrSlug).trim();
  const cached = orgByKeyCache.get(cacheKey);
  if (cached) {
    return !includeDisconnected && cached.disconnected ? null : cached;
  }

  const sb = admin();
  const org = await fetchOrganizationRow(sb, cacheKey);

  if (!org) return null;

  const { data: branches } = await sb
    .from('branch')
    .select('id, name, area, timezone, is_active, org_id, created_at, pricing_factor')
    .eq('org_id', org.id)
    .eq('is_active', true);

  const settings = org.settings && typeof org.settings === 'object' ? org.settings : {};
  const record = {
    id: org.id,
    name: org.name,
    slug: org.slug,
    vertical: org.vertical,
    disconnected: Boolean(settings.disconnected),
    disconnectedAt: settings.disconnectedAt ?? null,
    disconnectedReason: settings.disconnectedReason ?? null,
    staffAccess: normalizeStaffAccess(settings.staffAccess),
    branches: (branches ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      area: b.area,
      factor: Number(b.pricing_factor ?? 1),
    })),
  };
  orgByKeyCache.set(cacheKey, record);
  orgByKeyCache.set(record.id, record);
  orgByKeyCache.set(record.slug, record);
  orgByKeyCache.set(compactSlug(record.slug), record);
  return !includeDisconnected && record.disconnected ? null : record;
}

export async function findFirstOrganization({ includeDisconnected = false } = {}) {
  if (!isSupabaseConfigured()) return null;

  const sb = admin();
  const { data: rows } = await sb
    .from('organization')
    .select('id, settings')
    .order('created_at', { ascending: true })
    .limit(20);

  if (!rows?.length) return null;
  const pick =
    rows.find((row) => !row.settings?.disconnected) ?? (includeDisconnected ? rows[0] : null);
  if (!pick) return null;
  return findOrganizationByIdOrSlug(pick.id, { includeDisconnected });
}

export async function upsertProfile(user) {
  if (!isSupabaseConfigured()) return null;

  const phone = user.phone ?? user.user_metadata?.phone ?? null;
  const normalizedPhone = phone && String(phone).trim() ? String(phone).trim() : null;
  const fullName = user.user_metadata?.full_name ?? null;
  const email = user.email ?? null;

  const row = {
    id: user.id,
    email,
    full_name: fullName,
    updated_at: new Date().toISOString(),
  };
  if (normalizedPhone) {
    row.phone = normalizedPhone;
  }

  const sb = admin();
  const { data, error } = await sb.from('profile').upsert(row, { onConflict: 'id' }).select().maybeSingle();

  if (error) throw error;
  return data;
}

export async function findPrimaryMembershipForProfile(profileId) {
  if (!isSupabaseConfigured() || !profileId) return null;

  const sb = admin();
  const { data: member, error } = await sb
    .from('org_member')
    .select('id, org_id, profile_id, role, created_at')
    .eq('profile_id', profileId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error || !member) return null;

  const [org, memberBranchesResult] = await Promise.all([
    findOrganizationByIdOrSlug(member.org_id, { includeDisconnected: true }),
    sb.from('org_member_branch').select('branch_id').eq('member_id', member.id),
  ]);
  if (!org) return null;

  const { data: memberBranches } = memberBranchesResult;

  return {
    orgId: member.org_id,
    role: member.role,
    org,
    branches: (memberBranches ?? []).map((row) => ({ branchId: row.branch_id })),
  };
}

export async function findMembershipForOrg(profileId, orgIdOrSlug) {
  if (!isSupabaseConfigured()) return null;

  const org = await findOrganizationByIdOrSlug(orgIdOrSlug, { includeDisconnected: true });
  if (!org) return null;

  const sb = admin();
  const { data: member, error } = await sb
    .from('org_member')
    .select('id, org_id, profile_id, role, created_at')
    .eq('profile_id', profileId)
    .eq('org_id', org.id)
    .maybeSingle();

  if (error || !member) return null;

  const { data: memberBranches } = await sb
    .from('org_member_branch')
    .select('branch_id')
    .eq('member_id', member.id);

  return {
    orgId: member.org_id,
    role: member.role,
    org: {
      id: org.id,
      slug: org.slug,
      name: org.name,
      vertical: org.vertical,
      disconnected: org.disconnected,
      disconnectedReason: org.disconnectedReason,
      staffAccess: org.staffAccess,
      branches: org.branches,
    },
    branches: (memberBranches ?? []).map((row) => ({ branchId: row.branch_id })),
  };
}