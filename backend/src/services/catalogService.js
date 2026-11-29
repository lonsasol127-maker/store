import * as crmModel from '../models/crmModel.js';
const { getOrganizationRow } = crmModel;
import { parseServiceImportRecords, resolveMainCategoryMaps } from '../lib/serviceImportRows.js';

const SERVICE_TYPES = new Set(['SERVICE', 'PROCEDURE', 'PACKAGE', 'ADDON']);
const PRODUCT_TYPES = new Set(['PRODUCT']);

export function normalizeItemType(raw) {
  const t = String(raw ?? 'SERVICE').toUpperCase();
  if (PRODUCT_TYPES.has(t) || t === 'PRODUCT') return 'PRODUCT';
  if (SERVICE_TYPES.has(t)) return t === 'SERVICE' ? 'SERVICE' : t;
  return 'SERVICE';
}

export async function createCatalogItem(orgId, body) {
  const itemType = normalizeItemType(body.itemType);
  const name = String(body.name ?? '').trim();
  if (!name) {
    const err = new Error('name is required');
    err.status = 400;
    throw err;
  }

  const row = catalogRowFromBody({ ...body, name }, itemType);
  return crmModel.insertCatalogItem(orgId, row);
}

function catalogRowFromBody(body, itemType) {
  const description = body.description != null ? String(body.description).trim() : '';
  const metadata = description ? { description } : {};

  return {
    item_type: itemType,
    name: String(body.name ?? '').trim(),
    category: String(body.category ?? (itemType === 'PRODUCT' ? 'Retail' : 'Hair')).trim(),
    price: Math.round(Number(body.price ?? 0)),
    duration_hours:
      body.durationHours != null ? Number(body.durationHours) : itemType === 'PRODUCT' ? null : 0.5,
    sku: body.sku ? String(body.sku).trim() : null,
    stock: body.stock != null ? Math.round(Number(body.stock)) : itemType === 'PRODUCT' ? 0 : null,
    min_stock: body.minStock != null ? Math.round(Number(body.minStock)) : itemType === 'PRODUCT' ? 0 : null,
    cost: body.cost != null ? Math.round(Number(body.cost)) : null,
    supplier: body.supplier ? String(body.supplier).trim() : null,
    unit: body.unit ? String(body.unit).trim() : null,
    branch_id: body.branchId ?? null,
    guest_category_slug: body.guestCategorySlug ? String(body.guestCategorySlug).trim() : null,
    image_url: body.imageUrl ? String(body.imageUrl).trim() : null,
    duration_minutes:
      body.durationMinutes != null
        ? Math.round(Number(body.durationMinutes))
        : body.durationHours != null
          ? Math.round(Number(body.durationHours) * 60)
          : itemType === 'PRODUCT'
            ? null
            : 30,
    metadata,
  };
}

export async function updateCatalogItem(orgId, id, body) {
  const existing = await crmModel.getCatalogItemById(orgId, id);
  if (!existing) {
    const err = new Error('Catalog item not found');
    err.status = 404;
    throw err;
  }

  const itemType = body.itemType != null ? normalizeItemType(body.itemType) : existing.item_type;
  const row = catalogRowFromBody(body, itemType);
  if (!row.name) {
    const err = new Error('name is required');
    err.status = 400;
    throw err;
  }

  return crmModel.updateCatalogItem(orgId, id, row);
}

export async function listCatalogServices(orgId) {
  const items = await crmModel.listCatalog(orgId, { servicesOnly: true });
  return items.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category ?? 'Hair',
    price: Math.round(Number(s.price ?? 0)),
    durationMinutes:
      s.duration_minutes != null
        ? Number(s.duration_minutes)
        : Math.round(Number(s.duration_hours ?? 0.5) * 60),
    guestCategorySlug: s.guest_category_slug ?? '',
    imageUrl: s.image_url ?? '',
    description: typeof s.metadata?.description === 'string' ? s.metadata.description : '',
  }));
}

export async function bulkImportServices(orgId, payload) {
  const orgRow = await getOrganizationRow(orgId);
  const vertical = orgRow?.vertical ?? 'SALON';
  const { mainsBySlug, mainsByLabel } = await resolveMainCategoryMaps(vertical);

  let records = payload?.records;
  if (!Array.isArray(records) && Array.isArray(payload?.items)) {
    records = null;
  }

  let items = [];
  let parseErrors = [];

  if (Array.isArray(payload?.items)) {
    for (const i of payload.items) {
      const name = String(i.name ?? '').trim();
      if (!name) {
        parseErrors.push({ message: 'Missing service name' });
        continue;
      }
      const mainRaw = String(i.guestMainSlug ?? i.guestCategorySlug ?? '').trim();
      let guestCategorySlug = '';
      if (mainRaw) {
        const key = mainRaw.toLowerCase().replace(/\s+/g, '-');
        if (mainsBySlug.has(key)) guestCategorySlug = key;
        else if (mainsByLabel.has(mainRaw.toLowerCase())) guestCategorySlug = mainsByLabel.get(mainRaw.toLowerCase());
        else {
          parseErrors.push({ name, message: `Unknown main category “${mainRaw}”` });
          continue;
        }
      } else {
        parseErrors.push({ name, message: 'guestMainSlug required' });
        continue;
      }
      const main = mainsBySlug.get(guestCategorySlug);
      const durationMinutes = Math.max(15, Math.round(Number(i.durationMinutes) || 30));
      items.push({
        itemType: 'SERVICE',
        name,
        price: Math.round(Number(i.price) || 0),
        durationMinutes,
        durationHours: durationMinutes / 60,
        guestCategorySlug,
        imageUrl: i.imageUrl ? String(i.imageUrl).trim() : undefined,
        description: i.description != null ? String(i.description).trim() : '',
        category: i.category ? String(i.category).trim() : main?.label ?? 'Hair',
      });
    }
  } else if (Array.isArray(records)) {
    const parsed = parseServiceImportRecords(records, { mainsBySlug, mainsByLabel });
    items = parsed.items;
    parseErrors = parsed.errors;
  } else {
    const err = new Error('Send items[] or records[][]');
    err.status = 400;
    throw err;
  }

  if (!items.length && parseErrors.length) {
    const err = new Error('No valid rows to import');
    err.status = 400;
    err.details = parseErrors;
    throw err;
  }

  const created = [];
  const errors = [...parseErrors];

  for (const item of items) {
    try {
      if (!item.guestCategorySlug) {
        errors.push({ name: item.name, message: 'guestMainSlug required' });
        continue;
      }
      const row = await createCatalogItem(orgId, item);
      created.push({ id: row.id, name: item.name });
    } catch (e) {
      errors.push({ name: item.name, message: e.message ?? 'Failed' });
    }
  }

  return { createdCount: created.length, created, errors };
}

export async function deleteCatalogItem(orgId, id) {
  const existing = await crmModel.getCatalogItemById(orgId, id);
  if (!existing) {
    const err = new Error('Catalog item not found');
    err.status = 404;
    throw err;
  }
  await crmModel.deleteCatalogItem(orgId, id);
  return { id, deleted: true };
}