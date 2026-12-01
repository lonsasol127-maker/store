import { useId, useMemo, useState, type CSSProperties } from 'react';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Card } from '@/components/Card';
import { CardHeader } from '@/components/CardHeader';
import { inr } from '@/lib/format';

export type RevenueTrendPoint = {
  date: string;
  label: string;
  revenue: number;
  bookings: number;
};

export type HourlyPoint = {
  hour: number;
  label: string;
  revenue: number;
  bookings: number;
};

export type StatusSlice = {
  status: string;
  count: number;
};

export type TopServiceRow = {
  name: string;
  count: number;
  revenue: number;
};

const STATUS_META: Record<string, { label: string; color: string }> = {
  IN_PROGRESS: { label: 'In chair', color: '#9333EA' },
  COMPLETED: { label: 'Completed', color: '#A855F7' },
  SCHEDULED: { label: 'Scheduled', color: '#E0409B' },
  NO_SHOW: { label: 'No-show', color: '#F59E7A' },
  CANCELLED: { label: 'Cancelled', color: '#64748B' },
};

function statusLabel(status: string) {
  return STATUS_META[status]?.label ?? status.replace(/_/g, ' ').toLowerCase();
}

function statusColor(status: string) {
  return STATUS_META[status]?.color ?? '#A855F7';
}

