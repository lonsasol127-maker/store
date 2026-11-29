import { getSupabaseAdmin } from '../lib/supabase.js';

function missingTable(error) {
  if (error?.code === '42P01') {
    const e = new Error('Run migration 018_org_guest_reviews.sql in Supabase.');
    e.status = 503;
    throw e;
  }
}

/**
 * @param {{ orgId: string, customerId: string, stars: number, tags?: string[], note?: string }} row
 */
export async function upsertSalonReview({ orgId, customerId, stars, tags = [], note = '' }) {
  const sb = getSupabaseAdmin();
  const now = new Date().toISOString();
  const payload = {
    org_id: orgId,
    customer_id: customerId,
    appointment_id: null,
    review_kind: 'salon',
    stars: Math.round(Number(stars)),
    tags: Array.isArray(tags) ? tags.map(String) : [],
    note: String(note ?? ''),
    updated_at: now,
  };

  const { data: existing, error: findErr } = await sb
    .from('org_guest_review')
    .select('id')
    .eq('org_id', orgId)
    .eq('customer_id', customerId)
    .eq('review_kind', 'salon')
    .maybeSingle();

  missingTable(findErr);

  if (existing?.id) {
    const { data, error } = await sb.from('org_guest_review').update(payload).eq('id', existing.id).select('*').single();
    if (error) throw new Error(error.message);
    return data;
  }

  const { data, error } = await sb.from('org_guest_review').insert(payload).select('*').single();
  if (error) {
    missingTable(error);
    throw new Error(error.message);
  }
  return data;
}

/**
 * @param {{ orgId: string, customerId: string, appointmentId: string, stars: number }} row
 */
export async function upsertVisitReview({ orgId, customerId, appointmentId, stars }) {
  const sb = getSupabaseAdmin();
  const now = new Date().toISOString();
  const payload = {
    org_id: orgId,
    customer_id: customerId,
    appointment_id: appointmentId,
    review_kind: 'visit',
    stars: Math.round(Number(stars)),
    tags: [],
    note: '',
    updated_at: now,
  };

  const { data: existing, error: findErr } = await sb
    .from('org_guest_review')
    .select('id')
    .eq('org_id', orgId)
    .eq('customer_id', customerId)
    .eq('appointment_id', appointmentId)
    .eq('review_kind', 'visit')
    .maybeSingle();

  missingTable(findErr);

  if (existing?.id) {
    const { data, error } = await sb.from('org_guest_review').update(payload).eq('id', existing.id).select('*').single();
    if (error) throw new Error(error.message);
    return data;
  }

  const { data, error } = await sb.from('org_guest_review').insert(payload).select('*').single();
  if (error) {
    missingTable(error);
    throw new Error(error.message);
  }
  return data;
}

export async function listVisitRatingsForCustomer(orgId, customerId) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('org_guest_review')
    .select('appointment_id, stars')
    .eq('org_id', orgId)
    .eq('customer_id', customerId)
    .eq('review_kind', 'visit');

  if (error) {
    if (error.code === '42P01') return {};
    throw new Error(error.message);
  }
  const map = {};
  for (const row of data ?? []) {
    if (row.appointment_id) map[row.appointment_id] = row.stars;
  }
  return map;
}

export async function listRecentSalonReviews(orgId, limit = 20) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from('org_guest_review')
    .select('stars, tags, note, created_at, customer_id')
    .eq('org_id', orgId)
    .eq('review_kind', 'salon')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    if (error.code === '42P01') return [];
    throw new Error(error.message);
  }
  return data ?? [];
}