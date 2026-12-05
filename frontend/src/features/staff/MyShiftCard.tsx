import { Card } from '@/components/Card';
import { Modal } from '@/components/ui/Modal';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { inr } from '@/lib/format';
import { CalendarDays, CheckCircle2, Clock, LogIn, LogOut, Sparkles, Wallet } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type StaffSelfDashboard = {
  profile: {
    id: string;
    name: string;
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

type Props = {
  branchId: string | null;
  onChanged?: () => void;
};

function fmtClock(iso: string | null) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function MyShiftCard({ branchId, onChanged }: Props) {
  const [dash, setDash] = useState<StaffSelfDashboard | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaveDate, setLeaveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveNote, setLeaveNote] = useState('');
  const [leaveBusy, setLeaveBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async () => {
    const q = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
    const res = await apiFetch(`/staff/me/dashboard${q}`);
    if (!res.ok) return;
    const json = (await res.json()) as StaffSelfDashboard;
    setDash(json);
  }, [branchId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCheckIn() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch('/staff/me/check-in', {
        method: 'POST',
        body: JSON.stringify({ branchId }),
      });
      if (!res.ok) return;
      invalidateApiCache();
      await load();
      onChanged?.();
      setFeedback('Checked in — you are marked available for today’s bookings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckOut() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch('/staff/me/check-out', {
        method: 'POST',
        body: JSON.stringify({ branchId }),
      });
      if (!res.ok) return;
      invalidateApiCache();
      await load();
      onChanged?.();
      setFeedback('Checked out for today.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeaveSubmit(e: FormEvent) {
    e.preventDefault();
    setLeaveBusy(true);
    try {
      const res = await apiFetch('/staff/me/leave-request', {
        method: 'POST',
        body: JSON.stringify({ branchId, workDate: leaveDate, note: leaveNote }),
      });
      if (!res.ok) return;
      invalidateApiCache();
      await load();
      onChanged?.();
      setLeaveOpen(false);
      setLeaveNote('');
      setFeedback(`Leave requested for ${leaveDate}.`);
    } finally {
      setLeaveBusy(false);
    }
  }

  if (!dash) return null;

  const { todayAttendance: att, stats, weeklyBars, monthCalendar, profile, aiSuggestion } = dash;
  const isCheckedIn = Boolean(att.checkedInAt && !att.checkedOutAt);
  const isCheckedOut = Boolean(att.checkedInAt && att.checkedOutAt);
  const goalPct = Math.min(100, Math.round((stats.monthlyCommission / Math.max(1, stats.monthlyGoal)) * 100));
  const maxBar = Math.max(1, ...weeklyBars.map((b) => b.amount));

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-bold text-ink">My shift &amp; attendance</h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isCheckedIn
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : att.status === 'LEAVE_APPROVED' || att.status === 'LEAVE_REQUESTED'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-slate-500/15 text-ink-soft'
              }`}
            >
              <CheckCircle2 size={12} />
              {isCheckedIn
                ? `On shift · ${fmtClock(att.checkedInAt)}`
                : isCheckedOut
                  ? `Checked out · ${fmtClock(att.checkedOutAt)}`
                  : att.status === 'LEAVE_APPROVED'
                    ? 'On leave'
                    : att.status === 'LEAVE_REQUESTED'
                      ? 'Leave requested'
                      : 'Not checked in'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink-soft">
            {profile.name} · {profile.role} · Shift {profile.shift}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCheckedIn ? (
            <button
              type="button"
              className="btn-primary"
              disabled={busy}
              onClick={() => void handleCheckIn()}
            >
              <LogIn size={15} />
              {busy ? 'Checking in…' : isCheckedOut ? 'Resume shift' : 'Check in'}
            </button>
          ) : (
            <button
              type="button"
              className="btn-ghost"
              disabled={busy}
              onClick={() => void handleCheckOut()}
            >
              <LogOut size={15} />
              {busy ? 'Checking out…' : 'Check out'}
            </button>
          )}
          <button type="button" className="btn-ghost" onClick={() => setLeaveOpen(true)}>
            <CalendarDays size={15} />
            Request leave
          </button>
        </div>
      </div>

      {feedback ? (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
          {feedback}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-line bg-surface-2/60 p-3">
          <div className="text-[11px] font-medium text-ink-soft">Services done</div>
          <div className="mt-1 text-lg font-bold text-ink">
            {stats.servicesDone}/{stats.servicesTotal}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface-2/60 p-3">
          <div className="text-[11px] font-medium text-ink-soft">Earned today</div>
          <div className="mt-1 text-lg font-bold text-emerald-600">{inr(stats.earnedToday)}</div>
        </div>
        <div className="rounded-xl border border-line bg-surface-2/60 p-3">
          <div className="text-[11px] font-medium text-ink-soft">Still to earn</div>
          <div className="mt-1 text-lg font-bold text-ink">{inr(stats.stillToEarn)}</div>
        </div>
        <div className="rounded-xl border border-line bg-surface-2/60 p-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-ink-soft">
            <span>Month goal</span>
            <span>{goalPct}%</span>
          </div>
          <div className="mt-1 text-lg font-bold text-ink">{inr(stats.monthlyCommission)}</div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand" style={{ width: `${goalPct}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink">
            <span className="flex items-center gap-1.5">
              <Wallet size={14} />
              Last 7 days commission
            </span>
            <span className="text-ink-soft">Target {inr(stats.monthlyGoal)}</span>
          </div>
          <div className="flex h-24 items-end gap-2 pt-2">
            {weeklyBars.map((b, i) => {
              const h = b.amount > 0 ? Math.max(10, Math.round((b.amount / maxBar) * 68)) : 4;
              return (
                <div
                  key={`${b.label}-${i}`}
                  className="flex flex-1 flex-col items-center gap-1"
                  title={`${b.label}: ${inr(b.amount)}`}
                >
                  <div
                    className={`w-full max-w-[24px] rounded-t-md ${b.isToday ? 'bg-brand' : 'bg-brand/35'}`}
                    style={{ height: `${h}px` }}
                  />
                  <span className={`text-[10px] ${b.isToday ? 'font-bold text-ink' : 'text-ink-soft'}`}>
                    {b.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-line p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-ink">
            <span className="flex items-center gap-1.5">
              <Clock size={14} />
              This month’s attendance
            </span>
            <span className="text-ink-soft">
              {stats.presentDays}/{stats.elapsedDays} days present
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthCalendar.map((c) => {
              const tone =
                c.status === 'present'
                  ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : c.status === 'late'
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : c.status === 'leave'
                      ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                      : 'bg-surface-2 text-ink-soft/70';
              return (
                <div
                  key={c.date}
                  title={`${c.date}: ${c.status}`}
                  className={`flex h-6 items-center justify-center rounded text-[10px] font-semibold ${tone}`}
                >
                  {c.day}
                </div>
              );
            })}
          </div>
          {aiSuggestion ? (
            <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] text-ink-soft">
              <Sparkles size={13} className="mt-0.5 shrink-0 text-brand" />
              <span>{aiSuggestion}</span>
            </p>
          ) : null}
        </div>
      </div>

      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Request leave">
        <form className="space-y-3" onSubmit={(e) => void handleLeaveSubmit(e)}>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-soft">Date</label>
            <input
              type="date"
              className="input w-full"
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-soft">Reason (optional)</label>
            <input
              type="text"
              className="input w-full"
              placeholder="Personal, health, family…"
              value={leaveNote}
              onChange={(e) => setLeaveNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-ghost" onClick={() => setLeaveOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={leaveBusy}>
              {leaveBusy ? 'Submitting…' : 'Submit request'}
            </button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}
