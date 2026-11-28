import type { GuestCategoryRow } from './guestCategoryTypes';

export function guestParents(categories: GuestCategoryRow[]) {
  return categories.filter((c) => !c.parentSlug).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function guestSubsForParent(categories: GuestCategoryRow[], parentSlug: string) {
  return categories
    .filter((c) => c.parentSlug === parentSlug)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Map stored guest_category_slug back to main + sub picks */
export function resolveGuestSlugPicks(categories: GuestCategoryRow[], slug: string) {
  const trimmed = slug.trim();
  if (!trimmed) return { mainSlug: '', subSlug: '' };

  const sub = categories.find((c) => c.parentSlug && c.slug === trimmed);
  if (sub) return { mainSlug: sub.parentSlug ?? '', subSlug: sub.slug };

  const main = categories.find((c) => !c.parentSlug && c.slug === trimmed);
  if (main) return { mainSlug: main.slug, subSlug: '' };

  return { mainSlug: '', subSlug: trimmed };
}

export function guestSlugForService(mainSlug: string, subSlug: string) {
  const sub = subSlug.trim();
  if (sub) return sub;
  return mainSlug.trim();
}