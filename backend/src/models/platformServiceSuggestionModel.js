import { getSupabaseAdmin } from '../lib/supabase.js';
import { SALON_SERVICE_SUGGESTIONS } from '../data/salonServiceSuggestions.js';

function sb() {
  return getSupabaseAdmin();
}

function isMissingTable(err) {
  return err?.code === '42P01' || err?.code === 'PGRST205' || /does not exist/i.test(String(err?.message ?? ''));
}

export function mapSuggestionRow(r) {
  return {
    id: r.id,
    mainSlug: r.main_slug,
    name: r.name,
    durationMinutes: r.duration_minutes,
    price: r.price,
    description: r.description ?? '',
    imageUrl: r.image_url?.trim() ? r.image_url.trim() : '',
    sortOrder: r.sort_order ?? 0,
  };
}

export async function listServiceSuggestions(vertical = 'SALON', mainSlug) {
  const slug = String(mainSlug ?? '').trim().toLowerCase();
  if (!slug) return [];
  try {
    const { data, error } = await sb()
      .from('platform_service_suggestion')
      .select('*')
      .eq('vertical', String(vertical).toUpperCase())
      .eq('main_slug', slug)
      .order('sort_order');
    if (error) throw error;
    return (data ?? []).map(mapSuggestionRow);
  } catch (err) {
    if (isMissingTable(err)) return [];
    throw err;
  }
}

export async function replaceServiceSuggestions(vertical, mainSlug, suggestions) {
  const v = String(vertical ?? 'SALON').toUpperCase();
  const slug = String(mainSlug ?? '').trim().toLowerCase();
  if (!slug) {
    const err = new Error('mainSlug required');
    err.status = 400;
    throw err;
  }
  try {
    await sb().from('platform_service_suggestion').delete().eq('vertical', v).eq('main_slug', slug);
    if (!suggestions?.length) return [];
    const rows = suggestions.map((s, i) => ({
      vertical: v,
      main_slug: slug,
      name: String(s.name ?? '').trim(),
      duration_minutes: Math.max(15, Number(s.durationMinutes) || 60),
      price: Math.max(0, Math.round(Number(s.price) || 0)),
      description: String(s.description ?? '').trim(),
      image_url: s.imageUrl ? String(s.imageUrl).trim() : null,
      sort_order: s.sortOrder ?? i,
      updated_at: new Date().toISOString(),
    })).filter((r) => r.name);
    const { data, error } = await sb().from('platform_service_suggestion').insert(rows).select('*');
    if (error) throw error;
    return (data ?? []).map(mapSuggestionRow);
  } catch (err) {
    if (isMissingTable(err)) {
      const e = new Error('Run migration 017 in Supabase for platform_service_suggestion.');
      e.status = 503;
      throw e;
    }
    throw err;
  }
}

export async function importDefaultServiceSuggestions(vertical = 'SALON') {
  const v = String(vertical).toUpperCase();
  let count = 0;
  for (const [slug, items] of Object.entries(SALON_SERVICE_SUGGESTIONS)) {
    const existing = await listServiceSuggestions(v, slug);
    if (existing.length) continue;
    await replaceServiceSuggestions(v, slug, items);
    count += items.length;
  }
  return { importedRows: count };
}