import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clearDevSession } from './devSession';
import { registerApiAccessToken } from '@/lib/api';
import { clearBootstrapCache, invalidateApiCache } from '@/lib/apiCache';
import {
  clearStaffSession,
  getStaffSession,
  STAFF_SESSION_CHANGED_EVENT,
  type StaffPinSession,
} from '@/lib/staffSessionStorage';
import { clearStoredTenant } from '@/lib/tenantStorage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type AuthContextValue = {
  session: Session | null;
  staffSession: StaffPinSession | null;
  loading: boolean;
  configured: boolean;
  isAuthenticated: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [staffSession, setStaffSessionState] = useState<StaffPinSession | null>(() => getStaffSession());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sync = () => setStaffSessionState(getStaffSession());
    window.addEventListener(STAFF_SESSION_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(STAFF_SESSION_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    registerApiAccessToken(() => session?.access_token ?? staffSession?.token ?? null);
  }, [session?.access_token, staffSession?.token]);

  useEffect(() => {
    if (isSupabaseConfigured) {
      clearDevSession();
    }

    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!next) {
        clearDevSession();
        clearBootstrapCache();
        invalidateApiCache();
      }
      setSession(next);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const isAuthenticated = Boolean(session) || Boolean(staffSession);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      staffSession,
      loading,
      configured: isSupabaseConfigured,
      isAuthenticated,
      signOut: async () => {
        clearDevSession();
        clearStaffSession();
        clearBootstrapCache();
        clearStoredTenant();
        if (supabase) await supabase.auth.signOut();
        setSession(null);
        setStaffSessionState(null);
      },
    }),
    [session, staffSession, loading, isAuthenticated],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}