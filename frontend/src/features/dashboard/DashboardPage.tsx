import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { CardHeader } from '@/components/CardHeader';
import { KpiCard } from '@/components/KpiCard';
import { PageHeader } from '@/components/PageHeader';
import { StatusChip } from '@/components/StatusChip';
import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme } from '@/context/ThemeContext';
import { useTenant } from '@/context/TenantContext';
import { kpiAccentFor } from '@/lib/kpiTints';
import { useFetch } from '@/hooks/useFetch';
import { displayName, timeGreeting } from '@/lib/greeting';
import { inr, fmtTime } from '@/lib/format';
import {
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  ReceiptIndianRupee,
  UserRoundPlus,
  UserRoundX,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashBusinessAdvisor } from '@/features/dashboard/DashBusinessAdvisor';
import {
  HourlyActivityChart,
  RevenueTrendChart,
  StatusDonutChart,
  TopServicesChart,
  type HourlyPoint,
  type RevenueTrendPoint,
  type StatusSlice,
  type TopServiceRow,
} from '@/features/dashboard/DashboardCharts';

type DashboardSparklines = {
  revenue: number[];
  appointments: number[];
  noShowRate: number[];
  newCustomers: number[];
};

type DashboardCharts = {
  revenueTrend7d: RevenueTrendPoint[];
  revenueByHour: HourlyPoint[];
  statusBreakdown: StatusSlice[];
  topServices: TopServiceRow[];
  sparklines?: DashboardSparklines;
};

type DashboardDetail = {
  summary: {
    revenueToday: number;
    bookingsToday: number;
    noShowRate: number;
    newCustomers: number;
    servicesDone?: number;
  };
  branch: { name: string; area: string };
  orgName?: string;
  branchesPulse: { id: string; name: string; revenueToday: number }[];
  upcoming: {
    id: string;
    customer: string;
    service: string;
    stylist: string;
    start: number;
    status: string;
    color?: string;
  }[];
  topStylists: {
    id?: string;
    name: string;
    revenue: number;
    rating: number | null;
    color: string;
  }[];
  charts?: DashboardCharts;
};

const EMPTY_SPARKLINES: DashboardSparklines = {
  revenue: [],
  appointments: [],
  noShowRate: [],
  newCustomers: [],
};

const EMPTY_CHARTS: DashboardCharts = {
  revenueTrend7d: [],
  revenueByHour: [],
  statusBreakdown: [],
  topServices: [],
  sparklines: EMPTY_SPARKLINES,
};

const STYLIST_RANK_STYLES = [
  { avatar: '#3598CB', bar: 'linear-gradient(90deg, #3598CB, #6cc4f0)' },
  { avatar: '#7B5CFF', bar: 'linear-gradient(90deg, #7B5CFF, #a78bfa)' },
  { avatar: '#D13095', bar: 'linear-gradient(90deg, #D13095, #ff6fc4)' },
  { avatar: '#FF8A4C', bar: 'linear-gradient(90deg, #FF8A4C 0%, #fbbf24 100%)' },
  { avatar: '#94A3B8', bar: 'linear-gradient(90deg, rgba(53,152,203,0.45) 0%, rgba(209,48,149,0.2) 100%)' },
] as const;

function DashBar({
  pct,
  color = '#3598CB',
  height = 6,
  fill,
}: {
  pct: number;
  color?: string;
  height?: number;
  /** CSS background (e.g. gradient) — overrides solid color */
  fill?: string;
}) {
  const w = Math.max(pct > 0 ? 4 : 0, Math.min(100, Math.round(pct)));
  return (
    <div className="dash-bar" style={{ height }}>
      <span style={{ width: `${w}%`, background: fill ?? color }} />
    </div>
  );
}

function localIsoDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return localIsoDate(dt);
}

function parseLocalIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function DashboardPage() {
  const { session } = useAuth();
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';
  const { ready, branchId } = useTenant();
  const todayIso = localIsoDate();
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const isToday = selectedDate === todayIso;
  const path = branchId
    ? `dashboard/detail?branchId=${encodeURIComponent(branchId)}&date=${encodeURIComponent(selectedDate)}`
    : '';
  const { data, loading, error } = useFetch<DashboardDetail>(path, [ready, branchId, selectedDate]);

  const firstName = displayName(session?.user.user_metadata, session?.user.email ?? null);
  const displayDateObj = parseLocalIsoDate(selectedDate);
  const formattedDate = displayDateObj.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const shortDateLabel = isToday
    ? 'Today'
    : displayDateObj.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });

  if (loading) {
    return (
      <div className="grid gap-5">
        <div className="h-16 rounded-[22px] border border-[var(--line)] bg-[var(--bg-glass)] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-[120px] rounded-[18px] border border-[var(--line)] bg-[var(--bg-glass)] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <p className="text-[13px] text-hot">Could not load dashboard.</p>;
  }

  const charts = data.charts ?? EMPTY_CHARTS;
  const spark = charts.sparklines ?? EMPTY_SPARKLINES;
  const maxStylistRev = Math.max(...data.topStylists.map((s) => s.revenue), 1);
  const maxBranchRev = Math.max(...data.branchesPulse.map((b) => b.revenueToday), 1);
  const branchTotal = data.branchesPulse.reduce((s, b) => s + b.revenueToday, 0);

  return (
    <div className="dash-page">
      <PageHeader
        title={`${timeGreeting()}, ${firstName}`}
        subtitle={
          <>
            <span className="text-muted">Here’s how </span>
            <span className="text-ink font-medium">{data.branch.name}</span>
            <span className="text-muted"> is doing · {formattedDate} · IST</span>
          </>
        }
        actions={
          <>
            <div className="inline-flex items-center rounded-xl border border-line bg-bg-glass p-0.5 gap-0.5">
              <button
                type="button"
                className="icon-btn !h-8 !w-8"
                title="Previous day"
                aria-label="Previous day"
                onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
              >
                <ChevronLeft size={15} />
              </button>
              <div className="relative inline-flex items-center">
                <button
                  type="button"
                  className="inline-flex items-center h-8 px-2.5 rounded-lg text-[12.5px] font-semibold text-ink gap-1.5 hover:bg-bg-glass cursor-pointer select-none border-0 bg-transparent"
                  aria-label="Select dashboard date"
                  onClick={() => {
                    const el = dateInputRef.current;
                    if (!el) return;
                    try {
                      if (typeof el.showPicker === 'function') {
                        el.showPicker();
                      } else {
                        el.focus();
                        el.click();
                      }
                    } catch {
                      el.focus();
                      el.click();
                    }
                  }}
                >
                  <CalendarDays size={14} className="text-sky2 shrink-0" />
                  <span className="tabular-nums">{shortDateLabel}</span>
                </button>
                <input
                  ref={dateInputRef}
                  type="date"
                  tabIndex={-1}
                  aria-hidden="true"
                  className="pointer-events-none opacity-0 absolute inset-0 w-full h-full"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                />
              </div>
              <button
                type="button"
                className="icon-btn !h-8 !w-8"
                title="Next day"
                aria-label="Next day"
                onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
              >
                <ChevronRight size={15} />
              </button>
              {!isToday ? (
                <button
                  type="button"
                  className="btn-ghost !h-8 !border-0 !px-2 text-[11.5px] text-sky2 font-semibold"
                  onClick={() => setSelectedDate(todayIso)}
                >
                  Today
                </button>
              ) : null}
            </div>
            <Link to="/pos" className="btn-ghost no-underline">
              <ReceiptIndianRupee size={16} />
              New bill
            </Link>
            <Link to="/calendar?book=1" className="btn-primary no-underline">
              <CalendarPlus size={16} />
              New appointment
            </Link>
          </>
        }
      />

      <div className="dash-kpi-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 stagger">
        <KpiCard
          label={isToday ? "Today's revenue" : 'Day revenue'}
          value={inr(data.summary.revenueToday)}
          numericValue={data.summary.revenueToday}
          formatValue={(n) => inr(Math.round(n))}
          delta={data.summary.revenueToday > 0 ? 'Live' : 'Fresh'}
          good
          sub={
            data.summary.revenueToday > 0
              ? 'Synced live with POS & bookings'
              : 'Waiting for first completed bill'
          }
          icon={IndianRupee}
          tint="revenue"
          color={kpiAccentFor('revenue', isDark)}
          sparkline={spark.revenue}
        />
        <KpiCard
          label={isToday ? 'Bookings today' : 'Appointments'}
          value={String(data.summary.bookingsToday)}
          numericValue={data.summary.bookingsToday}
          formatValue={(n) => Math.round(n).toLocaleString('en-IN')}
          delta="Live"
          good
          sub={`${data.summary.servicesDone ?? 0} completed · synced with Calendar`}
          icon={CalendarCheck}
          tint="bookings"
          color={kpiAccentFor('bookings', isDark)}
          sparkline={spark.appointments}
        />
        <KpiCard
          label="No-show rate"
          value={`${data.summary.noShowRate}%`}
          numericValue={data.summary.noShowRate}
          formatValue={(n) => `${Math.round(n * 10) / 10}%`}
          delta={data.summary.noShowRate === 0 ? '0 missed' : `${data.summary.noShowRate}%`}
          icon={UserRoundX}
          tint="noShow"
          color={kpiAccentFor('noShow', isDark)}
          good={data.summary.noShowRate < 10}
          sub="Live today · auto-updated"
          sparkline={spark.noShowRate}
        />
        <KpiCard
          label="New customers"
          value={String(data.summary.newCustomers)}
          numericValue={data.summary.newCustomers}
          formatValue={(n) => Math.round(n).toLocaleString('en-IN')}
          delta="Synced"
          good
          sub="Built from live bookings"
          icon={UserRoundPlus}
          tint="customers"
          color={kpiAccentFor('customers', isDark)}
          sparkline={spark.newCustomers}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mt-4 stagger">
        <div className="xl:col-span-8">
          <RevenueTrendChart points={charts.revenueTrend7d} branchName={data.branch.name} />
        </div>
        <div className="xl:col-span-4">
          <DashBusinessAdvisor
            noShowRate={data.summary.noShowRate}
            newCustomers={data.summary.newCustomers}
            revenueToday={data.summary.revenueToday}
            bookingsToday={data.summary.bookingsToday}
            branchName={data.branch.name}
            hourly={charts.revenueByHour}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-4 stagger">
        <StatusDonutChart slices={charts.statusBreakdown} />
        <HourlyActivityChart points={charts.revenueByHour} />
        <TopServicesChart rows={charts.topServices} />
      </div>

      {data.branchesPulse.length > 1 ? (
        <Card className="p-5 mt-4 dash-revenue-card">
          <CardHeader title="Revenue by branch" subtitle={`Today · ${inr(branchTotal)} total`} />
          <ul className="dash-branch-list dash-branch-list--grid">
            {data.branchesPulse.map((b) => {
              const pct = (b.revenueToday / maxBranchRev) * 100;
              const active = b.id === branchId;
              return (
                <li key={b.id} className={active ? 'dash-branch-row is-active' : 'dash-branch-row'}>
                  <div className="dash-branch-meta">
                    <span className="dash-branch-name">
                      {b.name}
                      {active ? <span className="dash-branch-tag">Viewing</span> : null}
                    </span>
                    <span className="dash-branch-amt tabular-nums">{inr(b.revenueToday)}</span>
                  </div>
                  <DashBar pct={pct} color={active ? '#3598CB' : 'var(--line-strong)'} />
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <Card className="p-5">
          <CardHeader
            title="Up next"
            subtitle="Today"
            action={
              <Link to="/calendar" className="icon-btn" aria-label="Calendar">
                <CalendarCheck size={16} />
              </Link>
            }
          />
          <ul className="dash-upcoming">
            {data.upcoming.length === 0 ? (
              <li className="text-[13px] text-muted py-6 text-center">No upcoming appointments today.</li>
            ) : (
              data.upcoming.map((a) => (
                <li key={a.id}>
                  <Link to="/calendar" className="dash-upcoming-row no-underline text-inherit">
                    <time className="dash-upcoming-time tabular-nums">{fmtTime(a.start)}</time>
                    <div className="dash-upcoming-body min-w-0 flex-1">
                      <div className="text-[13px] font-semibold text-ink truncate">{a.customer}</div>
                      <div className="text-[11.5px] text-muted truncate">
                        {a.service} · {a.stylist.split(' ')[0]}
                      </div>
                    </div>
                    <StatusChip status={a.status} />
                  </Link>
                </li>
              ))
            )}
          </ul>
        </Card>

        <Card className="p-5 dash-stylists-panel">
          <CardHeader
            title="Top stylists"
            subtitle="Today"
            action={
              <Link to="/staff" className="icon-btn" aria-label="Staff">
                <ArrowUpRight size={16} />
              </Link>
            }
          />
          <ul className="dash-rank-list">
            {data.topStylists.length === 0 ? (
              <li className="text-[13px] text-muted py-6 text-center">No stylist data yet.</li>
            ) : (
              data.topStylists.map((s, i) => {
                const rank = STYLIST_RANK_STYLES[i] ?? STYLIST_RANK_STYLES[STYLIST_RANK_STYLES.length - 1];
                const pct = (s.revenue / maxStylistRev) * 100;
                return (
                  <li key={s.name} className={`dash-rank-row ${i === 0 ? 'dash-rank-row--lead' : ''}`}>
                    <span className="dash-rank-num">{i + 1}</span>
                    <Avatar name={s.name} color={rank.avatar} size={34} />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2 text-[13px]">
                        <span className="font-semibold text-ink truncate">{s.name}</span>
                        <span
                          className={`font-semibold tabular-nums shrink-0 ${s.revenue > 0 ? 'dash-stylist-rev' : 'text-muted'}`}
                        >
                          {inr(s.revenue)}
                        </span>
                      </div>
                      <DashBar
                        pct={pct}
                        height={5}
                        fill={s.revenue > 0 ? rank.bar : undefined}
                        color="transparent"
                      />
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </Card>
      </div>
    </div>
  );
}