import { DEFAULT_GUEST_SCHEDULE, type GuestCartSchedule } from './customerSalonSchedule';

export const MOCK_CUSTOMER_OTP = '123456';

export type CustomerTab = 'home' | 'appointment' | 'cart';

export type CartLine = {
  id: string;
  name: string;
  price: number;
  qty: number;
  imageUrl?: string | null;
  durationMinutes?: number;
  packageRefId?: string;
};

export type GuestAppointment = {
  id: string;
  title: string;
  when: string;
  status: string;
  price?: number;
  startsAt?: string;
  dateLabel?: string;
  timeLabel?: string;
  specialist?: string;
  branchName?: string;
  locationLabel?: string;
  refCode?: string;
};

export type GuestProfile = {
  firstName: string;
  lastName: string;
  email: string;
  gender: string;
  dob: string;
};

export const EMPTY_GUEST_PROFILE: GuestProfile = {
  firstName: '',
  lastName: '',
  email: '',
  gender: '',
  dob: '',
};

export function isGuestProfileComplete(p: GuestProfile): boolean {
  return Boolean(
    p.firstName.trim() && p.lastName.trim() && p.email.trim() && p.gender.trim() && p.dob.trim(),
  );
}

export type CustomerSalonState = {
  authenticated: boolean;
  phone: string;
  customerId: string;
  customerName: string;
  authUserId: string;
  guestToken: string;
  activeTab: CustomerTab;
  cart: CartLine[];
  appointments: GuestAppointment[];
  schedule: GuestCartSchedule;
  profile: GuestProfile;
  loyaltyPts: number;
  /** Stars 1–5 for past visits (by appointment id). */
  visitRatings: Record<string, number>;
  profileBonusClaimed: boolean;
};

const DEFAULT_STATE: CustomerSalonState = {
  authenticated: false,
  phone: '',
  customerId: '',
  customerName: '',
  authUserId: '',
  guestToken: '',
  activeTab: 'home',
  cart: [],
  appointments: [],
  schedule: { ...DEFAULT_GUEST_SCHEDULE },
  profile: { ...EMPTY_GUEST_PROFILE },
  loyaltyPts: 480,
  visitRatings: {},
  profileBonusClaimed: false,
};

function storageKey(orgSlug: string) {
  return `lonsa_customer_app_v2_${orgSlug}`;
}

export function loadCustomerSalonState(orgSlug: string): CustomerSalonState {
  try {
    const raw = localStorage.getItem(storageKey(orgSlug));
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<CustomerSalonState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
      schedule: parsed.schedule
        ? { ...DEFAULT_GUEST_SCHEDULE, ...parsed.schedule }
        : { ...DEFAULT_GUEST_SCHEDULE },
      profile: parsed.profile ? { ...EMPTY_GUEST_PROFILE, ...parsed.profile } : { ...EMPTY_GUEST_PROFILE },
      loyaltyPts: typeof parsed.loyaltyPts === 'number' ? parsed.loyaltyPts : 480,
      visitRatings:
        parsed.visitRatings && typeof parsed.visitRatings === 'object'
          ? (parsed.visitRatings as Record<string, number>)
          : {},
      profileBonusClaimed: Boolean(parsed.profileBonusClaimed),
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveCustomerSalonState(orgSlug: string, state: CustomerSalonState) {
  try {
    localStorage.setItem(storageKey(orgSlug), JSON.stringify(state));
  } catch {
    /* private mode */
  }
}

/** Clears guest session but keeps phone for faster sign-in. */
export function guestLoggedOutState(prev: CustomerSalonState): CustomerSalonState {
  return {
    ...DEFAULT_STATE,
    phone: prev.phone,
    activeTab: 'home',
  };
}