function niceCeil(n: number) {
  if (n <= 0) return 100;
  const exp = Math.pow(10, Math.floor(Math.log10(n)));
  const f = n / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

function shortInr(n: number) {
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(1)}L`;
  if (n >= 1_000) return `₹${Math.round(n / 1_000)}k`;
  return inr(n);
}

function trendPathD(coords: { x: number; y: number }[]) {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const cur = coords[i];
    const mx = (prev.x + cur.x) / 2;
    d += ` C ${mx} ${prev.y}, ${mx} ${cur.y}, ${cur.x} ${cur.y}`;
  }
  return d;
}

type RevenueRange = '7d' | '14d' | '30d';

export function RevenueTrendChart({ points }: { points: RevenueTrendPoint[] }) {
  const fillId = useId().replace(/:/g, '');
  const [range, setRange] = useState<RevenueRange>('7d');

  const visible = useMemo(() => {
    if (range === '7d') return points;
    const take = range === '14d' ? 14 : 30;
    if (points.length >= take) return points.slice(-take);
    return points;
  }, [points, range]);

  const totalRev = visible.reduce((s, p) => s + p.revenue, 0);
  const split = Math.max(1, Math.floor(visible.length / 2));
  const early = visible.slice(0, split).reduce((s, p) => s + p.revenue, 0);
  const late = visible.slice(split).reduce((s, p) => s + p.revenue, 0);
  const changePct = early > 0 ? Math.round(((late - early) / early) * 100) : late > 0 ? 100 : 0;
  const changeUp = changePct >= 0;

  const maxRev = Math.max(...visible.map((p) => p.revenue), 0);
  const maxBook = Math.max(...visible.map((p) => p.bookings), 0);
  const yMax = niceCeil(Math.max(maxRev, 1));
  const todayIdx = visible.length - 1;

  const vbW = 480;
  const vbH = 168;
  const pad = { l: 52, r: 20, t: 20, b: 16 };
  const plotW = vbW - pad.l - pad.r;
  const plotH = vbH - pad.t - pad.b;
  const n = visible.length;

  const coords = visible.map((p, i) => {
    const x = n <= 1 ? pad.l + plotW / 2 : pad.l + (i / (n - 1)) * plotW;
    const y = pad.t + plotH - (p.revenue / yMax) * plotH;
    return { x, y, ...p };
  });

  const compareCoords = visible.map((p, i) => {
    const scaled =
      maxBook > 0 && maxRev > 0 ? (p.bookings / maxBook) * maxRev : 0;
    const x = n <= 1 ? pad.l + plotW / 2 : pad.l + (i / (n - 1)) * plotW;
    const y = pad.t + plotH - (scaled / yMax) * plotH;
    return { x, y };
  });

  const lineD = trendPathD(coords);
  const compareD = trendPathD(compareCoords);
  const baseY = pad.t + plotH;
  const areaD =
    coords.length > 0
      ? `${lineD} L ${coords[coords.length - 1].x} ${baseY} L ${coords[0].x} ${baseY} Z`
      : '';

  const yTicks = [0, yMax / 2, yMax].map((v) => Math.round(v));
  const peakIdx = coords.reduce((best, c, i) => (c.revenue > (coords[best]?.revenue ?? 0) ? i : best), 0);
  const peak = coords[peakIdx];

  return (
    <Card className="p-5 dash-chart-card dash-revenue-hero">
      <div className="dash-revenue-head">
        <div>
          <div className="dash-revenue-eyebrow">Revenue</div>
          <div className="dash-revenue-total tabular-nums">
            <AnimatedNumber value={totalRev} format={(n) => inr(Math.round(n))} />
          </div>
          <div className={`dash-revenue-delta ${changeUp ? 'is-up' : 'is-down'}`}>
            {changeUp ? '+' : ''}
            {changePct}% vs prior days
          </div>
        </div>
        <div className="dash-range-tabs" role="tablist" aria-label="Revenue range">
          {(
            [
              ['7d', '7D'],
              ['14d', '14D'],
              ['30d', '30D'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={range === key}
              className={range === key ? 'on' : ''}
              onClick={() => setRange(key)}
              disabled={key !== '7d' && points.length < 7}
              title={key !== '7d' ? 'More history coming soon' : undefined}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="dash-trend-wrap dash-trend-wrap--hero">
        <div className="dash-trend-plot">
          <svg
            className="dash-trend-svg"
            viewBox={`0 0 ${vbW} ${vbH}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Seven day revenue trend"
          >
            <defs>
              <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-area-0)" />
                <stop offset="85%" stopColor="var(--chart-area-85)" />
                <stop offset="100%" stopColor="var(--chart-area-100)" />
              </linearGradient>
            </defs>
            {yTicks.map((tick) => {
              const y = pad.t + plotH - (tick / yMax) * plotH;
              return (
                <g key={tick} className="dash-trend-grid">
                  <line x1={pad.l} y1={y} x2={vbW - pad.r} y2={y} />
                  <text x={pad.l - 8} y={y + 4} textAnchor="end" className="dash-trend-y-label">
                    {shortInr(tick)}
                  </text>
                </g>
              );
            })}
            <line x1={pad.l} y1={baseY} x2={vbW - pad.r} y2={baseY} className="dash-trend-baseline" />
            {areaD ? <path d={areaD} fill={`url(#${fillId})`} /> : null}
            {compareD && maxBook > 0 ? (
              <path
                d={compareD}
                fill="none"
                className="dash-trend-compare"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            {lineD ? (
              <path
                d={lineD}
                fill="none"
                className="dash-trend-line"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            {peak && peak.revenue > 0 ? (
              <g className="dash-trend-peak-tip">
                <rect
                  x={Math.min(peak.x - 42, vbW - pad.r - 88)}
                  y={peak.y - 30}
                  width={84}
                  height={22}
                  rx={6}
                />
                <text x={peak.x} y={peak.y - 16} textAnchor="middle">
                  Peak day
                </text>
              </g>
            ) : null}
            {coords.map((c, i) => (
              <g key={c.date}>
                {i === todayIdx ? (
                  <circle cx={c.x} cy={c.y} r={8} className="dash-trend-dot-halo" />
                ) : null}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={i === todayIdx ? 5 : 4}
                  className={i === todayIdx ? 'dash-trend-dot dash-trend-dot--today' : 'dash-trend-dot'}
                />
              </g>
            ))}
          </svg>
        </div>
        <ul className="dash-trend-labels dash-trend-labels--compact">
          {visible.map((p, i) => (
            <li key={p.date} className={i === todayIdx ? 'is-today' : ''}>
              <span className="dash-trend-day">{p.label}</span>
              <span className={`dash-trend-amt tabular-nums ${p.revenue > 0 ? 'has-value' : ''}`}>
                {inr(p.revenue)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function HourlyActivityChart({ points }: { points: HourlyPoint[] }) {
  const maxBookings = Math.max(...points.map((p) => p.bookings), 1);
  const peak = [...points].sort((a, b) => b.bookings - a.bookings)[0];

  return (
    <Card className="p-5 dash-chart-card">
      <CardHeader
        title="Today's flow"
        subtitle={
          peak && peak.bookings > 0
            ? `Busiest around ${peak.label} · ${peak.bookings} booked`
            : 'Bookings by hour (9am–9pm)'
        }
      />
      <div className="dash-hour-chart" role="img" aria-label="Hourly bookings chart">
        {points.map((p) => {
          const hPct = Math.round((p.bookings / maxBookings) * 100);
          const barH = p.bookings > 0 ? Math.max(8, hPct) : 4;
          return (
            <div key={p.hour} className="dash-hour-col" title={`${p.label}: ${p.bookings} bookings, ${inr(p.revenue)}`}>
              <MotionBar style={{ height: `${barH}%` }} active={p.bookings > 0} />
              <span className="dash-hour-rev tabular-nums">{p.revenue > 0 ? inr(p.revenue) : '·'}</span>
              <span className="dash-hour-label">{p.label}</span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function MotionBar({ style, active }: { style: CSSProperties; active: boolean }) {
  return (
    <div
      className={`dash-hour-bar ${active ? 'dash-hour-bar--on' : ''}`}
      style={style}
    />
  );
}

export function StatusDonutChart({ slices }: { slices: StatusSlice[] }) {
  const total = slices.reduce((s, x) => s + x.count, 0) || 1;
  let cumulative = 0;
  const gradientStops = slices
    .map((s) => {
      const pct = (s.count / total) * 100;
      const start = cumulative;
      cumulative += pct;
      return `${statusColor(s.status)} ${start}% ${cumulative}%`;
    })
    .join(', ');

  return (
    <Card className="p-5 dash-chart-card">
      <CardHeader title="Visit status" subtitle={`${total} appointment${total === 1 ? '' : 's'} today`} />
      <div className="dash-donut-layout">
        <div
          className="dash-donut"
          style={{ background: slices.length ? `conic-gradient(${gradientStops})` : 'var(--bar-track)' }}
          aria-hidden
        >
          <div className="dash-donut-hole">
            <span className="dash-donut-total tabular-nums">{total}</span>
            <span className="text-[10px] text-muted uppercase tracking-wide">today</span>
          </div>
        </div>
        <ul className="dash-donut-legend">
          {slices.length === 0 ? (
            <li className="text-[13px] text-muted">No appointments yet today.</li>
          ) : (
            slices.map((s) => (
              <li key={s.status}>
                <span className="dash-donut-swatch" style={{ background: statusColor(s.status) }} />
                <span className="flex-1 text-[13px] text-ink">{statusLabel(s.status)}</span>
                <span className="text-[13px] font-semibold tabular-nums">{s.count}</span>
                <span className="text-[11px] text-muted tabular-nums w-9 text-right">
                  {Math.round((s.count / total) * 100)}%
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
    </Card>
  );
}

export function TopServicesChart({ rows }: { rows: TopServiceRow[] }) {
  const maxRev = Math.max(...rows.map((r) => r.revenue), 1);

  return (
    <Card className="p-5 dash-chart-card">
      <CardHeader title="Top services" subtitle="Today" />
      <ul className="dash-service-chart">
        {rows.length === 0 ? (
          <li className="text-[13px] text-muted py-6 text-center">Complete visits to see service mix.</li>
        ) : (
          rows.map((r) => {
            const pct = (r.revenue / maxRev) * 100;
            return (
              <li key={r.name} className="dash-service-row">
                <div className="dash-service-head">
                  <span className="font-semibold text-ink text-[13px] truncate">{r.name}</span>
                  <span className="text-[12px] text-muted shrink-0">{r.count}×</span>
                </div>
                <div className="dash-bar dash-service-bar">
                  <span
                    style={{
                      width: `${Math.max(pct, 6)}%`,
                      background: 'linear-gradient(90deg, var(--sky-2), var(--chart-line, var(--sky)))',
                    }}
                  />
                </div>
                <span className="text-[12.5px] font-semibold tabular-nums text-ink">{inr(r.revenue)}</span>
              </li>
            );
          })
        )}
      </ul>
    </Card>
  );
}