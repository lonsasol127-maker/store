import { getSupabaseAdmin } from '../lib/supabase.js';
import { mapSheetHeaders, parseBoolCell } from '../lib/spreadsheetRecords.js';

function sb() {
  return getSupabaseAdmin();
}

const MISSING = new Set(['PGRST205', '42P01']);

function isMissingTable(err) {
  return MISSING.has(err?.code) || /does not exist/i.test(err?.message ?? '');
}

export async function listPlatformCategories(vertical = 'SALON') {
  try {
    const { data, error } = await sb()
      .from('platform_salon_category')
      .select('*')
      .eq('vertical', vertical)
      .order('sort_order');
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    if (isMissingTable(err)) return [];
    throw err;
  }
}

export async function listOrgGuestCategories(orgId) {
  try {
    const { data, error } = await sb()
      .from('org_guest_category')
      .select('*, platform:platform_category_id(image_url, full_label, is_packages_badge, show_in_guest_header)')
      .eq('org_id', orgId)
      .order('sort_order');
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    if (isMissingTable(err)) return [];
    throw err;
  }
}

/** @deprecated Guest app uses platform_salon_category directly. */
export async function ensureOrgGuestCategories(_orgId, _vertical = 'SALON') {
  /* no-op — categories are platform-wide (Superadmin). */
}

