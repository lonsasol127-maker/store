export type GuestPackageVariant = {
  id: string;
  name: string;
  description?: string;
  price: number;
  mrp?: number;
};

export type GuestPackageAddon = {
  name: string;
  price: number;
};

export type GuestPackageHeroOffer = {
  label: string;
  priceFrom: number;
};

export type GuestPackageRow = {
  id?: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  discountLabel: string;
  durationMinutes: number;
  sortOrder: number;
  isActive: boolean;
  showInHero: boolean;
  showInSpotlight: boolean;
  heroBadgeText: string;
  heroOfferLines: GuestPackageHeroOffer[];
  variants: GuestPackageVariant[];
  addons: GuestPackageAddon[];
};

export function emptyGuestPackage(sortOrder = 0): GuestPackageRow {
  return {
    title: '',
    subtitle: 'Pick from 2 services',
    imageUrl: '',
    discountLabel: 'Upto 20% OFF',
    durationMinutes: 60,
    sortOrder,
    isActive: true,
    showInHero: false,
    showInSpotlight: true,
    heroBadgeText: '✦ Best Value Offer ✦',
    heroOfferLines: [],
    variants: [],
    addons: [],
  };
}