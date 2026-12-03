import { getSupabaseAdmin } from '../lib/supabase.js';
import { mapSheetHeaders } from '../lib/spreadsheetRecords.js';
import { SALON_SERVICE_SUGGESTIONS } from '../data/salonServiceSuggestions.js';

function sb() {
  return getSupabaseAdmin();
}

function isMissingTable(err) {
  return err?.code === '42P01' || err?.code === 'PGRST205' || /does not exist/i.test(String(err?.message ?? ''));
}

function normalizeAudience(raw) {
  const val = String(raw ?? 'ALL').trim().toUpperCase();
  if (val === 'WOMEN' || val === 'MEN') return val;
  return 'ALL';
}

function isMissingAudienceColumn(err) {
  const msg = String(err?.message ?? '');
  return err?.code === '42703' || err?.code === 'PGRST204' || /audience/i.test(msg);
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
    audience: normalizeAudience(r.audience),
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
      audience: normalizeAudience(s.audience),
      sort_order: s.sortOrder ?? i,
      updated_at: new Date().toISOString(),
    })).filter((r) => r.name);
    let { data, error } = await sb().from('platform_service_suggestion').insert(rows).select('*');
    if (error && isMissingAudienceColumn(error)) {
      const fallbackRows = rows.map(({ audience: _a, ...rest }) => rest);
      ({ data, error } = await sb().from('platform_service_suggestion').insert(fallbackRows).select('*'));
    }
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

const SUGGESTION_HEADER_ALIASES = {
  name: ['name', 'service', 'service name', 'title'],
  mainSlug: ['mainslug', 'main_slug', 'main category', 'category', 'category slug', 'guestmainslug'],
  audience: ['audience', 'gender', 'for', 'men/women'],
  durationMinutes: ['durationminutes', 'duration_minutes', 'duration', 'minutes', 'mins', 'min'],
  price: ['price', 'amount', 'inr', 'rs'],
  description: ['description', 'desc', 'notes'],
  imageUrl: ['imageurl', 'image_url', 'image', 'photo', 'thumbnail'],
};

export async function bulkImportServiceSuggestions(vertical = 'SALON', defaultMainSlug = '', records = []) {
  if (!Array.isArray(records) || !records.length) {
    const err = new Error('No rows found in file.');
    err.status = 400;
    throw err;
  }
  const v = String(vertical ?? 'SALON').toUpperCase();
  const fallbackSlug = String(defaultMainSlug ?? '').trim().toLowerCase();

  const headers = records[0].map((c) => String(c ?? ''));
  const col = mapSheetHeaders(headers, SUGGESTION_HEADER_ALIASES);
  const hasHeader = col.name != null;
  const dataRows = hasHeader ? records.slice(1) : records;
  if (col.name == null && dataRows.length) col.name = 0;

  const grouped = new Map();
  const errors = [];

  for (let r = 0; r < dataRows.length; r++) {
    const row = dataRows[r];
    if (!row?.length || row.every((c) => !String(c ?? '').trim())) continue;
    const pick = (f) => (col[f] == null ? '' : String(row[col[f]] ?? '').trim());

    const name = pick('name');
    if (!name) {
      errors.push({ row: r + (hasHeader ? 2 : 1), message: 'Missing service name' });
      continue;
    }

    const rawSlug = pick('mainSlug').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const mainSlug = rawSlug || fallbackSlug;
    if (!mainSlug) {
      errors.push({ row: r + (hasHeader ? 2 : 1), message: 'Missing mainSlug (category)' });
      continue;
    }

    const item = {
      name,
      audience: normalizeAudience(pick('audience') || 'ALL'),
      durationMinutes: Math.max(15, Math.round(Number(pick('durationMinutes')) || 60)),
      price: Math.max(0, Math.round(Number(pick('price').replace(/[^\d.]/g, '')) || 0)),
      description: pick('description'),
      imageUrl: pick('imageUrl'),
    };
    if (!grouped.has(mainSlug)) grouped.set(mainSlug, []);
    grouped.get(mainSlug).push(item);
  }

  let createdCount = 0;
  let updatedCount = 0;
  for (const [slug, incoming] of grouped.entries()) {
    const existing = await listServiceSuggestions(v, slug);
    const byName = new Map(existing.map((e, idx) => [e.name.trim().toLowerCase(), idx]));
    const merged = [...existing];
    for (const item of incoming) {
      const key = item.name.trim().toLowerCase();
      if (byName.has(key)) {
        const idx = byName.get(key);
        merged[idx] = { ...merged[idx], ...item };
        updatedCount++;
      } else {
        byName.set(key, merged.length);
        merged.push({ ...item, sortOrder: merged.length });
        createdCount++;
      }
    }
    await replaceServiceSuggestions(v, slug, merged);
  }

  return { createdCount, updatedCount, errors, affectedMains: [...grouped.keys()] };
}