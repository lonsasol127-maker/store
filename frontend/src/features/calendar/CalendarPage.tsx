import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { StatusChip } from '@/components/StatusChip';
import { AppointmentBookModal } from '@/features/calendar/AppointmentBookModal';
import { useTenant } from '@/context/TenantContext';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { fmtTime, inr } from '@/lib/format';
import { Modal } from '@/components/ui/Modal';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { Plus, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useFetch } from '@/hooks/useFetch';
import { hasPermission } from '@lon-crm/shared';
import { BOOK_APPOINTMENT_EVENT } from '@/lib/bookAppointment';
import { calendarStylistColor } from '@/features/calendar/calendarStaffColors';
import { NEW_BOOKING_EVENT } from '@/layout/LiveBookingToaster';

const HOUR = 72;
const H0 = 9;
const H1 = 21;

type CalData = {
  dayOffset: number;
  dayLabel: string;
  dayCounts: Record<string, number>;
  stylists: { id: string; name: string; color: string }[];
  appointments: {
    id: string;
    stylistId: string;
    customer: string;
    service: string;
    start: number;
    duration: number;
    status: string;
    price: number;
  }[];
};

export function CalendarPage() {
  const { ready, branchId, role } = useTenant();
  const canBook = Boolean(role && hasPermission(role, 'calendar:write'));
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [dayOffset, setDayOffset] = useState(0);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [aiFillOpen, setAiFillOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(searchParams.get('book') === '1');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());

  const openBook = useCallback(() => {
    setBookOpen(true);
  }, []);

  const closeBook = useCallback(() => {
    setBookOpen(false);
    if (searchParams.get('book') === '1') {
      navigate('/calendar', { replace: true });
    }
  }, [navigate, searchParams]);

  useEffect(() => {
    if (searchParams.get('book') === '1') setBookOpen(true);
  }, [searchParams]);

  useEffect(() => {
    function onBook() {
      setBookOpen(true);
    }
    function onNewBooking() {
      invalidateApiCache('calendar');
      setReloadKey((k) => k + 1);
    }
    window.addEventListener(BOOK_APPOINTMENT_EVENT, onBook);
    window.addEventListener(NEW_BOOKING_EVENT, onNewBooking);
    return () => {
      window.removeEventListener(BOOK_APPOINTMENT_EVENT, onBook);
      window.removeEventListener(NEW_BOOKING_EVENT, onNewBooking);
    };
  }, []);

  const path = useMemo(() => {
    if (!branchId) return '';
    return `calendar?branchId=${encodeURIComponent(branchId)}&dayOffset=${dayOffset}`;
  }, [branchId, dayOffset]);

  const { data, loading, error } = useFetch<CalData>(ready ? path : '', [ready, path, reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    setStatusError(null);
  }, [selectedId]);

  const stylists = data?.stylists ?? [];
  const offsets = useMemo(() => Array.from({ length: 9 }, (_, i) => i - 1), []);
  const visibleAppointments = useMemo(
    () =>
      (data?.appointments ?? []).filter(
        (a) => a.status !== 'completed' && a.status !== 'cancelled' && !dismissedIds.has(a.id),
      ),
    [data?.appointments, dismissedIds],
  );

  async function patchStatus(status: string) {
    if (!selectedId || updatingStatus) return;
    const targetId = selectedId;
    setUpdatingStatus(status);
    setStatusError(null);
    try {
      const res = await apiFetch(`/calendar/appointments/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        setStatusError(errBody?.error?.message ?? 'Could not update appointment status.');
        return;
      }
      if (status === 'completed' || status === 'cancelled') {
        setDismissedIds((prev) => new Set(prev).add(targetId));
        setNotice('Marked completed — recorded for revenue and removed from calendar.');
      } else if (status === 'in-progress') {
        setNotice('Checked in — guest marked in chair.');
      } else if (status === 'no-show') {
        setNotice('Marked as no-show.');
      } else {
        setNotice('Appointment confirmed.');
      }
      invalidateApiCache();
      setSelectedId(null);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not update appointment status.');
    } finally {
      setUpdatingStatus(null);
    }
  }

  const bookModal = (
    <AppointmentBookModal
      open={bookOpen && canBook}
      onClose={closeBook}
      branchId={branchId}
      dayOffset={dayOffset}
      stylists={stylists}
      onBooked={() => setReloadKey((k) => k + 1)}
    />
  );

  if (loading && !data) {
    return (
      <>
        <PageLoading label="Loading calendar…" />
        {bookModal}
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <PageError>{error ?? 'Could not load calendar.'}</PageError>
        {canBook ? (
          <div className="mt-4">
            <button type="button" className="btn-primary" onClick={openBook}>
              <Plus size={16} />
              New appointment
            </button>
          </div>
        ) : null}
        {bookModal}
      </>
    );
  }

  const stylistMap = new Map(data.stylists.map((s) => [s.id, s]));
  const gridCols = `64px repeat(${Math.max(data.stylists.length, 1)}, minmax(150px, 1fr))`;
  const bodyHeight = (H1 - H0) * HOUR;
  const selected = visibleAppointments.find((a) => a.id === selectedId);
  const dismissedOnActiveDay = data.appointments.filter((a) => dismissedIds.has(a.id)).length;

  return (
    <div>
      <PageHeader
        title="Calendar"
        subtitle={`${data.dayLabel} · ${data.stylists.length} stylists · ${viewMode === 'week' ? 'week overview' : 'day view'}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="tabs" role="tablist" aria-label="Calendar view">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'day'}
                className={viewMode === 'day' ? 'on' : ''}
                onClick={() => setViewMode('day')}
              >
                Day
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'week'}
                className={viewMode === 'week' ? 'on' : ''}
                onClick={() => setViewMode('week')}
              >
                Week
              </button>
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setAiFillOpen(true)}
            >
              <Sparkles size={15} className="text-hot" />
              AI fill gaps
            </button>
            {canBook ? (
              <button type="button" className="btn-primary" onClick={openBook}>
                <Plus size={16} />
                New appointment
              </button>
            ) : null}
          </div>
        }
      />

      {notice ? (
        <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[12.5px] font-medium text-emerald-800">
          {notice}
        </div>
      ) : null}

      <Card padding={false} className="p-3 mb-4 flex items-center gap-1.5 overflow-x-auto">
        {offsets.map((o) => {
          const d = new Date();
          d.setDate(d.getDate() + o);
          const rawCount = data.dayCounts[String(o)] ?? 0;
          const count = o === dayOffset ? Math.max(0, rawCount - dismissedOnActiveDay) : rawCount;
          return (
            <button
              key={o}
              type="button"
              className={`date-pill ${dayOffset === o ? 'on' : ''}`}
              onClick={() => setDayOffset(o)}
            >
              <span className="text-[10.5px] uppercase tracking-wider opacity-70 font-semibold">
                {o === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' })}
              </span>
              <span className="font-display text-[19px] font-extrabold leading-none">{d.getDate()}</span>
              <span className="text-[10px] opacity-70">{count} appts</span>
            </button>
          );
        })}
        <div className="flex-1 min-w-4" />
        <div className="hidden lg:flex items-center gap-4 pr-3 text-[11.5px] text-secondary shrink-0">
          {(
            [
              ['Confirmed', '#3598CB'],
              ['In chair', '#7B5CFF'],
              ['Completed', '#12A594'],
              ['Pending', '#D99A00'],
              ['No-show', '#D13095'],
            ] as const
          ).map(([label, dotColor]) => (
            <span key={label} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: dotColor }} />
              {label}
            </span>
          ))}
        </div>
      </Card>

      {data.stylists.length === 0 ? (
        <Card className="mb-4 p-6">
          <p className="text-[13px] text-secondary leading-relaxed">
            No stylists on the roster yet. Owners and managers can add team members under{' '}
            <strong className="text-ink">Staff & Payroll</strong>, then book appointments here.
          </p>
        </Card>
      ) : null}

      {viewMode === 'week' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3 mb-4">
          {offsets.slice(0, 7).map((o) => {
            const d = new Date();
            d.setDate(d.getDate() + o);
            const rawCount = data.dayCounts[String(o)] ?? 0;
            const count = o === dayOffset ? Math.max(0, rawCount - dismissedOnActiveDay) : rawCount;
            const isSelected = dayOffset === o;
            return (
              <button
                key={o}
                type="button"
                onClick={() => {
                  setDayOffset(o);
                  setViewMode('day');
                }}
                className={`card p-4 text-left transition hover:border-sky2 ${isSelected ? 'border-sky2 bg-bg-glass' : ''}`}
              >
                <div className="text-[11px] uppercase tracking-wider text-muted font-semibold">
                  {o === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' })}
                </div>
                <div className="font-display text-[22px] font-extrabold text-ink mt-1">
                  {d.getDate()}{' '}
                  <span className="text-[12px] font-medium text-muted">
                    {d.toLocaleDateString('en-IN', { month: 'short' })}
                  </span>
                </div>
                <div className="mt-3 text-[12px] font-semibold text-sky2">
                  {count} appointment{count === 1 ? '' : 's'}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      <Card padding={false} className="p-0 overflow-hidden">
        <div className="cal-head" style={{ gridTemplateColumns: gridCols }}>
          <div className="p-3 text-[10.5px] text-muted font-semibold uppercase">IST</div>
          {data.stylists.map((s, stylistIndex) => {
            const accent = calendarStylistColor(stylistIndex);
            const mine = visibleAppointments.filter((a) => a.stylistId === s.id);
            const util = Math.min(
              100,
              Math.round((mine.reduce((x, a) => x + a.duration, 0) / (H1 - H0)) * 100),
            );
            return (
              <div
                key={s.id}
                className="p-3 border-l flex items-center gap-2.5"
                style={{ borderColor: 'var(--line)' }}
              >
                <Avatar name={s.name} color={accent} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="text-[12.5px] font-semibold text-ink truncate">{s.name}</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <div className="bar flex-1 !h-1.5">
                      <span
                        className="cal-util-fill"
                        style={{
                          width: `${util}%`,
                          background: `linear-gradient(90deg, ${accent}, color-mix(in srgb, ${accent} 65%, #e0f2fe))`,
                        }}
                      />
                    </div>
                    <span className="text-[10.5px] text-muted tabular-nums">{util}%</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="overflow-y-auto" style={{ maxHeight: 'calc(100vh - 300px)' }}>
          <div className="cal-body" style={{ gridTemplateColumns: gridCols, height: bodyHeight }}>
            <div className="relative">
              {Array.from({ length: H1 - H0 }, (_, i) => (
                <div
                  key={i}
                  className="absolute right-2 text-[10.5px] text-muted font-medium"
                  style={{ top: i * HOUR - 6 }}
                >
                  {i ? fmtTime(H0 + i).replace(':00', '') : ''}
                </div>
              ))}
            </div>
            {data.stylists.map((s, stylistIndex) => {
              const accent = calendarStylistColor(stylistIndex);
              return (
              <div key={s.id} className="cal-col relative">
                {visibleAppointments
                  .filter((a) => a.stylistId === s.id)
                  .map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      className={`appt text-left ${a.status === 'in-progress' ? 'st-in' : ''}`}
                      style={{
                        ['--c' as string]: accent,
                        top: (a.start - H0) * HOUR + 2,
                        height: a.duration * HOUR - 4,
                      }}
                      onClick={() => setSelectedId(a.id)}
                    >
                      <div className="font-semibold truncate">{a.customer}</div>
                      {a.duration >= 0.75 ? (
                        <div className="text-[10.5px] opacity-70 truncate">
                          {fmtTime(a.start)} · {a.service}
                        </div>
                      ) : null}
                    </button>
                  ))}
              </div>
            );
            })}
          </div>
        </div>
      </Card>

      <Modal
        open={!!selected}
        onClose={() => setSelectedId(null)}
        title={selected?.service}
        size="sm"
        showClose
      >
        {selected ? (
          <>
            <StatusChip status={selected.status} />
            <p className="text-[13px] text-muted mt-2">
              {fmtTime(selected.start)} · {stylistMap.get(selected.stylistId)?.name ?? '—'} · {inr(selected.price)}
            </p>
            <p className="text-[13px] font-semibold mt-2 text-ink">{selected.customer}</p>
            <p className="text-[12px] text-muted mt-2 leading-snug">
              Revenue counts after <strong className="text-ink font-semibold">Check in</strong> or{' '}
              <strong className="text-ink font-semibold">Complete</strong>. Confirmed-only stays off the dashboard.
            </p>
            {statusError ? <p className="text-[12px] font-medium text-hot mt-2">{statusError}</p> : null}
            {canBook ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {(
                  [
                    ['in-progress', 'Check in'],
                    ['completed', 'Complete'],
                    ['no-show', 'No-show'],
                    ['confirmed', 'Confirm'],
                  ] as const
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    disabled={Boolean(updatingStatus)}
                    className={`!h-9 !text-[12px] ${st === 'completed' ? 'btn-primary justify-center' : 'btn-ghost'}`}
                    onClick={() => void patchStatus(st)}
                  >
                    {updatingStatus === st ? 'Updating…' : label}
                  </button>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </Modal>

      <Modal
        open={aiFillOpen}
        onClose={() => setAiFillOpen(false)}
        title="AI fill gaps"
        size="sm"
        showClose
      >
        <div className="space-y-3">
          <div className="ai-insight">
            <div className="flex items-center gap-2 text-[12.5px] font-bold text-hot">
              <Sparkles size={15} />
              Open chair capacity today
            </div>
            <p className="text-[12.5px] text-secondary mt-1.5 leading-relaxed">
              {data.stylists.length > 0
                ? `${data.stylists.length} stylists have ${Math.max(
                    0,
                    data.stylists.reduce(
                      (acc, s) =>
                        acc +
                        Math.max(
                          0,
                          Math.round(
                            H1 - H0 - visibleAppointments.filter((a) => a.stylistId === s.id).reduce((x, a) => x + a.duration, 0),
                          ),
                        ),
                      0,
                    ),
                  )} open chair-hours on ${data.dayLabel}.`
                : 'Add stylists under Staff & Payroll to detect open gaps.'}{' '}
              Send a quick WhatsApp win-back offer or book a walk-in slot now.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setAiFillOpen(false);
                navigate('/marketing');
              }}
            >
              Open Marketing
            </button>
            {canBook ? (
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setAiFillOpen(false);
                  openBook();
                }}
              >
                <Plus size={15} />
                Book slot
              </button>
            ) : null}
          </div>
        </div>
      </Modal>

      {bookModal}
    </div>
  );
}