function mapOrgCategoryRow(r) {
  return {
    id: r.slug,
    slug: r.slug,
    label: r.label,
    full: r.full_label ?? r.platform?.full_label ?? r.label,
    imageUrl: r.image_url ?? r.platform?.image_url ?? null,
    isPackagesBadge: Boolean(r.is_packages_badge ?? r.platform?.is_packages_badge),
    showInHeader: r.show_in_guest_header ?? r.platform?.show_in_guest_header ?? true,
    sortOrder: r.sort_order,
    parentSlug: r.parent_slug ?? null,
    subcategories: [],
  };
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

function mapPlatformCategoryRow(r) {
  return {
    id: r.slug,
    slug: r.slug,
    label: r.label,
    full: r.full_label ?? r.label,
    imageUrl: r.image_url ?? null,
    isPackagesBadge: Boolean(r.is_packages_badge),
    showInHeader: r.show_in_guest_header ?? true,
    audience: normalizeAudience(r.audience),
    sortOrder: r.sort_order,
    parentSlug: r.parent_slug ?? null,
    subcategories: [],
  };
}

export function mapPlatformCategoryForOwner(r) {
  return {
    id: r.id,
    slug: r.slug,
    label: r.label,
    fullLabel: r.full_label ?? r.label,
    parentSlug: r.parent_slug ?? null,
    sortOrder: r.sort_order,
    isVisible: r.is_visible !== false,
    showInGuestHeader: r.show_in_guest_header !== false,
    isPackagesBadge: Boolean(r.is_packages_badge),
    audience: normalizeAudience(r.audience),
    imageUrl: r.image_url ?? '',
    platformManaged: true,
  };
}

export async function listGuestCategoriesForApp(_orgId, vertical = 'SALON') {
  const platform = await listPlatformCategories(vertical);
  if (!platform.length) return [];

  const mains = platform
    .filter((r) => r.is_visible !== false && !r.parent_slug && r.show_in_guest_header !== false)
    .map(mapPlatformCategoryRow)
    .map((c) => ({ ...c, subcategories: [] }));
  return mains.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function mapOrgGuestCategoryForOwner(r) {
  return {
    id: r.id,
    slug: r.slug,
    label: r.label,
    fullLabel: r.full_label ?? r.platform?.full_label ?? r.label,
    parentSlug: r.parent_slug ?? null,
    sortOrder: r.sort_order,
    isVisible: Boolean(r.is_visible),
    showInGuestHeader: r.show_in_guest_header ?? r.platform?.show_in_guest_header ?? true,
    isPackagesBadge: Boolean(r.is_packages_badge ?? r.platform?.is_packages_badge),
    imageUrl: r.image_url ?? r.platform?.image_url ?? '',
  };
}

function normalizeCategorySlug(raw) {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function categoryRowFromBody(orgId, body) {
  const slug = normalizeCategorySlug(body.slug ?? body.label);
  if (!slug) {
    const err = new Error('Slug is required');
    err.status = 400;
    throw err;
  }
  const parentSlug = body.parentSlug ? normalizeCategorySlug(body.parentSlug) : null;
  const payload = {
    org_id: orgId,
    slug,
    label: String(body.label ?? slug).trim(),
    full_label: String(body.fullLabel ?? body.label ?? slug).trim(),
    parent_slug: parentSlug || null,
    sort_order: Number(body.sortOrder ?? 0),
    is_visible: body.isVisible !== false,
    image_url: body.imageUrl ? String(body.imageUrl).trim() : null,
    show_in_guest_header: parentSlug ? false : body.showInGuestHeader !== false,
    is_packages_badge: parentSlug ? false : Boolean(body.isPackagesBadge),
  };
  return payload;
}

export async function getOrgGuestCategory(orgId, id) {
  const { data, error } = await sb()
    .from('org_guest_category')
    .select('*')
    .eq('org_id', orgId)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    const err = new Error('Category not found');
    err.status = 404;
    throw err;
  }
  return data;
}

export async function createOrgGuestCategory(orgId, body) {
  const payload = categoryRowFromBody(orgId, body);
  const { data, error } = await sb().from('org_guest_category').insert(payload).select('*').single();
  if (error) {
    if (error.code === '23505') {
      const err = new Error('That slug already exists — pick another.');
      err.status = 409;
      throw err;
    }
    throw error;
  }
  return data;
}

export async function updateOrgGuestCategory(orgId, id, body) {
  const existing = await getOrgGuestCategory(orgId, id);
  const oldSlug = existing.slug;
  const payload = categoryRowFromBody(orgId, body);
  const { org_id: _orgId, ...patch } = payload;
  const { data, error } = await sb()
    .from('org_guest_category')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('org_id', orgId)
    .select('*')
    .single();
  if (error) {
    if (error.code === '23505') {
      const err = new Error('That slug already exists — pick another.');
      err.status = 409;
      throw err;
    }
    throw error;
  }
  if (!existing.parent_slug && oldSlug !== data.slug) {
    await sb()
      .from('org_guest_category')
      .update({ parent_slug: data.slug, updated_at: new Date().toISOString() })
      .eq('org_id', orgId)
      .eq('parent_slug', oldSlug);
  }
  return data;
}

export async function deleteOrgGuestCategory(orgId, id) {
  const existing = await getOrgGuestCategory(orgId, id);
  if (!existing.parent_slug) {
    const { error: childErr } = await sb()
      .from('org_guest_category')
      .delete()
      .eq('org_id', orgId)
      .eq('parent_slug', existing.slug);
    if (childErr) throw childErr;
  }
  const { error } = await sb().from('org_guest_category').delete().eq('id', id).eq('org_id', orgId);
  if (error) throw error;
  return { id, deleted: true };
}

export async function replaceOrgGuestCategories(orgId, categories) {
  if (!Array.isArray(categories)) return [];
  const existing = await listOrgGuestCategories(orgId);
  const keepIds = new Set(categories.filter((c) => c.id).map((c) => c.id));

  for (const row of existing) {
    if (!keepIds.has(row.id)) {
      const { error } = await sb().from('org_guest_category').delete().eq('id', row.id).eq('org_id', orgId);
      if (error) throw error;
    }
  }

  const slugs = new Set();
  for (const c of categories) {
    const slug = String(c.slug ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
    if (!slug) {
      const err = new Error('Every category needs a slug');
      err.status = 400;
      throw err;
    }
    if (slugs.has(slug)) {
      const err = new Error(`Duplicate slug: ${slug}`);
      err.status = 400;
      throw err;
    }
    slugs.add(slug);

    const payload = {
      org_id: orgId,
      slug,
      label: String(c.label ?? slug).trim(),
      full_label: String(c.fullLabel ?? c.label ?? slug).trim(),
      parent_slug: c.parentSlug ? String(c.parentSlug).trim() : null,
      sort_order: Number(c.sortOrder ?? 0),
      is_visible: c.isVisible !== false,
      image_url: c.imageUrl ? String(c.imageUrl).trim() : null,
      show_in_guest_header: c.showInGuestHeader !== false,
      is_packages_badge: Boolean(c.isPackagesBadge),
    };

    if (c.parentSlug) {
      payload.show_in_guest_header = false;
    }

    if (c.id) {
      const { error } = await sb()
        .from('org_guest_category')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', c.id)
        .eq('org_id', orgId);
      if (error) throw error;
    } else {
      const { error } = await sb().from('org_guest_category').insert(payload);
      if (error) throw error;
    }
  }

  return listOrgGuestCategories(orgId);
}

function platformCategoryRowFromBody(vertical, body) {
  const slug = normalizeCategorySlug(body.slug ?? body.label);
  if (!slug) {
    const err = new Error('Slug is required');
    err.status = 400;
    throw err;
  }
  return {
    vertical: String(vertical ?? 'SALON').toUpperCase(),
    slug,
    label: String(body.label ?? slug).trim(),
    full_label: String(body.fullLabel ?? body.label ?? slug).trim(),
    parent_slug: null,
    sort_order: Number(body.sortOrder ?? 0),
    is_visible: body.isVisible !== false,
    image_url: body.imageUrl ? String(body.imageUrl).trim() : null,
    show_in_guest_header: body.showInGuestHeader !== false,
    is_packages_badge: Boolean(body.isPackagesBadge),
    audience: normalizeAudience(body.audience),
  };
}

export async function getPlatformGuestCategory(id) {
  const { data, error } = await sb().from('platform_salon_category').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) {
    const err = new Error('Category not found');
    err.status = 404;
    throw err;
  }
  return data;
}

export async function createPlatformGuestCategory(vertical, body) {
  const payload = platformCategoryRowFromBody(vertical, body);
  let { data, error } = await sb().from('platform_salon_category').insert(payload).select('*').single();
  if (error && isMissingAudienceColumn(error)) {
    const { audience: _a, ...fallbackPayload } = payload;
    ({ data, error } = await sb().from('platform_salon_category').insert(fallbackPayload).select('*').single());
  }
  if (error) {
    if (error.code === '23505') {
      const err = new Error('That slug already exists for this vertical.');
      err.status = 409;
      throw err;
    }
    throw error;
  }
  return data;
}

export async function updatePlatformGuestCategory(id, vertical, body) {
  const existing = await getPlatformGuestCategory(id);
  const oldSlug = existing.slug;
  const payload = platformCategoryRowFromBody(vertical ?? existing.vertical, body);
  const { vertical: _v, ...patch } = payload;
  let { data, error } = await sb()
    .from('platform_salon_category')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error && isMissingAudienceColumn(error)) {
    const { audience: _a, ...fallbackPatch } = patch;
    ({ data, error } = await sb()
      .from('platform_salon_category')
      .update({ ...fallbackPatch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single());
  }
  if (error) {
    if (error.code === '23505') {
      const err = new Error('That slug already exists for this vertical.');
      err.status = 409;
      throw err;
    }
    throw error;
  }
  if (!existing.parent_slug && oldSlug !== data.slug) {
    await sb()
      .from('platform_salon_category')
      .update({ parent_slug: data.slug, updated_at: new Date().toISOString() })
      .eq('vertical', data.vertical)
      .eq('parent_slug', oldSlug);
  }
  return data;
}

export async function deletePlatformGuestCategory(id) {
  const existing = await getPlatformGuestCategory(id);
  if (!existing.parent_slug) {
    const { error: childErr } = await sb()
      .from('platform_salon_category')
      .delete()
      .eq('vertical', existing.vertical)
      .eq('parent_slug', existing.slug);
    if (childErr) throw childErr;
  }
  const { error } = await sb().from('platform_salon_category').delete().eq('id', id);
  if (error) throw error;
  return { id, deleted: true };
}

const CATEGORY_HEADER_ALIASES = {
  label: ['label', 'title', 'name', 'category', 'category name'],
  slug: ['slug', 'guest slug'],
  fullLabel: ['fulllabel', 'full_label', 'full label', 'sheet title'],
  audience: ['audience', 'gender', 'for', 'men/women'],
  sortOrder: ['sortorder', 'sort_order', 'sort', 'order'],
  imageUrl: ['imageurl', 'image_url', 'image', 'photo', 'thumbnail'],
  isVisible: ['isvisible', 'is_visible', 'visible'],
  showInGuestHeader: ['showinguestheader', 'show_in_guest_header', 'home row', 'header'],
  isPackagesBadge: ['ispackagesbadge', 'is_packages_badge', 'packages badge'],
};

export async function bulkUpsertPlatformGuestCategories(vertical = 'SALON', records = []) {
  if (!Array.isArray(records) || !records.length) {
    const err = new Error('No rows found in file.');
    err.status = 400;
    throw err;
  }
  const v = String(vertical ?? 'SALON').toUpperCase();
  const headers = records[0].map((c) => String(c ?? ''));
  const col = mapSheetHeaders(headers, CATEGORY_HEADER_ALIASES);
  const hasHeader = col.label != null || col.slug != null;
  const dataRows = hasHeader ? records.slice(1) : records;
  if (col.label == null && dataRows.length) col.label = 0;

  const existingRows = await listPlatformCategories(v);
  const existingBySlug = new Map(existingRows.map((r) => [r.slug.toLowerCase(), r]));

  let createdCount = 0;
  let updatedCount = 0;
  const errors = [];

  for (let r = 0; r < dataRows.length; r++) {
    const row = dataRows[r];
    if (!row?.length || row.every((c) => !String(c ?? '').trim())) continue;
    const pick = (f) => (col[f] == null ? '' : String(row[col[f]] ?? '').trim());

    const label = pick('label');
    const slug = normalizeCategorySlug(pick('slug') || label);
    if (!label || !slug) {
      errors.push({ row: r + (hasHeader ? 2 : 1), message: 'Missing category label or slug' });
      continue;
    }

    const body = {
      label,
      slug,
      fullLabel: pick('fullLabel') || label,
      audience: normalizeAudience(pick('audience') || 'ALL'),
      sortOrder: Number(pick('sortOrder')) || (r + 1) * 10,
      imageUrl: pick('imageUrl'),
      isVisible: parseBoolCell(pick('isVisible'), true),
      showInGuestHeader: parseBoolCell(pick('showInGuestHeader'), true),
      isPackagesBadge: parseBoolCell(pick('isPackagesBadge'), false),
    };

    try {
      const existing = existingBySlug.get(slug);
      if (existing) {
        await updatePlatformGuestCategory(existing.id, v, body);
        updatedCount++;
      } else {
        const created = await createPlatformGuestCategory(v, body);
        existingBySlug.set(slug, created);
        createdCount++;
      }
    } catch (e) {
      errors.push({ row: r + (hasHeader ? 2 : 1), message: e.message ?? 'Could not save category' });
    }
  }

  return { createdCount, updatedCount, errors };
}

export async function listServicesByGuestCategory(orgId, slug, vertical = 'SALON') {
  const platform = await listPlatformCategories(vertical);
  const mainSlug = String(slug).toLowerCase();
  const allowed = new Set([mainSlug]);
  const mainRow = platform.find((r) => r.slug.toLowerCase() === mainSlug && !r.parent_slug);
  if (mainRow) {
    for (const r of platform) {
      if (r.parent_slug && r.parent_slug.toLowerCase() === mainSlug) {
        allowed.add(r.slug.toLowerCase());
      }
    }
  }

  const { data, error } = await sb()
    .from('catalog_item')
    .select('id, name, price, duration_hours, duration_minutes, image_url, category, guest_category_slug')
    .eq('org_id', orgId)
    .eq('item_type', 'SERVICE')
    .order('name');
  if (error) throw error;

  const mainLabel = mainRow?.label?.trim().toLowerCase() ?? '';
  return (data ?? []).filter((row) => {
    const g = String(row.guest_category_slug ?? '').toLowerCase();
    if (g && allowed.has(g)) return true;
    if (!g && mainLabel && String(row.category ?? '').trim().toLowerCase() === mainLabel) return true;
    const cat = String(row.category ?? '').toLowerCase().replace(/\s+/g, '-');
    return !g && cat === mainSlug;
  });
}

export async function getBranchHours(branchId, dayOfWeek) {
  try {
    const { data, error } = await sb()
      .from('branch_operating_hours')
      .select('*')
      .eq('branch_id', branchId)
      .eq('day_of_week', dayOfWeek)
      .maybeSingle();
    if (error) throw error;
    return data;
  } catch (err) {
    if (isMissingTable(err)) {
      return {
        opens_at: '10:00:00',
        closes_at: '20:00:00',
        is_closed: dayOfWeek === 0,
        slot_interval_minutes: 30,
      };
    }
    throw err;
  }
}

export async function listBranchHours(branchId) {
  try {
    const { data, error } = await sb()
      .from('branch_operating_hours')
      .select('*')
      .eq('branch_id', branchId)
      .order('day_of_week');
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    if (isMissingTable(err)) return [];
    throw err;
  }
}

export async function upsertBranchHours(branchId, rows) {
  const payload = rows.map((r) => ({
    branch_id: branchId,
    day_of_week: r.dayOfWeek,
    opens_at: r.opensAt ?? '10:00:00',
    closes_at: r.closesAt ?? '20:00:00',
    is_closed: Boolean(r.isClosed),
    slot_interval_minutes: Number(r.slotIntervalMinutes ?? 30),
  }));
  const { error } = await sb().from('branch_operating_hours').upsert(payload, {
    onConflict: 'branch_id,day_of_week',
  });
  if (error) throw error;
}

export async function listFlashBanners(orgId, { activeOnly = false } = {}) {
  try {
    let q = sb()
      .from('org_guest_flash_banner')
      .select('*')
      .eq('org_id', orgId)
      .order('sort_order');
    if (activeOnly) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    if (isMissingTable(err)) return [];
    throw err;
  }
}

export async function replaceFlashBanners(orgId, banners) {
  await sb().from('org_guest_flash_banner').delete().eq('org_id', orgId);
  if (!banners.length) return [];
  const rows = banners.map((b, i) => ({
    org_id: orgId,
    title: b.title ?? '',
    subtitle: b.subtitle ?? null,
    badge_text: b.badgeText ?? null,
    promo_line: b.promoLine ?? null,
    image_url: b.imageUrl ?? null,
    sort_order: b.sortOrder ?? i,
    is_active: b.isActive !== false,
    metadata: b.metadata ?? {},
  }));
  const { data, error } = await sb().from('org_guest_flash_banner').insert(rows).select('*');
  if (error) throw error;
  return data ?? [];
}

export async function ensureDefaultFlashBanner(_orgId, _salonName) {
  /* Guest hero is owner-only — no auto-seeded promo copy. */
}

export async function listGuestPackages(orgId, { activeOnly = false } = {}) {
  try {
    let q = sb().from('org_guest_package').select('*').eq('org_id', orgId).order('sort_order');
    if (activeOnly) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    if (isMissingTable(err)) return [];
    throw err;
  }
}

export async function replaceGuestPackages(orgId, packages) {
  try {
    await sb().from('org_guest_package').delete().eq('org_id', orgId);
    if (!packages.length) return [];
    const rows = packages.map((p, i) => {
      const row = {
        org_id: orgId,
        title: String(p.title ?? '').trim() || 'Package',
        subtitle: p.subtitle ?? 'Pick from 2 services',
        image_url: p.imageUrl ? String(p.imageUrl).trim() : null,
        discount_label: p.discountLabel?.trim() || 'Upto 20% OFF',
        duration_minutes: Math.max(15, Number(p.durationMinutes) || 60),
        sort_order: p.sortOrder ?? i,
        is_active: p.isActive !== false,
        show_in_hero: Boolean(p.showInHero),
        show_in_spotlight: Boolean(p.showInSpotlight ?? p.showInHero),
        hero_badge_text: p.heroBadgeText?.trim() || null,
        hero_offer_lines: Array.isArray(p.heroOfferLines) ? p.heroOfferLines : [],
        variants: Array.isArray(p.variants) ? p.variants : [],
        addons: Array.isArray(p.addons) ? p.addons : [],
        updated_at: new Date().toISOString(),
      };
      if (p.id && /^[0-9a-f-]{36}$/i.test(String(p.id))) {
        row.id = p.id;
      }
      return row;
    });
    const { data, error } = await sb().from('org_guest_package').insert(rows).select('*');
    if (error) throw error;
    return data ?? [];
  } catch (err) {
    if (isMissingTable(err)) {
      const e = new Error('Run migration 016_org_guest_packages.sql in Supabase.');
      e.status = 503;
      throw e;
    }
    throw err;
  }
}