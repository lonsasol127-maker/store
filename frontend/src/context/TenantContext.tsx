import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { clearBootstrapCache, invalidateApiCache, readBootstrapCache, writeBootstrapCache } from '@/lib/apiCache';
import { STAFF_SESSION_CHANGED_EVENT } from '@/lib/staffSessionStorage';
import { clearStoredTenant, setStoredTenant } from '@/lib/tenantStorage';
import { normalizeStaffAccess, type StaffAccessConfig } from '@lon-crm/shared';

type Branch = { id: string; name: string; area?: string; factor?: number };

type TenantState = {
  ready: boolean;
  error: string | null;
  disconnected: { orgName?: string | null; reason?: string | null } | null;
  orgSlug: string | null;
  orgName: string | null;
  role: string | null;
  staffAccess: StaffAccessConfig | null;
  branchId: string | null;
  branches: Branch[];
  updateStaffAccess: (next: StaffAccessConfig) => void;
};

const TenantContext = createContext<TenantState>({
  ready: false,
  error: null,
  disconnected: null,
  orgSlug: null,
  orgName: null,
  role: null,
  staffAccess: null,
  branchId: null,
  branches: [],
  updateStaffAccess: () => {},
});

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Omit<TenantState, 'updateStaffAccess'>>({
    ready: false,
    error: null,
    disconnected: null,
    orgSlug: null,
    orgName: null,
    role: null,
    staffAccess: null,
    branchId: null,
    branches: [],
  });

  const [authBump, setAuthBump] = useState(0);

  useEffect(() => {
    const bump = () => setAuthBump((n) => n + 1);
    window.addEventListener(STAFF_SESSION_CHANGED_EVENT, bump);
    return () => window.removeEventListener(STAFF_SESSION_CHANGED_EVENT, bump);
  }, []);

  useEffect(() => {
    let cancelled = false;

    function applyBootstrap(data: {
      orgSlug: string;
      orgName?: string;
      role?: string;
      staffAccess?: StaffAccessConfig;
      branchId?: string | null;
      branches?: Branch[];
    }) {
      const branchId = data.branchId ?? null;
      if (data.orgSlug) setStoredTenant(data.orgSlug, branchId);
      setState({
        ready: true,
        error: null,
        disconnected: null,
        orgSlug: data.orgSlug,
        orgName: data.orgName ?? null,
        role: data.role ?? null,
        staffAccess: data.staffAccess ? normalizeStaffAccess(data.staffAccess) : null,
        branchId,
        branches: data.branches ?? [],
      });
    }

    const cached = readBootstrapCache() as {
      orgSlug?: string;
      orgName?: string;
      role?: string;
      staffAccess?: StaffAccessConfig;
      branchId?: string | null;
      branches?: Branch[];
    } | null;

    if (cached?.orgSlug) {
      applyBootstrap(cached as { orgSlug: string });
    }

    apiFetch('/tenant/bootstrap')
      .then(async (r) => {
        if (!r.ok) {
          if (r.status === 401) {
            clearStoredTenant();
            clearBootstrapCache();
            invalidateApiCache();
            if (!cancelled) {
              setState({
                ready: false,
                error: null,
                disconnected: null,
                orgSlug: null,
                orgName: null,
                role: null,
                staffAccess: null,
                branchId: null,
                branches: [],
              });
            }
            return null;
          }
          const body = (await r.json().catch(() => ({}))) as {
            error?: { code?: string; message?: string; orgName?: string | null; reason?: string | null };
          };
          if (body?.error?.code === 'ORG_DISCONNECTED') {
            clearStoredTenant();
            clearBootstrapCache();
            invalidateApiCache();
            if (!cancelled) {
              setState({
                ready: true,
                error: body.error.message ?? 'Workspace disconnected.',
                disconnected: { orgName: body.error.orgName, reason: body.error.reason },
                orgSlug: null,
                orgName: null,
                role: null,
                staffAccess: null,
                branchId: null,
                branches: [],
              });
            }
            return null;
          }
          throw new Error(body?.error?.message ?? `HTTP ${r.status}`);
        }
        return r.json();
      })
      .then((data) => {
        if (cancelled || !data) return;
        writeBootstrapCache(data as Record<string, unknown>);
        applyBootstrap(data);
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setState((s) => ({ ...s, ready: true, error: e.message }));
      });

    function onBranchChange(e: Event) {
      const id = (e as CustomEvent<{ branchId: string }>).detail?.branchId;
      if (id) setState((s) => ({ ...s, branchId: id }));
    }
    window.addEventListener('lon-branch-change', onBranchChange);

    return () => {
      cancelled = true;
      window.removeEventListener('lon-branch-change', onBranchChange);
    };
  }, [authBump]);

  const updateStaffAccess = useCallback((next: StaffAccessConfig) => {
    const normalized = normalizeStaffAccess(next);
    setState((s) => ({ ...s, staffAccess: normalized }));
    const cached = readBootstrapCache();
    if (cached) {
      writeBootstrapCache({ ...cached, staffAccess: normalized });
    }
  }, []);

  const value = useMemo(() => ({ ...state, updateStaffAccess }), [state, updateStaffAccess]);
  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  return useContext(TenantContext);
}

export function branchQuery(branchId: string | null) {
  return branchId ? `branchId=${encodeURIComponent(branchId)}` : '';
}