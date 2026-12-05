import { homeRouteForRole, type StaffAccessConfig } from '@lon-crm/shared';
import type { NavigateFunction } from 'react-router-dom';
import { apiFetchWithTimeout, getApiBaseUrl } from '@/lib/api';
import { clearBootstrapCache, invalidateApiCache, writeBootstrapCache } from '@/lib/apiCache';
import { clearStoredTenant, setStoredTenant } from '@/lib/tenantStorage';

export function buildDisconnectedRoute(orgName?: string | null, reason?: string | null) {
  const params = new URLSearchParams({ reason: 'disconnected' });
  if (orgName) params.set('org', orgName);
  if (reason) params.set('note', reason);
  return `/access-pending?${params.toString()}`;
}

export async function isSuperadminSession(): Promise<boolean> {
  const res = await apiFetchWithTimeout('/auth/superadmin', {}, 12_000);
  return res.ok;
}

function goApiUnreachable(navigate: NavigateFunction) {
  const params = new URLSearchParams({ reason: 'api' });
  const base = getApiBaseUrl();
  if (base) params.set('api', base);
  navigate(`/access-pending?${params.toString()}`, { replace: true });
}

export async function redirectAfterAuth(navigate: NavigateFunction) {
  try {
    const res = await apiFetchWithTimeout('/tenant/bootstrap', {}, 12_000);
    if (res.status >= 500) {
      navigate(`/access-pending?reason=api&api=${encodeURIComponent(getApiBaseUrl())}`, { replace: true });
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as {
        orgSlug: string;
        branchId: string | null;
        role: string;
        staffAccess?: StaffAccessConfig;
        orgName?: string;
        branches?: unknown[];
      };
      setStoredTenant(data.orgSlug, data.branchId);
      writeBootstrapCache(data as Record<string, unknown>);
      if (data.branchId) {
        void apiFetchWithTimeout(`dashboard/detail?branchId=${encodeURIComponent(data.branchId)}`, {}, 12_000);
      }
      const rLower = String(data.role ?? '').toLowerCase();
      if ((rLower === 'staff' || rLower === 'team') && data.orgSlug) {
        navigate(`/team/${encodeURIComponent(data.orgSlug)}`, { replace: true });
        return;
      }
      navigate(homeRouteForRole(data.role, data.staffAccess), { replace: true });
      return;
    }

    const errBody = (await res.clone().json().catch(() => ({}))) as {
      error?: { code?: string; orgName?: string | null; reason?: string | null };
    };
    if (errBody?.error?.code === 'ORG_DISCONNECTED') {
      clearStoredTenant();
      clearBootstrapCache();
      invalidateApiCache();
      try {
        if (await isSuperadminSession()) {
          navigate('/platform', { replace: true });
          return;
        }
      } catch {
        /* fall through */
      }
      navigate(buildDisconnectedRoute(errBody.error.orgName, errBody.error.reason), { replace: true });
      return;
    }

    try {
      if (await isSuperadminSession()) {
        navigate('/platform', { replace: true });
        return;
      }
    } catch {
      /* network — fall through */
    }

    navigate('/access-pending', { replace: true });
  } catch {
    goApiUnreachable(navigate);
  }
}