import { useTenant } from '@/context/TenantContext';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { fmtTime, inr } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { hasPermission } from '@lon-crm/shared';
import {
  Bell,
  CalendarClock,
  Check,
  Download,
  ExternalLink,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  Package,
  Phone,
  Play,
  Search,
  Sparkles,
  User,
  UserCheck,
  UsersRound,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import './staff-mobile-app.css';

type TabKey = 'home' | 'sch' | 'customers' | 'inventory' | 'earn' | 'me';

type CalAppt = {
  id: string;
  stylistId: string;
  customer: string;
  service: string;
  start: number;
  duration: number;
  status: string;
  price: number;
};

type CustItem = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  tier?: string;
  visits: number;
  spend: number;
  lastVisitDays?: number | null;
  favourite?: string;
  notes?: string;
};

type InvProduct = {
  id: string;
  name: string;
  sku?: string;
  cat?: string;
  stock: number;
  min: number;
  price?: number;
  unit?: string;
};

type StaffMemberRow = {
  id: string;
  name: string;
  email?: string;
  role: string;
  memberRole?: string;
  shift?: string | null;
  attendance?: string | null;
  revenue: number;
  services?: number;
  base?: number;
  commission?: number;
  netPay: number;
};

type ToastItem = { id: number; text: string; kind?: 'pk' };

type ShiftState = {
  inAt: number | null;
  outAt: number | null;
  hideInstallHint?: boolean;
};

function applyStaffPwaMeta(orgSlug: string, title: string) {
  document.title = `${title} — Team`;
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (theme) theme.content = '#2a1520';
  let manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifest) {
    manifest = document.createElement('link');
    manifest.rel = 'manifest';
    document.head.appendChild(manifest);
  }
  manifest.href = `/api/v1/public/staff/manifest.webmanifest?org=${encodeURIComponent(orgSlug)}`;
}

