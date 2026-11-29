import { API_PREFIX } from '@lon-crm/shared';
import { getApiBaseUrl } from './api';

function apiPath(input: string) {
  const normalized = input.startsWith('/') ? input : `/${input}`;
  return normalized.startsWith(API_PREFIX) ? normalized : `${API_PREFIX}${normalized}`;
}

/** Public salon APIs — never sends staff JWT or X-Org-Id from CRM session. */
export async function publicGuestFetch(
  path: string,
  init: RequestInit = {},
  guestToken?: string | null,
) {
  const headers = new Headers(init.headers);
  if (guestToken) {
    headers.set('X-Guest-Token', guestToken);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const url = `${getApiBaseUrl()}${apiPath(path)}`;
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers, credentials: 'include', mode: 'cors' });
  } catch {
    throw new Error(
      'Cannot reach the booking API. Check that the backend is running on port 8080 (npm run dev).',
    );
  }
  return res;
}

export type GuestSessionResponse = {
  guestToken: string;
  customer: { id: string; fullName: string; phone: string; authUserId?: string | null };
  orgName: string;
  orgSlug: string;
  appointments: GuestAppointmentDto[];
};

export type GuestAppointmentDto = {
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

export async function verifyGuestOtpApi(body: {
  phone: string;
  otp: string;
  orgSlug: string;
  customerName?: string;
}) {
  const res = await publicGuestFetch('public/guest/verify-otp', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message ?? json.error?.message ?? 'OTP verification failed');
  }
  return json as GuestSessionResponse;
}

export async function fetchGuestAppointments(orgSlug: string, guestToken: string) {
  const res = await publicGuestFetch(
    `public/guest/appointments?org=${encodeURIComponent(orgSlug)}`,
    {},
    guestToken,
  );
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message ?? json.error?.message ?? 'Could not load appointments');
  }
  return json as {
    appointments: GuestAppointmentDto[];
    visitRatings?: Record<string, number>;
    customer?: { full_name?: string };
  };
}

export async function submitGuestSalonReview(
  orgSlug: string,
  guestToken: string,
  body: { stars: number; tags?: string[]; note?: string },
) {
  const res = await publicGuestFetch(
    'public/guest/reviews/salon',
    { method: 'POST', body: JSON.stringify({ orgSlug, ...body }) },
    guestToken,
  );
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error?.message ?? 'Could not save review');
  }
  return json as { ok: boolean };
}

export async function submitGuestVisitReview(
  orgSlug: string,
  guestToken: string,
  body: { appointmentId: string; stars: number },
) {
  const res = await publicGuestFetch(
    'public/guest/reviews/visit',
    { method: 'POST', body: JSON.stringify({ orgSlug, ...body }) },
    guestToken,
  );
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error?.message ?? 'Could not save rating');
  }
  return json as { ok: boolean };
}

export async function submitGuestCartBooking(
  orgSlug: string,
  guestToken: string,
  items: { id: string; name: string; price: number; qty: number; durationMinutes?: number }[],
  opts?: {
    branchId?: string;
    dayOffset?: number;
    slot?: number;
    staffMemberId?: string;
  },
) {
  const res = await publicGuestFetch(
    'public/guest/bookings',
    {
      method: 'POST',
      body: JSON.stringify({
        orgSlug,
        items,
        branchId: opts?.branchId,
        dayOffset: opts?.dayOffset,
        slot: opts?.slot,
        staffMemberId: opts?.staffMemberId || undefined,
      }),
    },
    guestToken,
  );
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message ?? json.error?.message ?? 'Booking failed');
  }
  return json as { ok: boolean; appointments: GuestAppointmentDto[]; message: string };
}

export type GuestSlotGroup = {
  label: string;
  slots: { label: string; value: number; startsAt: string }[];
};

export async function fetchGuestSlots(params: {
  orgSlug: string;
  branchId?: string;
  dayOffset: number;
  durationMinutes?: number;
  staffMemberId?: string;
}) {
  const q = new URLSearchParams({
    org: params.orgSlug,
    dayOffset: String(params.dayOffset),
    durationMinutes: String(params.durationMinutes ?? 30),
  });
  if (params.branchId) q.set('branchId', params.branchId);
  if (params.staffMemberId) q.set('staffMemberId', params.staffMemberId);
  const res = await publicGuestFetch(`public/booking/slots?${q.toString()}`);
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message ?? json.error?.message ?? 'Could not load time slots');
  }
  return json as {
    closed: boolean;
    groups: GuestSlotGroup[];
    dayLabel?: string;
    defaultSlot?: number | null;
  };
}

export async function fetchCategoryServices(orgSlug: string, categorySlug: string) {
  const res = await publicGuestFetch(
    `public/guest/categories/${encodeURIComponent(categorySlug)}/services?org=${encodeURIComponent(orgSlug)}`,
  );
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.message ?? json.error?.message ?? 'Could not load services');
  }
  return json as {
    slug: string;
    services: {
      id: string;
      name: string;
      price: number;
      durationMinutes: number;
      imageUrl?: string | null;
    }[];
  };
}