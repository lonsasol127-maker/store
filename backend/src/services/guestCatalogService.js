import { guestBrandingFromOrg } from '../lib/orgBranding.js';
import { findOrganizationByIdOrSlug } from '../models/tenantModel.js';
import { getOrganizationRow } from '../models/crmModel.js';
import * as guestCatalogModel from '../models/guestCatalogModel.js';
import * as crmModel from '../models/crmModel.js';

export async function getGuestMerchandising(orgSlug) {
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org) return null;

  await guestCatalogModel.ensureDefaultFlashBanner(org.id, org.name);

  const orgRow = await getOrganizationRow(org.id);
  const branding = guestBrandingFromOrg(orgRow?.settings, org.name);

  const [categories, flashBanners, branches, services, staff] = await Promise.all([
    guestCatalogModel.listGuestCategoriesForApp(org.id, org.vertical ?? 'SALON'),
    guestCatalogModel.listFlashBanners(org.id, { activeOnly: true }),
    crmModel.listBranches(org.id),
    crmModel.listCatalog(org.id, { servicesOnly: true }),
    crmModel.listStaffForOrg(org.id),
  ]);

  return {
    orgName: org.name,
    orgSlug: org.slug,
    branding: {
      logoUrl: branding.logoUrl,
      wordmarkLine1: branding.wordmarkLine1,
      wordmarkLine2: branding.wordmarkLine2,
    },
    categories,
    flashBanners: flashBanners.map(mapBanner),
    branches,
    services: services.map(mapService),
    stylists: staff.slice(0, 12).map((s) => ({
      id: s.id,
      name: s.profile?.full_name ?? 'Staff',
      role: s.job_title ?? 'Stylist',
      color: s.display_color ?? '#7C2AE8',
    })),
  };
}

function mapBanner(b) {
  return {
    id: b.id,
    title: b.title,
    subtitle: b.subtitle,
    badgeText: b.badge_text,
    promoLine: b.promo_line,
    imageUrl: b.image_url,
    sortOrder: b.sort_order,
    metadata: b.metadata ?? {},
  };
}

function mapService(s) {
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    guestCategorySlug: s.guest_category_slug ?? null,
    price: s.price,
    durationMinutes: s.duration_minutes ?? Math.round(Number(s.duration_hours ?? 0.5) * 60),
    durationHours: Number(s.duration_hours ?? 0.5),
    imageUrl: s.image_url ?? null,
  };
}

export async function getCategoryServices(orgSlug, categorySlug) {
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org) {
    const err = new Error('Salon not found');
    err.status = 404;
    throw err;
  }
  const rows = await guestCatalogModel.listServicesByGuestCategory(org.id, categorySlug);
  return {
    slug: categorySlug,
    services: rows.map(mapService),
  };
}

export async function getOwnerGuestSettings(orgId) {
  const [categories, banners, branches] = await Promise.all([
    guestCatalogModel.listOrgGuestCategories(orgId),
    guestCatalogModel.listFlashBanners(orgId),
    crmModel.listBranches(orgId),
  ]);

  const hoursByBranch = {};
  for (const b of branches) {
    hoursByBranch[b.id] = await guestCatalogModel.listBranchHours(b.id);
  }

  return {
    categories: categories.map(guestCatalogModel.mapOrgGuestCategoryForOwner),
    flashBanners: banners.map(mapBanner),
    branches,
    branchHours: hoursByBranch,
  };
}

export async function saveOwnerGuestCategories(orgId, categories) {
  const rows = await guestCatalogModel.replaceOrgGuestCategories(orgId, categories);
  return rows.map(guestCatalogModel.mapOrgGuestCategoryForOwner);
}

export async function createOwnerGuestCategory(orgId, body) {
  const row = await guestCatalogModel.createOrgGuestCategory(orgId, body);
  return guestCatalogModel.mapOrgGuestCategoryForOwner(row);
}

export async function updateOwnerGuestCategory(orgId, id, body) {
  const row = await guestCatalogModel.updateOrgGuestCategory(orgId, id, body);
  return guestCatalogModel.mapOrgGuestCategoryForOwner(row);
}

export async function deleteOwnerGuestCategory(orgId, id) {
  return guestCatalogModel.deleteOrgGuestCategory(orgId, id);
}

export async function saveOwnerFlashBanners(orgId, banners) {
  return guestCatalogModel.replaceFlashBanners(orgId, banners);
}

export async function saveOwnerBranchHours(branchId, rows) {
  return guestCatalogModel.upsertBranchHours(branchId, rows);
}