function greetingForHour() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatClock(ts: number) {
  return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function formatElapsed(inAt: number | null, outAt: number | null) {
  if (!inAt) return '';
  const mins = Math.max(0, Math.floor(((outAt || Date.now()) - inAt) / 60000));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function statusTag(status: string) {
  const s = status.toLowerCase();
  if (s === 'completed') return <span className="zuro-tag gr">Done</span>;
  if (s === 'in-progress') return <span className="zuro-tag">In service</span>;
  if (s === 'pending') return <span className="zuro-tag pk">Waiting</span>;
  if (s === 'no-show') return <span className="zuro-tag pk">No-show</span>;
  return <span className="zuro-tag mute">Upcoming</span>;
}

export function StaffMobileAppPage() {
  const { orgSlug = 'lon-demo' } = useParams<{ orgSlug: string }>();
  const navigate = useNavigate();
  const { session, loading: authLoading, isAuthenticated, signOut } = useAuth();
  const { ready: tenantReady, error: tenantError, orgName, role, staffAccess, branchId, branches } = useTenant();
  const { canInstall, installApp, isStandalone } = usePwaInstall();

  const [splashDone, setSplashDone] = useState(false);
  const [splashTimedOut, setSplashTimedOut] = useState(false);
  const [publicBrand, setPublicBrand] = useState<{ orgName?: string; logoUrl?: string | null }>({});
  const [tab, setTab] = useState<TabKey>('home');
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Login gate state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Shift check-in persisted locally per org + user
  const shiftKey = `lonsa_staff_shift_${orgSlug}_${session?.user?.id ?? 'anon'}`;
  const [shift, setShift] = useState<ShiftState>({ inAt: null, outAt: null });

  // Live module states
  const [appts, setAppts] = useState<CalAppt[]>([]);
  const [customers, setCustomers] = useState<CustItem[]>([]);
  const [custQuery, setCustQuery] = useState('');
  const [products, setProducts] = useState<InvProduct[]>([]);
  const [invQuery, setInvQuery] = useState('');
  const [invFilter, setInvFilter] = useState<'all' | 'low'>('all');
  const [staffRows, setStaffRows] = useState<StaffMemberRow[]>([]);
  const [notifications, setNotifications] = useState<{ id: string; title: string; body?: string; time?: string }[]>([]);

  // Bottom sheets
  const [activeAppt, setActiveAppt] = useState<CalAppt | null>(null);
  const [apptBusy, setApptBusy] = useState(false);
  const [activeCust, setActiveCust] = useState<CustItem | null>(null);
  const [activeProduct, setActiveProduct] = useState<InvProduct | null>(null);
  const [installSheet, setInstallSheet] = useState(false);
  const [notifSheet, setNotifSheet] = useState(false);

  const pushToast = useCallback((text: string, kind?: 'pk') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setSplashDone(true), 700);
    const maxT = window.setTimeout(() => setSplashTimedOut(true), 2200);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(maxT);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/v1/public/guest/options?org=${encodeURIComponent(orgSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json) {
          setPublicBrand({ orgName: json.orgName, logoUrl: json.branding?.logoUrl ?? null });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [orgSlug]);

  const fallbackSlugTitle = orgSlug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const salonTitle = orgName || publicBrand.orgName || fallbackSlugTitle || 'LonSa Salon';

  useEffect(() => {
    applyStaffPwaMeta(orgSlug, salonTitle);
  }, [orgSlug, salonTitle]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(shiftKey);
      if (raw) setShift(JSON.parse(raw) as ShiftState);
    } catch {
      /* ignore */
    }
  }, [shiftKey]);

  const saveShift = useCallback(
    (next: ShiftState) => {
      setShift(next);
      try {
        localStorage.setItem(shiftKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
    },
    [shiftKey],
  );

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      pushToast('Back online. Everything is synced.');
    };
    const onOffline = () => {
      setOnline(false);
      pushToast('You’re offline. Changes are saved on this phone.', 'pk');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [pushToast]);

  const effectiveRole = role ?? 'staff';
  const canCalendar = hasPermission(effectiveRole, 'calendar:read', staffAccess);
  const canCalendarWrite = hasPermission(effectiveRole, 'calendar:write', staffAccess);
  const canCustomers = hasPermission(effectiveRole, 'customers:read', staffAccess);
  const canInventory = hasPermission(effectiveRole, 'inventory:read', staffAccess);
  const canStaff = hasPermission(effectiveRole, 'staff:read', staffAccess) || effectiveRole === 'staff';
  const canAi = hasPermission(effectiveRole, 'ai:read', staffAccess);

  const loadLiveData = useCallback(async () => {
    if (!isAuthenticated || !tenantReady) return;
    const bParam = branchId ? `branchId=${encodeURIComponent(branchId)}&` : '';

    const tasks: Promise<void>[] = [];

    if (canCalendar) {
      tasks.push(
        apiFetch(`/calendar?${bParam}dayOffset=0`)
          .then(async (r) => {
            if (!r.ok) return;
            const j = (await r.json()) as { appointments?: CalAppt[] };
            if (Array.isArray(j.appointments)) setAppts(j.appointments);
          })
          .catch(() => {}),
      );
    }

    if (canCustomers) {
      tasks.push(
        apiFetch('/customers')
          .then(async (r) => {
            if (!r.ok) return;
            const j = (await r.json()) as { customers?: CustItem[] };
            if (Array.isArray(j.customers)) setCustomers(j.customers);
          })
          .catch(() => {}),
      );
    }

    if (canInventory) {
      tasks.push(
        apiFetch('/inventory')
          .then(async (r) => {
            if (!r.ok) return;
            const j = (await r.json()) as { products?: InvProduct[] };
            if (Array.isArray(j.products)) setProducts(j.products);
          })
          .catch(() => {}),
      );
    }

    if (canStaff && branchId) {
      tasks.push(
        apiFetch(`/staff?branchId=${encodeURIComponent(branchId)}`)
          .then(async (r) => {
            if (!r.ok) return;
            const j = (await r.json()) as { staff?: StaffMemberRow[] };
            if (Array.isArray(j.staff)) setStaffRows(j.staff);
          })
          .catch(() => {}),
      );
    }

    if (branchId) {
      tasks.push(
        apiFetch(`/notifications?branchId=${encodeURIComponent(branchId)}`)
          .then(async (r) => {
            if (!r.ok) return;
            const j = (await r.json()) as {
              items?: { id?: string; title?: string; subtitle?: string; time?: string }[];
              notifications?: { id?: string; title?: string; message?: string; time?: string }[];
            };
            const rawList = j.items ?? j.notifications ?? [];
            setNotifications(
              rawList.map((n, idx) => ({
                id: String(n.id ?? idx),
                title: String(n.title ?? 'Notification'),
                body: String((n as { subtitle?: string; message?: string }).subtitle ?? (n as { message?: string }).message ?? ''),
                time: n.time ? String(n.time) : '',
              })),
            );
          })
          .catch(() => {}),
      );
    }

    await Promise.all(tasks);
  }, [isAuthenticated, tenantReady, branchId, canCalendar, canCustomers, canInventory, canStaff]);

  useEffect(() => {
    void loadLiveData();
  }, [loadLiveData]);

  const meProfile = useMemo(() => {
    const emailMatch = session?.user?.email?.toLowerCase();
    const matched = staffRows.find((s) => emailMatch && s.email?.toLowerCase() === emailMatch);
    const metaName =
      (session?.user?.user_metadata?.full_name as string | undefined) ||
      (session?.user?.user_metadata?.name as string | undefined);
    const fullName = matched?.name || metaName || session?.user?.email?.split('@')[0] || 'Team member';
    const firstName = fullName.split(/\s+/)[0] || 'Team';
    const roleLabel =
      matched?.role ||
      (effectiveRole === 'owner' ? 'Owner' : effectiveRole === 'manager' ? 'Manager' : 'Stylist');
    return {
      fullName,
      firstName,
      initial: firstName.charAt(0).toUpperCase() || 'L',
      roleLabel,
      branchName: branches[0]?.name ?? salonTitle,
      commissionRate: 0.3,
      monthlyEarned: matched?.commission ?? 0,
      netPay: matched?.netPay ?? 0,
      shiftText: matched?.shift ?? '10:00 AM – 8:00 PM',
      attendance: matched?.attendance ?? 'Present',
    };
  }, [session, staffRows, effectiveRole, branches, salonTitle]);

  const sortedAppts = useMemo(
    () => [...appts].sort((a, b) => a.start - b.start),
    [appts],
  );
  const doneAppts = useMemo(
    () => sortedAppts.filter((a) => a.status === 'completed'),
    [sortedAppts],
  );
  const pendingAppts = useMemo(
    () => sortedAppts.filter((a) => a.status === 'pending'),
    [sortedAppts],
  );
  const nextAppt = useMemo(
    () => sortedAppts.find((a) => a.status !== 'completed' && a.status !== 'no-show') ?? null,
    [sortedAppts],
  );
  const todayEarn = useMemo(
    () => doneAppts.reduce((s, a) => s + Number(a.price ?? 0) * meProfile.commissionRate, 0),
    [doneAppts, meProfile.commissionRate],
  );
  const pendingEarn = useMemo(
    () =>
      sortedAppts
        .filter((a) => a.status !== 'completed' && a.status !== 'no-show')
        .reduce((s, a) => s + Number(a.price ?? 0) * meProfile.commissionRate, 0),
    [sortedAppts, meProfile.commissionRate],
  );

  const visibleTabs = useMemo(() => {
    const list: { key: TabKey; label: string; icon: typeof Home }[] = [
      { key: 'home', label: 'Today', icon: Home },
    ];
    if (canCalendar) list.push({ key: 'sch', label: 'Schedule', icon: CalendarClock });
    if (canCustomers) list.push({ key: 'customers', label: 'Clients', icon: UsersRound });
    if (canInventory) list.push({ key: 'inventory', label: 'Stock', icon: Package });
    if (canStaff) list.push({ key: 'earn', label: 'Earn', icon: Wallet });
    list.push({ key: 'me', label: 'Me', icon: User });
    return list;
  }, [canCalendar, canCustomers, canInventory, canStaff]);

  useEffect(() => {
    if (!visibleTabs.some((t) => t.key === tab)) {
      setTab('home');
    }
  }, [visibleTabs, tab]);

  async function handleSignIn(e: FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setLoginError('Authentication is not configured.');
      return;
    }
    setLoginBusy(true);
    setLoginError(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoginBusy(false);
    if (error) {
      setLoginError(error.message || 'Invalid email or password.');
      return;
    }
    invalidateApiCache();
    pushToast(`Welcome back to ${salonTitle}`);
  }

  async function updateApptStatus(
    appt: CalAppt,
    status: 'in-progress' | 'completed' | 'confirmed' | 'no-show',
  ) {
    setApptBusy(true);
    try {
      const res = await apiFetch(`/calendar/appointments/${appt.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        pushToast(j?.error?.message ?? 'Could not update status', 'pk');
        return;
      }
      invalidateApiCache();
      await loadLiveData();
      setActiveAppt(null);
      pushToast(
        status === 'completed'
          ? `Done! Earned ${inr(appt.price * meProfile.commissionRate)}`
          : status === 'in-progress'
            ? 'Service started'
            : status === 'no-show'
              ? `Declined ${appt.customer}`
              : `Accepted ${appt.customer} at ${fmtTime(appt.start)}`,
        status === 'completed' || status === 'no-show' ? 'pk' : undefined,
      );
    } finally {
      setApptBusy(false);
    }
  }

  const filteredCustomers = useMemo(() => {
    const q = custQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      `${c.name} ${c.phone} ${c.email ?? ''} ${c.favourite ?? ''}`.toLowerCase().includes(q),
    );
  }, [customers, custQuery]);

  const filteredProducts = useMemo(() => {
    const q = invQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (invFilter === 'low' && p.stock >= p.min) return false;
      if (!q) return true;
      return `${p.name} ${p.sku ?? ''} ${p.cat ?? ''}`.toLowerCase().includes(q);
    });
  }, [products, invQuery, invFilter]);

  const showSplash =
    !splashTimedOut &&
    (!splashDone || authLoading || (isAuthenticated && !tenantReady && !tenantError));
  const crestSrc = `/api/v1/public/guest/icon.svg?org=${encodeURIComponent(orgSlug)}`;
  const isManagerOrOwner =
    isAuthenticated && tenantReady && (effectiveRole === 'owner' || effectiveRole === 'manager');

  useEffect(() => {
    if (showSplash || isStandalone) return;
    const isMobile =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(max-width: 900px)').matches);
    if (!isMobile) return;
    const seenKey = `lonsa_staff_install_seen_${orgSlug}`;
    try {
      if (localStorage.getItem(seenKey)) return;
      localStorage.setItem(seenKey, '1');
    } catch {
      /* ignore */
    }
    const timer = window.setTimeout(() => setInstallSheet(true), 450);
    return () => window.clearTimeout(timer);
  }, [showSplash, isStandalone, orgSlug]);

  async function triggerInstall() {
    if (canInstall) {
      const ok = await installApp();
      if (ok) {
        pushToast('LonSa Staff app installed!');
        return;
      }
    }
    setInstallSheet(true);
  }

  return (
    <div className="zuro-shell">
      <div className="zuro-app">
        {showSplash ? (
          <div className="zuro-splash" role="status" aria-label="Loading team app">
            <div className="zuro-splash-core">
              <div className="zuro-splash-crest">
                <img src={publicBrand.logoUrl || crestSrc} alt={salonTitle} />
              </div>
              <div>
                <div className="zuro-splash-brand">{salonTitle}</div>
                <div className="zuro-splash-sub">Staff Portal</div>
              </div>
              <div className="zuro-splash-bar">
                <i />
              </div>
            </div>
          </div>
        ) : null}

        <div className="zuro-toast-wrap">
          {toasts.map((t) => (
            <div key={t.id} className={`zuro-t ${t.kind ?? ''}`}>
              {t.text}
            </div>
          ))}
        </div>

        <div className="zuro-hd">
          <div className="zuro-row" style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 18 }}>
              Lon<span style={{ color: '#ff5fb8', textShadow: '0 0 12px rgba(209,48,149,.8)' }}>Sa</span>{' '}
              <span style={{ opacity: 0.65, fontWeight: 500, fontSize: 12 }}>· {salonTitle}</span>
            </div>
            {!isStandalone ? (
              <button
                type="button"
                className="zuro-sp"
                onClick={() => void triggerInstall()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  borderRadius: 99,
                  background: 'rgba(255,255,255,0.14)',
                  color: '#fff',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                <Download size={13} />
                Install
              </button>
            ) : null}
          </div>
          {isAuthenticated ? (
            <div className="zuro-row">
              <div className="zuro-av">{meProfile.initial}</div>
              <div style={{ minWidth: 0 }}>
                <h1>
                  {greetingForHour()}, {meProfile.firstName}
                </h1>
                <small>
                  <span className="zuro-dot" />
                  {meProfile.branchName} · {meProfile.roleLabel}
                </small>
              </div>
              <button
                type="button"
                className="zuro-ib zuro-sp"
                aria-label="Notifications"
                onClick={() => setNotifSheet(true)}
              >
                <Bell size={19} />
                {notifications.length > 0 ? <span className="zuro-ib-badge" /> : null}
              </button>
            </div>
          ) : (
            <div className="zuro-row">
              <div className="zuro-av">{salonTitle.charAt(0).toUpperCase()}</div>
              <div>
                <h1>Team sign in</h1>
                <small>
                  <span className="zuro-dot" />
                  Staff mobile workspace
                </small>
              </div>
            </div>
          )}
        </div>

        {!online ? (
          <div className="zuro-off">
            <WifiOff size={13} />
            You’re offline. Your shift changes are saved on this phone.
          </div>
        ) : null}

        {!isAuthenticated ? (
          <div className="zuro-body">
            <form className="zuro-card" onSubmit={(e) => void handleSignIn(e)}>
              <h3>Sign in with your LonSa account</h3>
              <p className="zuro-mute" style={{ fontSize: 12.5, marginBottom: 14 }}>
                Use your Staff or Manager email and password. Enabled pages match your salon Settings automatically.
              </p>
              <div style={{ display: 'grid', gap: 10 }}>
                <div>
                  <label className="zuro-mute" style={{ fontSize: 11.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Email address
                  </label>
                  <input
                    className="zuro-input"
                    type="email"
                    required
                    placeholder="stylist@salon.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="zuro-mute" style={{ fontSize: 11.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                    Password
                  </label>
                  <input
                    className="zuro-input"
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                {loginError ? (
                  <p style={{ color: '#e11d48', fontSize: 12, fontWeight: 600 }}>{loginError}</p>
                ) : null}
                <button type="submit" className="zuro-btn" disabled={loginBusy} style={{ marginTop: 4 }}>
                  <LogIn size={17} />
                  {loginBusy ? 'Signing in…' : 'Open team app'}
                </button>
                <div style={{ textAlign: 'center', marginTop: 4 }}>
                  <Link
                    to="/forgot-password"
                    style={{ fontSize: 12, color: 'var(--blue)', fontWeight: 600, textDecoration: 'none' }}
                  >
                    Forgot password?
                  </Link>
                </div>
              </div>
            </form>
          </div>
        ) : isAuthenticated && tenantError && !tenantReady ? (
          <div className="zuro-body">
            <div className="zuro-card">
              <h3>Could not load workspace</h3>
              <p className="zuro-mute" style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 14 }}>
                {tenantError}
              </p>
              <div style={{ display: 'grid', gap: 10 }}>
                <button
                  type="button"
                  className="zuro-btn"
                  onClick={() => window.location.reload()}
                >
                  Retry
                </button>
                <button
                  type="button"
                  className="zuro-btn gh sm"
                  onClick={() => void signOut()}
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="zuro-body">
              {isManagerOrOwner ? (
                <div
                  className="zuro-card"
                  style={{
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    background: 'var(--soft)',
                    borderColor: 'rgba(53,152,203,0.35)',
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    Staff preview ({effectiveRole === 'owner' ? 'Owner' : 'Manager'})
                  </span>
                  <button
                    type="button"
                    className="zuro-btn sm"
                    style={{ width: 'auto', padding: '6px 10px', fontSize: 11.5 }}
                    onClick={() => navigate('/dashboard')}
                  >
                    <ExternalLink size={13} />
                    Manager CRM
                  </button>
                </div>
              ) : null}
              {tab === 'home' ? (
                <div className="zuro-tab-pane">
                  <div className="zuro-card">
                    {!shift.inAt ? (
                      <>
                        <div className="zuro-big" style={{ fontSize: 20 }}>
                          Ready to start?
                        </div>
                        <p className="zuro-mute" style={{ margin: '4px 0 14px' }}>
                          Check in so your shift and daily appointments stay synced.
                        </p>
                        <button
                          type="button"
                          className="zuro-btn"
                          onClick={() => {
                            const now = Date.now();
                            saveShift({ ...shift, inAt: now, outAt: null });
                            pushToast(`Checked in at ${formatClock(now)}`);
                          }}
                        >
                          <LogIn size={17} />
                          Check in
                        </button>
                      </>
                    ) : !shift.outAt ? (
                      <>
                        <span className="zuro-tag gr">On shift</span>
                        <div className="zuro-big" style={{ marginTop: 6 }}>
                          {formatElapsed(shift.inAt, null)}
                        </div>
                        <p className="zuro-mute" style={{ marginTop: 2 }}>
                          Checked in at {formatClock(shift.inAt)}
                        </p>
                        <button
                          type="button"
                          className="zuro-btn out"
                          style={{ marginTop: 14 }}
                          onClick={() => {
                            const now = Date.now();
                            saveShift({ ...shift, outAt: now });
                            pushToast('Checked out. See you tomorrow!');
                          }}
                        >
                          <LogOut size={17} />
                          Check out
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="zuro-tag gr">Shift complete</span>
                        <div className="zuro-big" style={{ marginTop: 6 }}>
                          {formatElapsed(shift.inAt, shift.outAt)}
                        </div>
                        <p className="zuro-mute" style={{ marginTop: 4 }}>
                          {formatClock(shift.inAt)} to {formatClock(shift.outAt)}. Good work today!
                        </p>
                        <button
                          type="button"
                          className="zuro-btn gh sm"
                          style={{ marginTop: 12 }}
                          onClick={() => saveShift({ ...shift, inAt: Date.now(), outAt: null })}
                        >
                          Start new shift
                        </button>
                      </>
                    )}
                  </div>

                  {pendingAppts.length > 0 ? (
                    <div className="zuro-card zuro-ai">
                      <h3>
                        <span className="zuro-row" style={{ gap: 10 }}>
                          <span className="zuro-orb" />
                          New booking requests
                        </span>
                        <span className="zuro-tag pk">{pendingAppts.length}</span>
                      </h3>
                      {pendingAppts.map((r) => (
                        <div key={r.id} className="zuro-li" style={{ alignItems: 'center', gap: 10 }}>
                          <span style={{ minWidth: 0, flex: 1 }}>
                            <b style={{ display: 'block' }}>{r.customer}</b>
                            <span className="zuro-mute" style={{ fontSize: 12 }}>
                              {r.service} · {fmtTime(r.start)} · {inr(r.price)}
                            </span>
                          </span>
                          {canCalendarWrite ? (
                            <span style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                              <button
                                type="button"
                                className="zuro-btn gh sm"
                                style={{ width: 'auto', padding: '9px 12px' }}
                                disabled={apptBusy}
                                onClick={() => void updateApptStatus(r, 'no-show')}
                              >
                                Decline
                              </button>
                              <button
                                type="button"
                                className="zuro-btn sm"
                                style={{ width: 'auto', padding: '9px 14px' }}
                                disabled={apptBusy}
                                onClick={() => void updateApptStatus(r, 'confirmed')}
                              >
                                Accept
                              </button>
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="zuro-grid3" style={{ marginBottom: 12 }}>
                    <div className="zuro-st zuro-card" style={{ margin: 0 }}>
                      <b>
                        {doneAppts.length}/{sortedAppts.length}
                      </b>
                      <span>Services done</span>
                    </div>
                    <div className="zuro-st zuro-card" style={{ margin: 0 }}>
                      <b>{inr(todayEarn)}</b>
                      <span>Earned today</span>
                    </div>
                    <div className="zuro-st zuro-card" style={{ margin: 0 }}>
                      <b>{inr(pendingEarn)}</b>
                      <span>Still to earn</span>
                    </div>
                  </div>

                  {nextAppt ? (
                    <div className="zuro-card">
                      <h3>
                        Next client <span className="zuro-tag">{fmtTime(nextAppt.start)}</span>
                      </h3>
                      <b style={{ fontSize: 17 }}>{nextAppt.customer}</b>
                      <p className="zuro-mute" style={{ margin: '2px 0 12px' }}>
                        {nextAppt.service} · {inr(nextAppt.price)}
                      </p>
                      <button
                        type="button"
                        className="zuro-btn sm"
                        onClick={() => setActiveAppt(nextAppt)}
                      >
                        Open appointment
                      </button>
                    </div>
                  ) : (
                    <div className="zuro-card">
                      <h3>All clear for today</h3>
                      <p className="zuro-mute">
                        {canCalendar
                          ? 'No pending appointments on today’s schedule.'
                          : 'Calendar access is disabled by your manager in Settings.'}
                      </p>
                    </div>
                  )}

                  {canAi ? (
                    <div className="zuro-card zuro-ai">
                      <h3>
                        <span className="zuro-row" style={{ gap: 10 }}>
                          <span className="zuro-orb" />
                          Smart suggestion
                        </span>
                      </h3>
                      <p style={{ lineHeight: 1.45 }}>
                        {nextAppt
                          ? `Offer ${nextAppt.customer.split(' ')[0]} a quick Hair Spa or gloss add-on during ${nextAppt.service} for extra service commission.`
                          : 'Check your upcoming gaps in Schedule and invite regulars to fill open afternoon slots.'}
                      </p>
                      <button
                        type="button"
                        className="zuro-btn pk sm"
                        style={{ marginTop: 12 }}
                        onClick={() =>
                          pushToast(
                            nextAppt ? `Noted add-on for ${nextAppt.customer}` : 'Suggestion saved',
                            'pk',
                          )
                        }
                      >
                        <Sparkles size={15} />
                        Apply suggestion
                      </button>
                    </div>
                  ) : null}

                  {!shift.hideInstallHint ? (
                    <div className="zuro-card" style={{ borderStyle: 'dashed' }}>
                      <h3>
                        <span>Put {salonTitle} on your home screen</span>
                        <button
                          type="button"
                          className="zuro-mute"
                          onClick={() => saveShift({ ...shift, hideInstallHint: true })}
                        >
                          ✕
                        </button>
                      </h3>
                      <p className="zuro-mute" style={{ fontSize: 12.5, lineHeight: 1.45 }}>
                        Open your team app in one tap, full screen, just like any installed app.
                      </p>
                      <button
                        type="button"
                        className="zuro-btn gh sm"
                        style={{ marginTop: 12 }}
                        onClick={() => void triggerInstall()}
                      >
                        {canInstall ? 'Install app' : 'Show me how'}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {tab === 'sch' && canCalendar ? (
                <div className="zuro-tab-pane">
                  <div className="zuro-card">
                    <h3>
                      Today’s schedule <span className="zuro-tag">{sortedAppts.length} clients</span>
                    </h3>
                    <p className="zuro-mute">Tap a client to start or finish a service.</p>
                  </div>
                  {sortedAppts.length === 0 ? (
                    <div className="zuro-card">
                      <p className="zuro-mute">No appointments scheduled for today.</p>
                    </div>
                  ) : (
                    sortedAppts.map((a) => {
                      const formatted = fmtTime(a.start);
                      const [clockPart, ampmPart] = formatted.split(' ');
                      return (
                        <button
                          key={a.id}
                          type="button"
                          className={`zuro-ap ${a.status === 'in-progress' ? 'live' : ''} ${a.status === 'completed' ? 'done' : ''}`}
                          onClick={() => setActiveAppt(a)}
                        >
                          <div className="zuro-tm">
                            {clockPart}
                            <small>{ampmPart ?? ''}</small>
                          </div>
                          <div className="i">
                            <b>{a.customer}</b>
                            <span className="zuro-mute" style={{ fontSize: 12.5 }}>
                              {a.service}
                            </span>
                          </div>
                          {statusTag(a.status)}
                        </button>
                      );
                    })
                  )}
                </div>
              ) : null}

              {tab === 'customers' && canCustomers ? (
                <div className="zuro-tab-pane">
                  <div className="zuro-card">
                    <h3>
                      Clients <span className="zuro-tag">{filteredCustomers.length}</span>
                    </h3>
                    <div style={{ position: 'relative' }}>
                      <Search
                        size={15}
                        style={{
                          position: 'absolute',
                          left: 12,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: 'var(--mute)',
                        }}
                      />
                      <input
                        className="zuro-input"
                        style={{ paddingLeft: 36 }}
                        placeholder="Search name, phone, service…"
                        value={custQuery}
                        onChange={(e) => setCustQuery(e.target.value)}
                      />
                    </div>
                  </div>

                  {filteredCustomers.length === 0 ? (
                    <div className="zuro-card">
                      <p className="zuro-mute">No clients match your search.</p>
                    </div>
                  ) : (
                    filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className="zuro-ap"
                        onClick={() => setActiveCust(c)}
                      >
                        <div className="zuro-av" style={{ width: 38, height: 38, fontSize: 14 }}>
                          {c.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="i">
                          <b>{c.name}</b>
                          <span className="zuro-mute" style={{ fontSize: 12 }}>
                            {c.phone} · {c.visits} visit{c.visits === 1 ? '' : 's'}
                          </span>
                        </div>
                        <span className="zuro-tag">{c.tier || 'Regular'}</span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}

              {tab === 'inventory' && canInventory ? (
                <div className="zuro-tab-pane">
                  <div className="zuro-card">
                    <h3>
                      Stock <span className="zuro-tag">{filteredProducts.length} SKUs</span>
                    </h3>
                    <div style={{ position: 'relative', marginBottom: 10 }}>
                      <Search
                        size={15}
                        style={{
                          position: 'absolute',
                          left: 12,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: 'var(--mute)',
                        }}
                      />
                      <input
                        className="zuro-input"
                        style={{ paddingLeft: 36 }}
                        placeholder="Search product or SKU…"
                        value={invQuery}
                        onChange={(e) => setInvQuery(e.target.value)}
                      />
                    </div>
                    <div className="zuro-pills">
                      <button
                        type="button"
                        className={`zuro-pill ${invFilter === 'all' ? 'on' : ''}`}
                        onClick={() => setInvFilter('all')}
                      >
                        All items
                      </button>
                      <button
                        type="button"
                        className={`zuro-pill ${invFilter === 'low' ? 'on' : ''}`}
                        onClick={() => setInvFilter('low')}
                      >
                        Low stock
                      </button>
                    </div>
                  </div>

                  <div className="zuro-card">
                    {filteredProducts.length === 0 ? (
                      <p className="zuro-mute">No inventory items match.</p>
                    ) : (
                      filteredProducts.map((p) => {
                        const isOut = p.stock <= 0;
                        const isLow = p.stock < p.min;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className="zuro-li"
                            style={{ width: '100%', textAlign: 'left' }}
                            onClick={() => setActiveProduct(p)}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <b style={{ display: 'block' }}>{p.name}</b>
                              <span className="zuro-mute" style={{ fontSize: 12 }}>
                                {[p.cat, p.sku].filter(Boolean).join(' · ') || 'Product'} · Min {p.min}
                              </span>
                            </div>
                            <span className={`zuro-tag ${isOut || isLow ? 'pk' : 'gr'}`}>
                              {isOut ? 'Out' : `${p.stock} left`}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : null}

              {tab === 'earn' && canStaff ? (
                <div className="zuro-tab-pane">
                  <div className="zuro-card">
                    <p className="zuro-mute">This month’s commission</p>
                    <div className="zuro-big" style={{ color: 'var(--blue)' }}>
                      {inr(meProfile.monthlyEarned + todayEarn)}
                    </div>
                    <div className="zuro-prog">
                      <i
                        style={{
                          width: `${Math.min(100, ((meProfile.monthlyEarned + todayEarn) / 50000) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="zuro-mute" style={{ fontSize: 12 }}>
                      {inr(Math.max(0, 50000 - (meProfile.monthlyEarned + todayEarn)))} to reach ₹50,000 goal
                    </p>
                  </div>

                  <div className="zuro-card">
                    <h3>This week</h3>
                    <div className="zuro-bars">
                      {[
                        ['M', 58],
                        ['T', 44],
                        ['W', 76],
                        ['T', 52],
                        ['F', 86],
                        ['S', 96],
                        ['S', Math.min(100, Math.max(20, Math.round(todayEarn / 15)))],
                      ].map(([d, h], i) => (
                        <div key={`${d}-${i}`} className={i === 6 ? 't' : ''}>
                          <i style={{ height: `${h}px` }} />
                          {d}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="zuro-card">
                    <h3>
                      Today’s services <span className="zuro-tag gr">{inr(todayEarn)}</span>
                    </h3>
                    {doneAppts.length > 0 ? (
                      doneAppts.map((a) => (
                        <div key={a.id} className="zuro-li">
                          <span>
                            <b>{a.customer}</b>
                            <br />
                            <span className="zuro-mute" style={{ fontSize: 12 }}>
                              {a.service}
                            </span>
                          </span>
                          <b style={{ color: '#1c9b63' }}>+{inr(a.price * meProfile.commissionRate)}</b>
                        </div>
                      ))
                    ) : (
                      <p className="zuro-mute">Finish a service and your commission shows here.</p>
                    )}
                  </div>
                </div>
              ) : null}

              {tab === 'me' ? (
                <div className="zuro-tab-pane">
                  <div className="zuro-card">
                    <h3>{meProfile.fullName}</h3>
                    <div className="zuro-li">
                      <span className="zuro-mute">Role</span>
                      <b>{meProfile.roleLabel}</b>
                    </div>
                    <div className="zuro-li">
                      <span className="zuro-mute">Branch</span>
                      <b>{meProfile.branchName}</b>
                    </div>
                    <div className="zuro-li">
                      <span className="zuro-mute">Shift</span>
                      <b>{meProfile.shiftText}</b>
                    </div>
                    <div className="zuro-li">
                      <span className="zuro-mute">Status</span>
                      <b>{meProfile.attendance}</b>
                    </div>
                  </div>

                  <div className="zuro-card">
                    <h3>Attendance</h3>
                    <div className="zuro-cal">
                      {Array.from({ length: 24 }, (_, i) => (
                        <i key={i} className={i === 9 || i === 16 ? 'l' : i > 21 ? 'f' : 'p'}>
                          {i === 9 || i === 16 ? 'L' : i > 21 ? '·' : '✓'}
                        </i>
                      ))}
                    </div>
                    <p className="zuro-mute" style={{ marginTop: 10, fontSize: 12 }}>
                      ✓ present · L leave
                    </p>
                  </div>

                  <div className="zuro-card">
                    <h3>Install &amp; account</h3>
                    <div style={{ display: 'grid', gap: 10 }}>
                      <button
                        type="button"
                        className="zuro-btn gh sm"
                        onClick={() => void triggerInstall()}
                      >
                        {canInstall ? 'Install app' : 'Add to home screen'}
                      </button>
                      <button
                        type="button"
                        className="zuro-btn out sm"
                        onClick={() => void signOut()}
                      >
                        <LogOut size={15} />
                        Sign out
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <nav className="zuro-nav" aria-label="Team navigation">
              {visibleTabs.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    className={tab === t.key ? 'on' : ''}
                    onClick={() => setTab(t.key)}
                  >
                    <Icon size={20} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </nav>
          </>
        )}

        {/* Appointment Bottom Sheet */}
        {activeAppt ? (
          <div className="zuro-sheet" onClick={(e) => e.target === e.currentTarget && setActiveAppt(null)}>
            <div className="zuro-sc">
              <div className="zuro-grab" />
              <div className="zuro-row">
                <div>
                  <h2 style={{ fontSize: 19, fontWeight: 800 }}>{activeAppt.customer}</h2>
                  <p className="zuro-mute" style={{ fontSize: 12.5 }}>
                    {activeAppt.service} · {fmtTime(activeAppt.start)}
                  </p>
                </div>
                <span className="zuro-sp">{statusTag(activeAppt.status)}</span>
              </div>

              <div className="zuro-grid3" style={{ margin: '16px 0' }}>
                <div className="zuro-st">
                  <b>{inr(activeAppt.price)}</b>
                  <span>Price</span>
                </div>
                <div className="zuro-st">
                  <b>{inr(activeAppt.price * meProfile.commissionRate)}</b>
                  <span>Your share</span>
                </div>
                <div className="zuro-st">
                  <b>{Math.round(activeAppt.duration * 60)}m</b>
                  <span>Duration</span>
                </div>
              </div>

              {canCalendarWrite ? (
                activeAppt.status === 'pending' || activeAppt.status === 'confirmed' ? (
                  <button
                    type="button"
                    className="zuro-btn"
                    disabled={apptBusy}
                    onClick={() => void updateApptStatus(activeAppt, 'in-progress')}
                  >
                    <Play size={17} />
                    {apptBusy ? 'Updating…' : 'Start service (In chair)'}
                  </button>
                ) : activeAppt.status === 'in-progress' ? (
                  <button
                    type="button"
                    className="zuro-btn pk"
                    disabled={apptBusy}
                    onClick={() => void updateApptStatus(activeAppt, 'completed')}
                  >
                    <Check size={17} />
                    {apptBusy
                      ? 'Updating…'
                      : `Finish and earn ${inr(activeAppt.price * meProfile.commissionRate)}`}
                  </button>
                ) : (
                  <p className="zuro-mute" style={{ textAlign: 'center', marginBottom: 8 }}>
                    Completed. Share: {inr(activeAppt.price * meProfile.commissionRate)}.
                  </p>
                )
              ) : null}

              <button
                type="button"
                className="zuro-btn gh sm"
                style={{ marginTop: 10 }}
                onClick={() => setActiveAppt(null)}
              >
                Close
              </button>
            </div>
          </div>
        ) : null}

        {/* Customer Detail Sheet */}
        {activeCust ? (
          <div className="zuro-sheet" onClick={(e) => e.target === e.currentTarget && setActiveCust(null)}>
            <div className="zuro-sc">
              <div className="zuro-grab" />
              <div className="zuro-row">
                <div className="zuro-av">{activeCust.name.charAt(0).toUpperCase()}</div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h2 style={{ fontSize: 19, fontWeight: 800 }}>{activeCust.name}</h2>
                  <p className="zuro-mute" style={{ fontSize: 12.5 }}>
                    {activeCust.phone}
                    {activeCust.email ? ` · ${activeCust.email}` : ''}
                  </p>
                </div>
                <span className="zuro-tag">{activeCust.tier || 'Regular'}</span>
              </div>

              <div className="zuro-card" style={{ marginTop: 14, marginBottom: 12 }}>
                <div className="zuro-li">
                  <span className="zuro-mute">Visits</span>
                  <b>{activeCust.visits}</b>
                </div>
                <div className="zuro-li">
                  <span className="zuro-mute">Favourite</span>
                  <b>{activeCust.favourite || '—'}</b>
                </div>
                {activeCust.notes ? (
                  <div className="zuro-li">
                    <span className="zuro-mute">Notes</span>
                    <b>{activeCust.notes}</b>
                  </div>
                ) : null}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <a
                  href={`tel:${activeCust.phone.replace(/\s+/g, '')}`}
                  className="zuro-btn gh sm"
                  style={{ textDecoration: 'none' }}
                >
                  <Phone size={15} />
                  Call
                </a>
                <a
                  href={`https://wa.me/${activeCust.phone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="zuro-btn sm"
                  style={{ textDecoration: 'none' }}
                >
                  <MessageCircle size={15} />
                  WhatsApp
                </a>
              </div>
              <button
                type="button"
                className="zuro-btn gh sm"
                style={{ marginTop: 10 }}
                onClick={() => setActiveCust(null)}
              >
                Close
              </button>
            </div>
          </div>
        ) : null}

        {/* Inventory Detail Sheet */}
        {activeProduct ? (
          <div className="zuro-sheet" onClick={(e) => e.target === e.currentTarget && setActiveProduct(null)}>
            <div className="zuro-sc">
              <div className="zuro-grab" />
              <div className="zuro-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h2 style={{ fontSize: 19, fontWeight: 800 }}>{activeProduct.name}</h2>
                  <p className="zuro-mute" style={{ fontSize: 12.5 }}>
                    {[activeProduct.cat, activeProduct.sku].filter(Boolean).join(' · ') || 'Inventory item'}
                  </p>
                </div>
                <span className={`zuro-tag ${activeProduct.stock < activeProduct.min ? 'pk' : 'gr'}`}>
                  {activeProduct.stock <= 0 ? 'Out of stock' : activeProduct.stock < activeProduct.min ? 'Low stock' : 'In stock'}
                </span>
              </div>
              <div className="zuro-card" style={{ marginTop: 14 }}>
                <div className="zuro-li">
                  <span className="zuro-mute">Current stock</span>
                  <b>
                    {activeProduct.stock} {activeProduct.unit || 'units'}
                  </b>
                </div>
                <div className="zuro-li">
                  <span className="zuro-mute">Reorder level</span>
                  <b>{activeProduct.min}</b>
                </div>
                {activeProduct.price ? (
                  <div className="zuro-li">
                    <span className="zuro-mute">Retail price</span>
                    <b>{inr(activeProduct.price)}</b>
                  </div>
                ) : null}
              </div>
              <button type="button" className="zuro-btn gh sm" onClick={() => setActiveProduct(null)}>
                Close
              </button>
            </div>
          </div>
        ) : null}

        {/* Notifications Sheet */}
        {notifSheet ? (
          <div className="zuro-sheet" onClick={(e) => e.target === e.currentTarget && setNotifSheet(false)}>
            <div className="zuro-sc">
              <div className="zuro-grab" />
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 12 }}>Notifications</h2>
              {notifications.length === 0 ? (
                <p className="zuro-mute" style={{ marginBottom: 12 }}>
                  You’re all caught up.
                </p>
              ) : (
                <div className="zuro-card">
                  {notifications.map((n) => (
                    <div key={n.id} className="zuro-li">
                      <div>
                        <b style={{ display: 'block' }}>{n.title}</b>
                        {n.body ? (
                          <span className="zuro-mute" style={{ fontSize: 12 }}>
                            {n.body}
                          </span>
                        ) : null}
                      </div>
                      {n.time ? <span className="zuro-tag">{n.time}</span> : null}
                    </div>
                  ))}
                </div>
              )}
              <button type="button" className="zuro-btn sm" onClick={() => setNotifSheet(false)}>
                Close
              </button>
            </div>
          </div>
        ) : null}

        {/* Install Guide Sheet */}
        {installSheet ? (
          <div className="zuro-sheet" onClick={(e) => e.target === e.currentTarget && setInstallSheet(false)}>
            <div className="zuro-sc">
              <div className="zuro-grab" />
              <h2 style={{ fontSize: 19, fontWeight: 800 }}>Install {salonTitle} Staff app</h2>
              <p className="zuro-mute" style={{ marginTop: 4 }}>
                Opens in one tap on Android &amp; iPhone, full screen, like a native app.
              </p>
              {canInstall ? (
                <button
                  type="button"
                  className="zuro-btn"
                  style={{ marginTop: 14 }}
                  onClick={() => {
                    setInstallSheet(false);
                    void installApp();
                  }}
                >
                  <Download size={17} />
                  Install app now
                </button>
              ) : null}
              <div className="zuro-step">
                <b>1</b>
                <span>
                  <strong>Android (Chrome):</strong> tap the ⋮ menu at the top-right, then tap{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </span>
              </div>
              <div className="zuro-step">
                <b>2</b>
                <span>
                  <strong>iPhone (Safari):</strong> tap the Share icon, then <strong>Add to Home Screen</strong>.
                </span>
              </div>
              <div className="zuro-step">
                <b>3</b>
                <span>
                  Tap <strong>Install / Add</strong>. The {salonTitle} icon appears on your home screen.
                </span>
              </div>
              <button
                type="button"
                className={`zuro-btn ${canInstall ? 'gh sm' : ''}`}
                style={{ marginTop: 10 }}
                onClick={() => setInstallSheet(false)}
              >
                <UserCheck size={17} />
                Got it
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
