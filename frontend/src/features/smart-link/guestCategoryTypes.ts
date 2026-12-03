export type CategoryAudience = 'ALL' | 'WOMEN' | 'MEN';

export type GuestCategoryRow = {
  id?: string;
  slug: string;
  label: string;
  fullLabel: string;
  parentSlug: string | null;
  sortOrder: number;
  isVisible: boolean;
  showInGuestHeader: boolean;
  isPackagesBadge: boolean;
  audience?: CategoryAudience;
  imageUrl: string;
};