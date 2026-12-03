import { resolveGuestBrandingForApp } from '../lib/orgBranding.js';
import * as platformGuestAppBrandingModel from '../models/platformGuestAppBrandingModel.js';
import { findOrganizationByIdOrSlug } from '../models/tenantModel.js';
import { getOrganizationRow } from '../models/crmModel.js';
import * as guestCatalogModel from '../models/guestCatalogModel.js';
import * as crmModel from '../models/crmModel.js';

export async function getGuestMerchandising(orgSlug) {
  const org = await findOrganizationByIdOrSlug(orgSlug);
  if (!org) return null;

  await guestCatalogModel.ensureDefaultFlashBanner(org.id, org.name);

  const platformLogo = await platformGuestAppBrandingModel.getPlatformGuestAppLogo(org.vertical ?? 'SALON');
  const branding = resolveGuestBrandingForApp(org.name, platformLogo);

  const [categories, flashBanners, packages, branches, services, staff] = await Promise.all([
    guestCatalogModel.listGuestCategoriesForApp(org.id, org.vertical ?? 'SALON'),
    guestCatalogModel.listFlashBanners(org.id, { activeOnly: true }),
    guestCatalogModel.listGuestPackages(org.id, { activeOnly: true }),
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
    packages: packages.map(mapPackage),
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

function mapPackage(p) {
  return {
    id: p.id,
    title: p.title,
    subtitle: p.subtitle ?? '',
    imageUrl: p.image_url ?? null,
    discountLabel: p.discount_label ?? 'Upto 20% OFF',
    durationMinutes: p.duration_minutes ?? 60,
    sortOrder: p.sort_order ?? 0,
    isActive: p.is_active !== false,
    showInHero: Boolean(p.show_in_hero),
    showInSpotlight: Boolean(p.show_in_spotlight),
    heroBadgeText: p.hero_badge_text ?? null,
    heroOfferLines: p.hero_offer_lines ?? [],
    variants: p.variants ?? [],
    addons: p.addons ?? [],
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
  const orgRow = await getOrganizationRow(org.id);
  const rows = await guestCatalogModel.listServicesByGuestCategory(
    org.id,
    categorySlug,
    orgRow?.vertical ?? 'SALON',
  );
  return {
    slug: categorySlug,
    services: rows.map(mapService),
  };
}

export async function getOwnerGuestSettings(orgId) {
  const orgRow = await getOrganizationRow(orgId);
  const vertical = orgRow?.vertical ?? 'SALON';
  const [categories, banners, packages, branches] = await Promise.all([
    guestCatalogModel.listPlatformCategories(vertical),
    guestCatalogModel.listFlashBanners(orgId),
    guestCatalogModel.listGuestPackages(orgId),
    crmModel.listBranches(orgId),
  ]);

  const hoursEntries = await Promise.all(
    branches.map(async (b) => [b.id, await guestCatalogModel.listBranchHours(b.id)]),
  );
  const hoursByBranch = Object.fromEntries(hoursEntries);

  return {
    categories: categories
      .filter((c) => !c.parent_slug)
      .map(guestCatalogModel.mapPlatformCategoryForOwner),
    categoriesManagedByPlatform: true,
    flashBanners: banners.map(mapBanner),
    guestPackages: packages.map(mapPackage),
    branches,
    branchHours: hoursByBranch,
  };
}

const PLATFORM_CATEGORY_MSG =
  'Guest categories are managed by LonSa Superadmin (Platform → Guest categories). Assign services to those slugs here.';

function platformCategoryForbidden() {
  const err = new Error(PLATFORM_CATEGORY_MSG);
  err.status = 403;
  err.code = 'PLATFORM_MANAGED';
  throw err;
}

export async function saveOwnerGuestCategories() {
  platformCategoryForbidden();
}

export async function createOwnerGuestCategory() {
  platformCategoryForbidden();
}

export async function updateOwnerGuestCategory() {
  platformCategoryForbidden();
}

export async function deleteOwnerGuestCategory() {
  platformCategoryForbidden();
}

export async function listPlatformGuestCategories(vertical = 'SALON') {
  const rows = await guestCatalogModel.listPlatformCategories(vertical);
  return rows.filter((r) => !r.parent_slug).map(guestCatalogModel.mapPlatformCategoryForOwner);
}

export async function createPlatformGuestCategory(vertical, body) {
  const row = await guestCatalogModel.createPlatformGuestCategory(vertical, body);
  return guestCatalogModel.mapPlatformCategoryForOwner(row);
}

export async function updatePlatformGuestCategory(id, vertical, body) {
  const row = await guestCatalogModel.updatePlatformGuestCategory(id, vertical, body);
  return guestCatalogModel.mapPlatformCategoryForOwner(row);
}

export async function deletePlatformGuestCategory(id) {
  return guestCatalogModel.deletePlatformGuestCategory(id);
}

export async function saveOwnerFlashBanners(orgId, banners) {
  return guestCatalogModel.replaceFlashBanners(orgId, banners);
}

export async function saveOwnerGuestPackages(orgId, packages) {
  const rows = await guestCatalogModel.replaceGuestPackages(orgId, packages);
  return rows.map(mapPackage);
}

export async function saveOwnerBranchHours(branchId, rows) {
  return guestCatalogModel.upsertBranchHours(branchId, rows);
}