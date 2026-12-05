import { API_PREFIX, resolveApiBase } from '@lon-crm/shared';
import { cachedGet, clearBootstrapCache, invalidateApiCache } from './apiCache';
import { clearStaffSession, getStaffSessionToken } from './staffSessionStorage';
import { supabase } from './supabase';
import { clearStoredTenant, getStoredBranchId, getStoredOrgSlug } from './tenantStorage';

function computeApiBase(): string {
  const browserOrigin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : undefined;
  return resolveApiBase({
    apiUrlFromEnv: import.meta.env.VITE_API_URL,
    isDev: import.meta.env.DEV,
    browserOrigin,
  });
}

const API_BASE = computeApiBase();

let readAccessToken: (() => string | null | undefined) | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let signingOutOn401 = false;

/** Fallback token reader when auth session state updates immediately after login. */
export function registerApiAccessToken(reader: () => string | null | undefined) {
  readAccessToken = reader;
}

export async function resolveAccessToken(): Promise<string | null> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) return data.session.access_token;
  }
  const fromCtx = readAccessToken?.() ?? null;
  if (fromCtx) return fromCtx;
  const staffToken = getStaffSessionToken();
  if (staffToken) return staffToken;
  if (!supabase) return null;
  const { data: userData } = await supabase.auth.getUser();
  return userData.user ? (await supabase.auth.getSession()).data.session?.access_token ?? null : null;
}

async function refreshSessionSingleFlight(): Promise<string | null> {
  if (!supabase) return null;
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = supabase.auth
    .refreshSession()
    .then(({ data, error }) => {
      if (error || !data.session?.access_token) return null;
      return data.session.access_token;
    })
    .catch(() => null)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

async function handlePermanent401(): Promise<void> {
  if (signingOutOn401) return;
  signingOutOn401 = true;
  try {
    clearBootstrapCache();
    clearStoredTenant();
    clearStaffSession();
    invalidateApiCache();
    if (supabase) {
      await supabase.auth.signOut({ scope: 'local' });
    }
  } catch {
    // Ignore sign-out cleanup failures
  } finally {
    window.setTimeout(() => {
      signingOutOn401 = false;
    }, 1500);
  }
}

export function getApiBaseUrl(): string {
  return API_BASE;
}

export async function apiFetch(input: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);

  const adminRoute = /\/admin(\/|$)/.test(input);
  const bootstrapRoute = /\/tenant\/bootstrap/.test(input);
  const publicRoute = /\/public\//.test(input);
  const superadminCheckRoute = /\/auth\/superadmin/.test(input);
  const skipAuth = import.meta.env.VITE_SKIP_AUTH === 'true';

  const orgSlug = getStoredOrgSlug();
  if (!adminRoute && !bootstrapRoute && !publicRoute && orgSlug) {
    headers.set('X-Org-Id', orgSlug);
  }
  const branchId = getStoredBranchId();
  if (!adminRoute && !publicRoute && branchId) headers.set('X-Branch-Id', branchId);
  if (skipAuth) {
    headers.set('X-Dev-Role', 'manager');
  }

  const token = !publicRoute ? await resolveAccessToken() : null;
  if (token) headers.set('Authorization', `Bearer ${token}`);

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const normalized = input.startsWith('/') ? input : `/${input}`;
  const path =
    normalized === '/health' || input.startsWith('http')
      ? normalized
      : input.startsWith(API_PREFIX)
        ? input
        : `${API_PREFIX}${normalized}`;
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const isGet = (init.method ?? 'GET').toUpperCase() === 'GET';
  const useCache =
    isGet &&
    !adminRoute &&
    !publicRoute &&
    !path.includes('/auth/') &&
    !path.includes('/tenant/bootstrap') &&
    !path.includes('/notifications') &&
    !path.includes('/staff/me/');

  const skip401Recovery = publicRoute || skipAuth || superadminCheckRoute || !supabase;

  async function runWithAuthRetry(): Promise<Response> {
    const res = await fetch(url, { ...init, headers, credentials: 'include', mode: 'cors' });
    if (res.status !== 401 || skip401Recovery) return res;

    const freshToken = await refreshSessionSingleFlight();
    if (freshToken) {
      const retryHeaders = new Headers(headers);
      retryHeaders.set('Authorization', `Bearer ${freshToken}`);
      const retryRes = await fetch(url, {
        ...init,
        headers: retryHeaders,
        credentials: 'include',
        mode: 'cors',
      });
      if (retryRes.status !== 401) return retryRes;
      await handlePermanent401();
      return retryRes;
    }

    await handlePermanent401();
    return res;
  }

  if (useCache) {
    return cachedGet(url, runWithAuthRetry);
  }
  return runWithAuthRetry();
}

/** Avoid infinite spinners when the API is down or VITE_API_URL points at localhost. */
export async function apiFetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = 12_000,
) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const ext = init.signal;
  if (ext) {
    ext.addEventListener('abort', () => ctrl.abort(), { once: true });
  }
  try {
    return await apiFetch(input, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export { invalidateApiCache };