export type StaffPinSession = {
  token: string;
  staff: {
    id: string;
    profileId: string;
    name: string;
    role: string;
    jobTitle?: string;
    staffCode: string;
    orgId: string;
    orgSlug: string;
    orgName: string;
  };
};

const KEY = 'lonsa_staff_pin_session_v1';
export const STAFF_SESSION_CHANGED_EVENT = 'lonsa:staff-session-changed';

export function getStaffSession(): StaffPinSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffPinSession;
    return parsed?.token ? parsed : null;
  } catch {
    return null;
  }
}

export function getStaffSessionToken(): string | null {
  return getStaffSession()?.token ?? null;
}

export function setStaffSession(session: StaffPinSession): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
    window.dispatchEvent(new CustomEvent(STAFF_SESSION_CHANGED_EVENT));
  } catch {
    /* ignore */
  }
}

export function clearStaffSession(): void {
  try {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new CustomEvent(STAFF_SESSION_CHANGED_EVENT));
  } catch {
    /* ignore */
  }
}
