import { useTenant } from '@/context/TenantContext';
import { apiFetch, getApiBaseUrl, invalidateApiCache, resolveAccessToken } from '@/lib/api';
import { inr } from '@/lib/format';
import { playBookingChime, registerNotificationAudioUnlock } from '@/lib/notificationSound';
import { CalendarDays, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export const NEW_BOOKING_EVENT = 'lonsa:new-booking';
const POLL_INTERVAL_MS = 10_000;
const TOAST_TTL_MS = 8_000;
const INITIAL_RECENT_WINDOW_MS = 90_000;

export type LiveBookingRecord = {
  id: string;
  customerName: string;
  serviceName: string;
  startsAt: string;
  dateLabel: string;
  timeLabel: string;
  stylistName: string;
  price: number;
  status: string;
  createdAt: string;
  assignedToMe?: boolean;
};

type ToastItem = {
  toastId: string;
  customerName: string;
  serviceSummary: string;
  dateLabel: string;
  timeLabel: string;
  stylistName: string;
  totalPrice: number;
  assignedToMe: boolean;
  paused: boolean;
};

function storageKeyForBranch(branchId: string) {
  return `lonsa_seen_booking_toasts_v1:${branchId}`;
}

function readSeenIds(branchId: string): { hasBaseline: boolean; ids: Set<string> } {
  try {
    const raw = sessionStorage.getItem(storageKeyForBranch(branchId));
    if (!raw) return { hasBaseline: false, ids: new Set() };
    const arr = JSON.parse(raw);
    return {
      hasBaseline: true,
      ids: new Set(Array.isArray(arr) ? arr.map(String) : []),
    };
  } catch {
    return { hasBaseline: false, ids: new Set() };
  }
}

function writeSeenIds(branchId: string, ids: Set<string>) {
  try {
    sessionStorage.setItem(storageKeyForBranch(branchId), JSON.stringify([...ids].slice(-80)));
  } catch {
    /* ignore storage quota errors */
  }
}

function groupBookingsIntoToasts(rows: LiveBookingRecord[]): ToastItem[] {
  const groups = new Map<string, LiveBookingRecord[]>();
  for (const row of rows) {
    const minuteBucket = Math.floor(Date.parse(row.createdAt || '') / 60_000) || 0;
    const key = `${row.customerName.trim().toLowerCase()}|${row.dateLabel}|${row.stylistName}|${minuteBucket}`;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  return [...groups.values()].map((items) => {
    const first = items[0];
    const services = items.map((i) => i.serviceName).filter(Boolean);
    return {
      toastId: items.map((i) => i.id).join(':'),
      customerName: first.customerName,
      serviceSummary: services.join(', '),
      dateLabel: first.dateLabel,
      timeLabel: first.timeLabel,
      stylistName: first.stylistName,
      totalPrice: items.reduce((sum, i) => sum + Number(i.price ?? 0), 0),
      assignedToMe: items.some((i) => Boolean(i.assignedToMe)),
      paused: false,
    };
  });
}

/** Live bottom-of-page alert whenever an appointment is booked at the salon. */
export function LiveBookingToaster() {
  const { ready, branchId } = useTenant();
  const navigate = useNavigate();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const mountedBranchRef = useRef<string | null>(null);

  const dismissToast = useCallback((toastId: string) => {
    const timer = timersRef.current.get(toastId);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(toastId);
    }
    setToasts((prev) => prev.filter((t) => t.toastId !== toastId));
  }, []);

  const scheduleDismiss = useCallback(
    (toastId: string) => {
      const prevTimer = timersRef.current.get(toastId);
      if (prevTimer) window.clearTimeout(prevTimer);
      const timer = window.setTimeout(() => dismissToast(toastId), TOAST_TTL_MS);
      timersRef.current.set(toastId, timer);
    },
    [dismissToast],
  );

  const enqueueBookings = useCallback(
    (fresh: LiveBookingRecord[]) => {
      if (!fresh.length) return;
      const items = groupBookingsIntoToasts(fresh);
      let addedNew = false;
      setToasts((prev) => {
        const existing = new Set(prev.map((p) => p.toastId));
        const next = items.filter((item) => !existing.has(item.toastId));
        if (next.length > 0) addedNew = true;
        for (const item of next) scheduleDismiss(item.toastId);
        return [...prev, ...next].slice(-3);
      });
      if (addedNew) playBookingChime();
      invalidateApiCache('calendar');
      invalidateApiCache('dashboard');
      window.dispatchEvent(new CustomEvent(NEW_BOOKING_EVENT, { detail: fresh }));
    },
    [scheduleDismiss],
  );

  const checkForNewBookings = useCallback(async () => {
    if (!ready || !branchId || document.hidden) return;
    try {
      const res = await apiFetch(`notifications?branchId=${encodeURIComponent(branchId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { recentBookings?: LiveBookingRecord[] };
      const rows = Array.isArray(data.recentBookings) ? data.recentBookings : [];
      const { hasBaseline, ids: seen } = readSeenIds(branchId);

      const now = Date.now();
      const fresh: LiveBookingRecord[] = [];
      for (const row of rows) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
        const ageMs = now - Date.parse(row.createdAt || '');
        if (hasBaseline || (!Number.isNaN(ageMs) && ageMs <= INITIAL_RECENT_WINDOW_MS)) {
          fresh.push(row);
        }
      }
      writeSeenIds(branchId, seen);
      if (fresh.length > 0) enqueueBookings(fresh);
    } catch {
      /* offline or transient poll failure */
    }
  }, [ready, branchId, enqueueBookings]);

  useEffect(() => {
    if (mountedBranchRef.current !== branchId) {
      mountedBranchRef.current = branchId;
      for (const t of timersRef.current.values()) window.clearTimeout(t);
      timersRef.current.clear();
      setToasts([]);
    }
  }, [branchId]);

  useEffect(() => {
    return registerNotificationAudioUnlock();
  }, []);

  useEffect(() => {
    if (!ready || !branchId) return;
    void checkForNewBookings();
    const interval = window.setInterval(() => void checkForNewBookings(), POLL_INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) void checkForNewBookings();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);

    let es: EventSource | null = null;
    let cancelled = false;
    void resolveAccessToken().then((token) => {
      if (cancelled || !token) return;
      const url = `${getApiBaseUrl()}/api/v1/events/stream?token=${encodeURIComponent(token)}`;
      es = new EventSource(url);
      es.addEventListener('appointment', () => {
        invalidateApiCache('notifications');
        void checkForNewBookings();
      });
    });

    return () => {
      cancelled = true;
      es?.close();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [ready, branchId, checkForNewBookings]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) window.clearTimeout(t);
      timers.clear();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 sm:left-auto sm:right-5 sm:translate-x-0 z-50 w-[min(calc(100vw-1.5rem),400px)] flex flex-col gap-2.5 pointer-events-none"
      role="region"
      aria-live="polite"
      aria-label="New booking notifications"
    >
      {toasts.map((t) => (
        <div
          key={t.toastId}
          className="lonsa-booking-toast pointer-events-auto"
          onMouseEnter={() => {
            const timer = timersRef.current.get(t.toastId);
            if (timer) window.clearTimeout(timer);
            setToasts((prev) =>
              prev.map((x) => (x.toastId === t.toastId ? { ...x, paused: true } : x)),
            );
          }}
          onMouseLeave={() => {
            setToasts((prev) =>
              prev.map((x) => (x.toastId === t.toastId ? { ...x, paused: false } : x)),
            );
            scheduleDismiss(t.toastId);
          }}
        >
          <div className="p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="lonsa-booking-toast-icon" aria-hidden>
                  <CalendarDays size={15} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="lonsa-booking-toast-badge">
                      {t.assignedToMe ? 'Assigned to you' : 'New booking'}
                    </span>
                    <span className="text-[11px] text-muted truncate">
                      {t.dateLabel} · {t.timeLabel}
                    </span>
                  </div>
                  <p className="text-[13.5px] font-bold text-ink truncate mt-0.5">
                    {t.customerName} booked
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn shrink-0 !w-7 !h-7"
                aria-label="Dismiss booking alert"
                onClick={() => dismissToast(t.toastId)}
              >
                <X size={14} />
              </button>
            </div>

            <div className="mt-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-ink truncate">{t.serviceSummary}</p>
                <p className="text-[11.5px] text-muted truncate">
                  Stylist: {t.stylistName}
                  {t.totalPrice > 0 ? ` · ${inr(t.totalPrice)}` : ''}
                </p>
              </div>
              <button
                type="button"
                className="btn-primary !h-8 !px-3 text-[11.5px] shrink-0"
                onClick={() => {
                  dismissToast(t.toastId);
                  navigate('/calendar');
                }}
              >
                Open
              </button>
            </div>
          </div>

          <div className="lonsa-booking-toast-track" aria-hidden>
            <div
              className={`lonsa-booking-toast-fill ${t.paused ? 'is-paused' : ''}`}
              style={{ animationDuration: `${TOAST_TTL_MS}ms` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
