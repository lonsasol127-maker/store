import { getSupabaseAdmin } from '../lib/supabase.js';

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

/** One-time starter set when a salon has zero categories (e.g. new org). Never refills gaps after owner deletes. */
export async function ensureOrgGuestCategories(orgId, vertical = 'SALON') {
  const existing = await listOrgGuestCategories(orgId);
  if (existing.length > 0) return;

  const platform = await listPlatformCategories(vertical);
  if (!platform.length) return;

  const rows = platform.map((p) => ({
    org_id: orgId,
    platform_category_id: p.id,
    slug: p.slug,
    label: p.label,
    sort_order: p.sort_order,
    is_visible: true,
  }));
  try {
    await sb().from('org_guest_category').insert(rows);
  } catch (err) {
    if (!isMissingTable(err)) throw err;
  }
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

export async function listGuestCategoriesForApp(orgId, _vertical = 'SALON') {
  const orgRows = await listOrgGuestCategories(orgId);
  if (!orgRows.length) return [];

  const visible = orgRows.filter((r) => r.is_visible).map(mapOrgCategoryRow);
  const top = visible.filter((c) => !c.parentSlug && c.showInHeader);
  for (const t of top) {
    t.subcategories = visible
      .filter((c) => c.parentSlug === t.slug)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }
  return top.sort((a, b) => a.sortOrder - b.sortOrder);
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

export async function listServicesByGuestCategory(orgId, slug) {
  const { data, error } = await sb()
    .from('catalog_item')
    .select('id, name, price, duration_hours, duration_minutes, image_url, category, guest_category_slug')
    .eq('org_id', orgId)
    .eq('item_type', 'SERVICE')
    .order('name');
  if (error) throw error;
  const needle = String(slug).toLowerCase();
  return (data ?? []).filter((row) => {
    const g = String(row.guest_category_slug ?? '').toLowerCase();
    if (g === needle) return true;
    const cat = String(row.category ?? '').toLowerCase().replace(/\s+/g, '-');
    return !g && cat.includes(needle.replace(/-/g, ''));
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