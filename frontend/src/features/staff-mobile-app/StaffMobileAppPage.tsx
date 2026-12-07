import { useTenant } from '@/context/TenantContext';
import { useAuth } from '@/features/auth/AuthProvider';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { apiFetch, getApiBaseUrl, invalidateApiCache, resolveAccessToken } from '@/lib/api';
import { playBookingChime, registerNotificationAudioUnlock } from '@/lib/notificationSound';
import { setStaffSession, type StaffPinSession } from '@/lib/staffSessionStorage';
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
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

type StaffSelfDashboard = {
  profile: {
    id: string;
    name: string;
    email: string;
    role: string;
    branchName: string;
    shift: string;
    commissionRate: number;
    monthlyGoal: number;
  };
  todayAttendance: {
    workDate: string;
    status: string | null;
    checkedInAt: string | null;
    checkedOutAt: string | null;
    note: string | null;
  };
  appointments: CalAppt[];
  upcomingAppointments?: (CalAppt & { dateLabel?: string })[];
  stats: {
    servicesDone: number;
    servicesTotal: number;
    earnedToday: number;
    stillToEarn: number;
    monthlyCommission: number;
    monthlyGoal: number;
    presentDays: number;
    elapsedDays: number;
  };
  weeklyBars: { label: string; amount: number; isToday: boolean }[];
  monthCalendar: {
    day: number;
    date: string;
    status: 'present' | 'late' | 'leave' | 'future' | 'unmarked';
  }[];
  aiSuggestion: string;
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
  const { session, staffSession, loading: authLoading, isAuthenticated, signOut } = useAuth();
  const { ready: tenantReady, error: tenantError, orgName, role, staffAccess, branchId, branches } = useTenant();
  const { canInstall, installApp, isStandalone } = usePwaInstall();

  const [splashDone, setSplashDone] = useState(false);
  const [splashTimedOut, setSplashTimedOut] = useState(false);
  const [publicBrand, setPublicBrand] = useState<{ orgName?: string; logoUrl?: string | null }>({});
  const [tab, setTab] = useState<TabKey>('home');
  const [staffTheme, setStaffTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('lonsa_staff_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const toggleStaffTheme = useCallback(() => {
    setStaffTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('lonsa_staff_theme', next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Login gate state (Staff ID + PIN by default; optional Email + Password for Owner/Manager)
  const [loginMode, setLoginMode] = useState<'pin' | 'email'>('pin');
  const [staffCode, setStaffCode] = useState('');
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Live database-backed self dashboard & attendance state
  const hideInstallKey = `lonsa_staff_hide_install_${orgSlug}`;
  const [hideInstallHint, setHideInstallHint] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`lonsa_staff_hide_install_${orgSlug}`) === '1';
    } catch {
      return false;
    }
  });
  const [selfDash, setSelfDash] = useState<StaffSelfDashboard | null>(null);
  const [dashError, setDashError] = useState<string | null>(null);
  const [shiftBusy, setShiftBusy] = useState(false);
  const seenApptIdsRef = useRef<Set<string> | null>(null);
  const [liveAlertAppt, setLiveAlertAppt] = useState<(CalAppt & { dateLabel?: string }) | null>(null);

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
  const [leaveSheet, setLeaveSheet] = useState(false);
  const [leaveDate, setLeaveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveNote, setLeaveNote] = useState('');
  const [leaveBusy, setLeaveBusy] = useState(false);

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

  const dismissInstallHint = useCallback(() => {
    setHideInstallHint(true);
    try {
      localStorage.setItem(hideInstallKey, '1');
    } catch {
      /* ignore */
    }
  }, [hideInstallKey]);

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
  const canPos = hasPermission(effectiveRole, 'pos:read', staffAccess);
  const canWhatsapp = hasPermission(effectiveRole, 'whatsapp:read', staffAccess);
  const canMarketing = hasPermission(effectiveRole, 'marketing:read', staffAccess);
  const canStaffPage = hasPermission(effectiveRole, 'staff:read', staffAccess);
  const canStaff = canStaffPage || effectiveRole === 'staff';
  const canAi = hasPermission(effectiveRole, 'ai:read', staffAccess);

  const loadLiveData = useCallback(async () => {
    if (!isAuthenticated) return;
    const bParam = branchId ? `branchId=${encodeURIComponent(branchId)}&` : '';

    const tasks: Promise<void>[] = [];

    tasks.push(
      apiFetch(`/staff/me/dashboard${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ''}`)
        .then(async (r) => {
          if (!r.ok) {
            const errJson = (await r.json().catch(() => ({}))) as {
              error?: { message?: string };
              message?: string;
            };
            setDashError(
              errJson?.error?.message ||
                errJson?.message ||
                `Backend /staff/me/dashboard returned HTTP ${r.status}`,
            );
            return;
          }
          setDashError(null);
          const j = (await r.json()) as StaffSelfDashboard;
          setSelfDash(j);
          if (effectiveRole === 'staff' && Array.isArray(j.appointments)) {
            setAppts(j.appointments);
          }

          const combined = [...(j.appointments ?? []), ...(j.upcomingAppointments ?? [])];
          if (seenApptIdsRef.current === null) {
            seenApptIdsRef.current = new Set(combined.map((a) => a.id));
          } else {
            const fresh = combined.filter(
              (a) =>
                !seenApptIdsRef.current!.has(a.id) &&
                a.status !== 'completed' &&
                a.status !== 'no-show',
            );
            for (const a of combined) seenApptIdsRef.current.add(a.id);
            if (fresh.length > 0) {
              playBookingChime();
              setLiveAlertAppt(fresh[0]);
            }
          }
        })
        .catch((err) => {
          setDashError(err instanceof Error ? err.message : 'Could not reach backend server');
        }),
    );

    if (canCalendar && effectiveRole !== 'staff') {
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
  }, [isAuthenticated, tenantReady, branchId, effectiveRole, canCalendar, canCustomers, canInventory, canStaff]);

  useEffect(() => {
    void loadLiveData();
  }, [loadLiveData]);

  useEffect(() => {
    return registerNotificationAudioUnlock();
  }, []);

  // Real-time SSE + focus/interval sync so newly assigned/booked appointments appear immediately
  useEffect(() => {
    if (!isAuthenticated) return;
    let es: EventSource | null = null;
    let cancelled = false;

    const refreshNow = () => {
      invalidateApiCache();
      void loadLiveData();
    };

    void resolveAccessToken().then((token) => {
      if (cancelled || !token) return;
      const base = getApiBaseUrl();
      const url = `${base}/api/v1/events/stream?token=${encodeURIComponent(token)}`;
      es = new EventSource(url);
      es.addEventListener('appointment', (msg) => {
        try {
          const ev = JSON.parse((msg as MessageEvent).data) as {
            action?: string;
            appointment?: CalAppt & { dateLabel?: string };
          };
          if (ev.action === 'created' && ev.appointment?.customer) {
            const appt = ev.appointment;
            if (appt.id && !seenApptIdsRef.current?.has(appt.id)) {
              seenApptIdsRef.current?.add(appt.id);
              playBookingChime();
              setLiveAlertAppt(appt);
            }
            pushToast(
              `New booking: ${appt.customer}${appt.service ? ` · ${appt.service}` : ''}`,
              'pk',
            );
          }
        } catch {
          /* ignore */
        }
        refreshNow();
      });
    });

    const poll = window.setInterval(refreshNow, 15_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    window.addEventListener('focus', refreshNow);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      es?.close();
      window.clearInterval(poll);
      window.removeEventListener('focus', refreshNow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, tenantReady, loadLiveData, pushToast]);

  const shiftInAt = useMemo(
    () => (selfDash?.todayAttendance?.checkedInAt ? Date.parse(selfDash.todayAttendance.checkedInAt) : null),
    [selfDash],
  );
  const shiftOutAt = useMemo(
    () => (selfDash?.todayAttendance?.checkedOutAt ? Date.parse(selfDash.todayAttendance.checkedOutAt) : null),
    [selfDash],
  );
  const todayStatus = selfDash?.todayAttendance?.status ?? null;

  const meProfile = useMemo(() => {
    const emailMatch = session?.user?.email?.toLowerCase();
    const matched = staffRows.find((s) => emailMatch && s.email?.toLowerCase() === emailMatch);
    const metaName =
      (session?.user?.user_metadata?.full_name as string | undefined) ||
      (session?.user?.user_metadata?.name as string | undefined);
    const fullName =
      selfDash?.profile?.name ||
      staffSession?.staff?.name ||
      matched?.name ||
      metaName ||
      session?.user?.email?.split('@')[0] ||
      'Team member';
    const firstName = fullName.split(/\s+/)[0] || 'Team';
    const roleLabel =
      selfDash?.profile?.role ||
      matched?.role ||
      (effectiveRole === 'owner' ? 'Owner' : effectiveRole === 'manager' ? 'Manager' : 'Stylist');
    const attendanceLabel =
      todayStatus === 'PRESENT'
        ? 'Present'
        : todayStatus === 'LATE'
          ? 'Late'
          : todayStatus === 'CHECKED_OUT'
            ? 'Checked out'
            : todayStatus === 'LEAVE_REQUESTED'
              ? 'Leave requested'
              : todayStatus === 'LEAVE_APPROVED'
                ? 'On leave'
                : matched?.attendance ?? 'Not checked in';
    return {
      fullName,
      firstName,
      initial: firstName.charAt(0).toUpperCase() || 'L',
      roleLabel,
      branchName: selfDash?.profile?.branchName || branches[0]?.name || salonTitle,
      commissionRate: selfDash?.profile?.commissionRate ?? 0.3,
      monthlyGoal: selfDash?.profile?.monthlyGoal ?? 50000,
      monthlyEarned: selfDash?.stats?.monthlyCommission ?? matched?.commission ?? 0,
      netPay: matched?.netPay ?? 0,
      shiftText: selfDash?.profile?.shift || matched?.shift || '10:00 AM – 8:00 PM',
      attendance: attendanceLabel,
    };
  }, [session, staffRows, selfDash, todayStatus, effectiveRole, branches, salonTitle]);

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
    if (canStaff) list.push({ key: 'earn', label: 'Earnings', icon: Wallet });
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
    setLoginBusy(true);
    setLoginError(null);
    try {
      if (loginMode === 'pin') {
        const res = await apiFetch('/public/staff/pin-login', {
          method: 'POST',
          body: JSON.stringify({
            orgSlug,
            staffCode: staffCode.trim().toUpperCase(),
            pin: pin.trim(),
          }),
        });
        const body = (await res.json().catch(() => ({}))) as StaffPinSession & {
          error?: { message?: string };
        };
        if (!res.ok || !body?.token) {
          setLoginError(body?.error?.message || 'Invalid Staff ID or PIN.');
          return;
        }
        if (supabase) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        }
        setStaffSession(body);
        invalidateApiCache();
        setPin('');
        pushToast(`Welcome back, ${body.staff.name}`);
        return;
      }

      if (!supabase) {
        setLoginError('Authentication is not configured.');
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setLoginError(error.message || 'Invalid email or password.');
        return;
      }
      invalidateApiCache();
      pushToast(`Welcome back to ${salonTitle}`);
    } finally {
      setLoginBusy(false);
    }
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

  async function handleCheckIn() {
    setShiftBusy(true);
    try {
      const res = await apiFetch('/staff/me/check-in', {
        method: 'POST',
        body: JSON.stringify({ branchId }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        pushToast(j?.error?.message ?? 'Could not check in', 'pk');
        return;
      }
      const resJson = (await res.json().catch(() => ({}))) as {
        attendance?: {
          work_date?: string;
          status?: string | null;
          checked_in_at?: string | null;
          checked_out_at?: string | null;
          note?: string | null;
        };
      };
      if (resJson.attendance) {
        const a = resJson.attendance;
        setSelfDash((prev) =>
          prev
            ? {
                ...prev,
                todayAttendance: {
                  workDate: a.work_date ?? prev.todayAttendance.workDate,
                  status: a.status ?? 'PRESENT',
                  checkedInAt: a.checked_in_at ?? new Date().toISOString(),
                  checkedOutAt: a.checked_out_at ?? null,
                  note: a.note ?? null,
                },
              }
            : prev,
        );
      }
      invalidateApiCache();
      await loadLiveData();
      pushToast(`Checked in at ${formatClock(Date.now())}`);
    } finally {
      setShiftBusy(false);
    }
  }

  async function handleCheckOut() {
    setShiftBusy(true);
    try {
      const res = await apiFetch('/staff/me/check-out', {
        method: 'POST',
        body: JSON.stringify({ branchId }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        pushToast(j?.error?.message ?? 'Could not check out', 'pk');
        return;
      }
      const resJson = (await res.json().catch(() => ({}))) as {
        attendance?: {
          work_date?: string;
          status?: string | null;
          checked_in_at?: string | null;
          checked_out_at?: string | null;
          note?: string | null;
        };
      };
      if (resJson.attendance) {
        const a = resJson.attendance;
        setSelfDash((prev) =>
          prev
            ? {
                ...prev,
                todayAttendance: {
                  workDate: a.work_date ?? prev.todayAttendance.workDate,
                  status: a.status ?? 'CHECKED_OUT',
                  checkedInAt: a.checked_in_at ?? prev.todayAttendance.checkedInAt,
                  checkedOutAt: a.checked_out_at ?? new Date().toISOString(),
                  note: a.note ?? null,
                },
              }
            : prev,
        );
      }
      invalidateApiCache();
      await loadLiveData();
      pushToast('Checked out. See you tomorrow!');
    } finally {
      setShiftBusy(false);
    }
  }

  async function handleRequestLeave(e: FormEvent) {
    e.preventDefault();
    setLeaveBusy(true);
    try {
      const res = await apiFetch('/staff/me/leave-request', {
        method: 'POST',
        body: JSON.stringify({ branchId, workDate: leaveDate, note: leaveNote }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        pushToast(j?.error?.message ?? 'Could not submit leave request', 'pk');
        return;
      }
      invalidateApiCache();
      await loadLiveData();
      setLeaveSheet(false);
      setLeaveNote('');
      pushToast(`Leave requested for ${leaveDate}`);
    } finally {
      setLeaveBusy(false);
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
    <div className="zuro-shell" data-theme={staffTheme}>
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
            <div className="zuro-sp" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={toggleStaffTheme}
                aria-label="Toggle light or dark mode"
                title={staffTheme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 99,
                  background: staffTheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(29,26,36,0.08)',
                  color: staffTheme === 'dark' ? '#fff' : '#1d1a24',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                {staffTheme === 'light' ? '☾' : '☀'}
              </button>
              {!isStandalone ? (
                <button
                  type="button"
                  onClick={() => void triggerInstall()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 10px',
                    borderRadius: 99,
                    background: staffTheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(29, 26, 36, 0.08)',
                    color: staffTheme === 'dark' ? '#fff' : '#1d1a24',
                    fontSize: 11.5,
                    fontWeight: 700,
                  }}
                >
                  <Download size={13} />
                  Install
                </button>
              ) : null}
            </div>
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
              <h3>{loginMode === 'pin' ? `Sign in to ${salonTitle}` : 'Owner / Manager sign in'}</h3>
              <p className="zuro-mute" style={{ fontSize: 12.5, marginBottom: 14 }}>
                {loginMode === 'pin'
                  ? 'Enter your Staff ID and 4–6 digit PIN from your salon manager.'
                  : 'Sign in with your Owner or Manager email and password.'}
              </p>
              <div style={{ display: 'grid', gap: 10 }}>
                {loginMode === 'pin' ? (
                  <>
                    <div>
                      <label className="zuro-mute" style={{ fontSize: 11.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                        Staff ID
                      </label>
                      <input
                        className="zuro-input"
                        type="text"
                        required
                        autoCapitalize="characters"
                        placeholder="e.g. PAVAN01"
                        value={staffCode}
                        onChange={(e) => setStaffCode(e.target.value.toUpperCase())}
                      />
                    </div>
                    <div>
                      <label className="zuro-mute" style={{ fontSize: 11.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                        PIN
                      </label>
                      <input
                        className="zuro-input"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        placeholder="••••"
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="zuro-mute" style={{ fontSize: 11.5, fontWeight: 600, display: 'block', marginBottom: 4 }}>
                        Email address
                      </label>
                      <input
                        className="zuro-input"
                        type="email"
                        required
                        placeholder="owner@salon.com"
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
                  </>
                )}
                {loginError ? (
                  <p style={{ color: '#e11d48', fontSize: 12, fontWeight: 600 }}>{loginError}</p>
                ) : null}
                <button type="submit" className="zuro-btn" disabled={loginBusy} style={{ marginTop: 4 }}>
                  <LogIn size={17} />
                  {loginBusy ? 'Signing in…' : 'Open team app'}
                </button>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <button
                    type="button"
                    style={{ fontSize: 12, color: 'var(--blue)', fontWeight: 600, background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
                    onClick={() => {
                      setLoginError(null);
                      setLoginMode((m) => (m === 'pin' ? 'email' : 'pin'));
                    }}
                  >
                    {loginMode === 'pin' ? 'Owner / Manager? Email sign in' : 'Staff? Sign in with Staff ID & PIN'}
                  </button>
                  {loginMode === 'email' ? (
                    <Link
                      to="/forgot-password"
                      style={{ fontSize: 12, color: 'var(--blue)', fontWeight: 600, textDecoration: 'none' }}
                    >
                      Forgot password?
                    </Link>
                  ) : null}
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
                  {dashError ? (
                    <div
                      className="zuro-card"
                      style={{
                        borderColor: '#e11d48',
                        background: 'rgba(225, 29, 72, 0.08)',
                        color: '#be123c',
                        fontSize: 12.5,
                      }}
                    >
                      <b>Live sync issue:</b> {dashError}
                    </div>
                  ) : null}
                  <div className="zuro-card">
                    {!shiftInAt ? (
                      <>
                        {todayStatus === 'LEAVE_APPROVED' || todayStatus === 'LEAVE_REQUESTED' ? (
                          <span className="zuro-tag pk" style={{ marginBottom: 8 }}>
                            {todayStatus === 'LEAVE_APPROVED' ? 'On leave today' : 'Leave requested'}
                          </span>
                        ) : null}
                        <div className="zuro-big" style={{ fontSize: 20 }}>
                          Ready to start?
                        </div>
                        <p className="zuro-mute" style={{ margin: '4px 0 14px' }}>
                          Check in to mark yourself available for today’s bookings and appointments.
                        </p>
                        <button
                          type="button"
                          className="zuro-btn"
                          disabled={shiftBusy}
                          onClick={() => void handleCheckIn()}
                        >
                          <LogIn size={17} />
                          {shiftBusy ? 'Checking in…' : 'Check in'}
                        </button>
                      </>
                    ) : !shiftOutAt ? (
                      <>
                        <span className="zuro-tag gr">
                          {todayStatus === 'LATE' ? 'On shift (Late)' : 'On shift · Available'}
                        </span>
                        <div className="zuro-big" style={{ marginTop: 6 }}>
                          {formatElapsed(shiftInAt, null)}
                        </div>
                        <p className="zuro-mute" style={{ marginTop: 2 }}>
                          Checked in at {formatClock(shiftInAt)}
                        </p>
                        <button
                          type="button"
                          className="zuro-btn out"
                          style={{ marginTop: 14 }}
                          disabled={shiftBusy}
                          onClick={() => void handleCheckOut()}
                        >
                          <LogOut size={17} />
                          {shiftBusy ? 'Checking out…' : 'Check out'}
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="zuro-tag gr">Shift complete</span>
                        <div className="zuro-big" style={{ marginTop: 6 }}>
                          {formatElapsed(shiftInAt, shiftOutAt)}
                        </div>
                        <p className="zuro-mute" style={{ marginTop: 4 }}>
                          {formatClock(shiftInAt)} to {formatClock(shiftOutAt)}. Good work today!
                        </p>
                        <button
                          type="button"
                          className="zuro-btn gh sm"
                          style={{ marginTop: 12 }}
                          disabled={shiftBusy}
                          onClick={() => void handleCheckIn()}
                        >
                          {shiftBusy ? 'Resuming…' : 'Resume shift'}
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
                        {selfDash?.stats.servicesDone ?? doneAppts.length}/
                        {selfDash?.stats.servicesTotal ?? sortedAppts.length}
                      </b>
                      <span>Services done</span>
                    </div>
                    <div className="zuro-st zuro-card" style={{ margin: 0 }}>
                      <b>{inr(selfDash?.stats.earnedToday ?? todayEarn)}</b>
                      <span>Earned today</span>
                    </div>
                    <div className="zuro-st zuro-card" style={{ margin: 0 }}>
                      <b>{inr(selfDash?.stats.stillToEarn ?? pendingEarn)}</b>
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
                  ) : (selfDash?.upcomingAppointments?.length ?? 0) > 0 ? (
                    <div className="zuro-card">
                      <h3>
                        Upcoming bookings{' '}
                        <span className="zuro-tag">{selfDash?.upcomingAppointments?.length}</span>
                      </h3>
                      {(selfDash?.upcomingAppointments ?? []).slice(0, 4).map((u) => (
                        <div key={u.id} className="zuro-li">
                          <div>
                            <b style={{ display: 'block' }}>{u.customer}</b>
                            <span className="zuro-mute" style={{ fontSize: 12 }}>
                              {u.service} · {u.dateLabel} · {fmtTime(u.start)}
                            </span>
                          </div>
                          {statusTag(u.status)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="zuro-card">
                      <h3>All clear for today</h3>
                      <p className="zuro-mute">
                        No pending appointments on today’s schedule.
                      </p>
                    </div>
                  )}

                  {(() => {
                    const tools = [
                      canPos ? { to: '/pos', label: 'POS & Billing' } : null,
                      canCalendar ? { to: '/calendar', label: 'Calendar' } : null,
                      canCustomers ? { to: '/customers', label: 'Customers' } : null,
                      canStaffPage ? { to: '/staff', label: 'Staff & Payroll' } : null,
                      canInventory ? { to: '/inventory', label: 'Inventory' } : null,
                      canWhatsapp ? { to: '/inbox', label: 'WhatsApp Inbox' } : null,
                      canMarketing ? { to: '/marketing', label: 'Marketing' } : null,
                      canAi ? { to: '/ai', label: 'AI Studio' } : null,
                    ].filter((x): x is { to: string; label: string } => Boolean(x));
                    if (tools.length === 0) return null;
                    return (
                      <div className="zuro-card">
                        <h3>
                          <span>Salon tools enabled for you</span>
                          <span className="zuro-tag">{tools.length}</span>
                        </h3>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {tools.map((t) => (
                            <button
                              key={t.to}
                              type="button"
                              className="zuro-btn gh sm"
                              style={{ width: 'auto', padding: '8px 12px' }}
                              onClick={() => navigate(t.to)}
                            >
                              <ExternalLink size={13} />
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {canAi ? (
                    <div className="zuro-card zuro-ai">
                      <h3>
                        <span className="zuro-row" style={{ gap: 10 }}>
                          <span className="zuro-orb" />
                          Smart suggestion
                        </span>
                      </h3>
                      <p style={{ lineHeight: 1.45 }}>
                        {selfDash?.aiSuggestion ||
                          (nextAppt
                            ? `Next up: ${nextAppt.customer} for ${nextAppt.service} (${inr(nextAppt.price)}).`
                            : 'Check your upcoming gaps in Schedule.')}
                      </p>
                      <button
                        type="button"
                        className="zuro-btn pk sm"
                        style={{ marginTop: 12 }}
                        onClick={() =>
                          pushToast(
                            nextAppt ? `Noted for ${nextAppt.customer}` : 'Suggestion saved',
                            'pk',
                          )
                        }
                      >
                        <Sparkles size={15} />
                        Apply suggestion
                      </button>
                    </div>
                  ) : null}

                  {!hideInstallHint && !isStandalone ? (
                    <div className="zuro-card" style={{ borderStyle: 'dashed' }}>
                      <h3>
                        <span>Put {salonTitle} on your home screen</span>
                        <button
                          type="button"
                          className="zuro-mute"
                          onClick={dismissInstallHint}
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
                  {(() => {
                    const monthlyEarnedVal = selfDash?.stats.monthlyCommission ?? meProfile.monthlyEarned;
                    const goalVal = Math.max(1, selfDash?.stats.monthlyGoal ?? meProfile.monthlyGoal);
                    const pct = Math.min(100, (monthlyEarnedVal / goalVal) * 100);
                    const bars = selfDash?.weeklyBars ?? [];
                    const maxBar = Math.max(1, ...bars.map((b) => b.amount));
                    return (
                      <>
                        <div className="zuro-card">
                          <p className="zuro-mute">This month’s commission</p>
                          <div className="zuro-big" style={{ color: 'var(--blue)' }}>
                            {inr(monthlyEarnedVal)}
                          </div>
                          <div className="zuro-prog">
                            <i style={{ width: `${pct}%` }} />
                          </div>
                          <p className="zuro-mute" style={{ fontSize: 12 }}>
                            {monthlyEarnedVal >= goalVal
                              ? `Goal of ${inr(goalVal)} reached!`
                              : `${inr(goalVal - monthlyEarnedVal)} to reach ${inr(goalVal)} goal`}
                          </p>
                        </div>

                        <div className="zuro-card">
                          <h3>This week</h3>
                          {bars.length === 0 ? (
                            <p className="zuro-mute">Complete services to see your 7-day commission chart.</p>
                          ) : (
                            <div className="zuro-bars">
                              {bars.map((b, i) => {
                                const h = b.amount > 0 ? Math.max(12, Math.round((b.amount / maxBar) * 96)) : 6;
                                return (
                                  <div key={`${b.label}-${i}`} className={b.isToday ? 't' : ''} title={`${b.label}: ${inr(b.amount)}`}>
                                    <i style={{ height: `${h}px` }} />
                                    {b.label}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}

                  <div className="zuro-card">
                    <h3>
                      Today’s services <span className="zuro-tag gr">{inr(selfDash?.stats.earnedToday ?? todayEarn)}</span>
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
                    <h3>
                      <span>Attendance</span>
                      <span className="zuro-tag">
                        {selfDash?.stats.presentDays ?? 0}/{selfDash?.stats.elapsedDays ?? 0} days
                      </span>
                    </h3>
                    <div className="zuro-cal">
                      {(selfDash?.monthCalendar ?? []).map((c) => {
                        const cls =
                          c.status === 'present' || c.status === 'late'
                            ? 'p'
                            : c.status === 'leave'
                              ? 'l'
                              : 'f';
                        const sym =
                          c.status === 'present'
                            ? '✓'
                            : c.status === 'late'
                              ? 'L*'
                              : c.status === 'leave'
                                ? 'L'
                                : c.status === 'future'
                                  ? '·'
                                  : String(c.day);
                        return (
                          <i key={c.date} className={cls} title={`${c.date}: ${c.status}`}>
                            {sym}
                          </i>
                        );
                      })}
                    </div>
                    <p className="zuro-mute" style={{ marginTop: 10, fontSize: 12 }}>
                      ✓ present · L* late · L leave
                    </p>
                    <button
                      type="button"
                      className="zuro-btn gh sm"
                      style={{ marginTop: 12 }}
                      onClick={() => setLeaveSheet(true)}
                    >
                      Request leave
                    </button>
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

        {/* Leave Request Sheet */}
        {leaveSheet ? (
          <div className="zuro-sheet" onClick={(e) => e.target === e.currentTarget && setLeaveSheet(false)}>
            <form className="zuro-sc" onSubmit={(e) => void handleRequestLeave(e)}>
              <div className="zuro-grab" />
              <h2 style={{ fontSize: 19, fontWeight: 800 }}>Request leave</h2>
              <p className="zuro-mute" style={{ marginTop: 4, marginBottom: 14 }}>
                Your manager will see this request on the Roster &amp; Attendance board.
              </p>
              <label style={{ display: 'block', marginBottom: 12 }}>
                <span className="zuro-mute" style={{ display: 'block', fontSize: 12, marginBottom: 6 }}>
                  Date
                </span>
                <input
                  type="date"
                  className="zuro-in"
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  required
                />
              </label>
              <label style={{ display: 'block', marginBottom: 14 }}>
                <span className="zuro-mute" style={{ display: 'block', fontSize: 12, marginBottom: 6 }}>
                  Reason (optional)
                </span>
                <input
                  type="text"
                  className="zuro-in"
                  placeholder="Personal, health, family…"
                  value={leaveNote}
                  onChange={(e) => setLeaveNote(e.target.value)}
                />
              </label>
              <button type="submit" className="zuro-btn" disabled={leaveBusy}>
                {leaveBusy ? 'Submitting…' : 'Submit leave request'}
              </button>
              <button
                type="button"
                className="zuro-btn gh sm"
                style={{ marginTop: 8 }}
                onClick={() => setLeaveSheet(false)}
              >
                Cancel
              </button>
            </form>
          </div>
        ) : null}

        {/* Live New Booking Pop-up Notification */}
        {liveAlertAppt ? (
          <div className="zuro-sheet" onClick={(e) => e.target === e.currentTarget && setLiveAlertAppt(null)}>
            <div className="zuro-sc">
              <div className="zuro-grab" />
              <span className="zuro-tag pk" style={{ marginBottom: 8 }}>
                New appointment assigned to you
              </span>
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>{liveAlertAppt.customer}</h2>
              <p className="zuro-mute" style={{ marginTop: 4, fontSize: 13.5 }}>
                {liveAlertAppt.service} ·{' '}
                {liveAlertAppt.dateLabel ? `${liveAlertAppt.dateLabel} · ` : 'Today · '}
                {fmtTime(liveAlertAppt.start)}
              </p>
              <div className="zuro-grid3" style={{ margin: '14px 0' }}>
                <div className="zuro-st">
                  <b>{inr(liveAlertAppt.price)}</b>
                  <span>Price</span>
                </div>
                <div className="zuro-st">
                  <b>{inr(liveAlertAppt.price * meProfile.commissionRate)}</b>
                  <span>Your share</span>
                </div>
                <div className="zuro-st">
                  <b>{Math.round((liveAlertAppt.duration || 0.5) * 60)}m</b>
                  <span>Duration</span>
                </div>
              </div>
              <button
                type="button"
                className="zuro-btn"
                onClick={() => {
                  const target = liveAlertAppt;
                  setLiveAlertAppt(null);
                  setActiveAppt(target);
                }}
              >
                Open appointment
              </button>
              <button
                type="button"
                className="zuro-btn gh sm"
                style={{ marginTop: 8 }}
                onClick={() => setLiveAlertAppt(null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
