import * as guestCatalogModel from '../models/guestCatalogModel.js';

const HEADER_ALIASES = {
  name: ['name', 'title', 'service', 'service name'],
  guestmainslug: ['guestmainslug', 'guest_main_slug', 'main slug', 'main category', 'guest category', 'category slug'],
  price: ['price', 'amount', 'inr', 'rs'],
  durationminutes: ['durationminutes', 'duration', 'duration minutes', 'mins', 'minutes'],
  imageurl: ['imageurl', 'image', 'image url', 'photo', 'thumbnail'],
  description: ['description', 'desc', 'notes'],
  category: ['pos category', 'pos label', 'pos'],
};

function normHeader(h) {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '');
}

function mapHeaders(rawHeaders) {
  const mapped = {};
  for (let i = 0; i < rawHeaders.length; i++) {
    const n = normHeader(rawHeaders[i]);
    for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
      if (aliases.some((a) => normHeader(a) === n || n.includes(normHeader(a)))) {
        mapped[field] = i;
        break;
      }
    }
  }
  return mapped;
}

export function parseServiceImportRecords(records, { mainsBySlug, mainsByLabel }) {
  if (!records?.length) {
    const err = new Error('No rows found in file.');
    err.status = 400;
    throw err;
  }

  const headers = records[0].map((c) => String(c ?? ''));
  const col = mapHeaders(headers);
  const hasNameCol = col.name != null;
  const dataRows = hasNameCol ? records.slice(1) : records;

  if (!col.name && dataRows.length) {
    col.name = 0;
  }

  const items = [];
  const errors = [];

  for (let r = 0; r < dataRows.length; r++) {
    const row = dataRows[r];
    if (!row?.length || row.every((c) => !String(c ?? '').trim())) continue;

    const pick = (field) => {
      const i = col[field];
      return i == null ? '' : String(row[i] ?? '').trim();
    };

    const name = pick('name');
    if (!name) {
      errors.push({ row: r + (hasNameCol ? 2 : 1), message: 'Missing service name' });
      continue;
    }

    const mainRaw = pick('guestmainslug') || pick('category');
    let guestCategorySlug = '';
    if (mainRaw) {
      const key = mainRaw.toLowerCase().replace(/\s+/g, '-');
      if (mainsBySlug.has(key)) guestCategorySlug = key;
      else if (mainsByLabel.has(mainRaw.toLowerCase())) guestCategorySlug = mainsByLabel.get(mainRaw.toLowerCase());
      else {
        errors.push({ row: r + (hasNameCol ? 2 : 1), message: `Unknown main category “${mainRaw}”` });
        continue;
      }
    }

    const price = Math.round(Number(pick('price').replace(/[^\d.]/g, '')) || 0);
    const durationMinutes = Math.max(15, Math.round(Number(pick('durationminutes')) || 30));
    const imageUrl = pick('imageurl');
    const description = pick('description');
    const categoryLabel =
      guestCategorySlug && mainsBySlug.get(guestCategorySlug)
        ? mainsBySlug.get(guestCategorySlug).label
        : pick('category') || 'Hair';

    items.push({
      itemType: 'SERVICE',
      name,
      price,
      durationMinutes,
      durationHours: durationMinutes / 60,
      guestCategorySlug: guestCategorySlug || undefined,
      imageUrl: imageUrl || undefined,
      description,
      category: categoryLabel,
    });
  }

  return { items, errors };
}

export async function resolveMainCategoryMaps(vertical = 'SALON') {
  const mains = (await guestCatalogModel.listPlatformCategories(vertical)).filter((r) => !r.parent_slug);
  const mainsBySlug = new Map();
  const mainsByLabel = new Map();
  for (const m of mains) {
    mainsBySlug.set(m.slug.toLowerCase(), m);
    mainsByLabel.set(String(m.label).trim().toLowerCase(), m.slug);
    if (m.full_label) mainsByLabel.set(String(m.full_label).trim().toLowerCase(), m.slug);
  }
  return { mainsBySlug, mainsByLabel };
}

export const SERVICE_IMPORT_TEMPLATE_HEADERS = [
  'name',
  'guestMainSlug',
  'price',
  'durationMinutes',
  'imageUrl',
  'description',
  'category',
];