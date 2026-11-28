import { guestParents, resolveGuestSlugPicks } from './guestCategoryPickers';
import type { GuestCategoryRow } from './guestCategoryTypes';

/** Pill labels for POS / owner lists — main guest categories first, then any extra POS labels */
export function buildServiceCategoryTabLabels(
  guestCategories: GuestCategoryRow[],
  services: { category?: string }[],
): string[] {
  const parents = guestParents(guestCategories).filter((c) => c.isVisible !== false);
  const ordered = parents.map((p) => p.label).filter(Boolean);
  const seen = new Set(ordered.map((l) => l.toLowerCase()));
  for (const s of services) {
    const label = (s.category ?? '').trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      ordered.push(label);
    }
  }
  return ordered;
}

export function serviceMatchesGuestMain(
  guestCategories: GuestCategoryRow[],
  service: { category?: string; guestCategorySlug?: string },
  mainSlug: string,
): boolean {
  if (!mainSlug) return true;
  const parent = guestCategories.find((c) => !c.parentSlug && c.slug === mainSlug);
  if (!parent) return false;

  const slug = service.guestCategorySlug?.trim() ?? '';
  if (slug) {
    const { mainSlug: resolved } = resolveGuestSlugPicks(guestCategories, slug);
    if (resolved === mainSlug) return true;
  }

  const cat = (service.category ?? '').trim().toLowerCase();
  return cat === parent.label.trim().toLowerCase() || cat === parent.slug;
}