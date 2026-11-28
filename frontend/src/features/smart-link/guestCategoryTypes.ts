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
  imageUrl: string;
};