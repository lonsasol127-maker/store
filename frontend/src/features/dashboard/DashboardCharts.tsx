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
  IN_PROGRESS: { label: 'In chair', color: '#7B5CFF' },
  COMPLETED: { label: 'Completed', color: '#10B981' },
  SCHEDULED: { label: 'Scheduled', color: '#3598CB' },
  NO_SHOW: { label: 'No-show', color: '#F59E7A' },
  CANCELLED: { label: 'Cancelled', color: '#64748B' },
};

function statusLabel(status: string) {
  return STATUS_META[status]?.label ?? status.replace(/_/g, ' ').toLowerCase();
}

function statusColor(status: string) {
  return STATUS_META[status]?.color ?? '#3598CB';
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

export function RevenueTrendChart({
  points,
  branchName,
}: {
  points: RevenueTrendPoint[];
  branchName?: string;
}) {
  const fillId = useId().replace(/:/g, '');
  const glowId = `${fillId}-glow`;
  const [range, setRange] = useState<RevenueRange>('7d');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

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

  const vbW = 500;
  const vbH = 200;
  const pad = { l: 0, r: 0, t: 10, b: 2 };
  const plotW = vbW;
  const plotH = vbH - pad.t - pad.b;
  const n = visible.length;

  const coords = visible.map((p, i) => {
    const x = n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW;
    const y = pad.t + plotH - (p.revenue / yMax) * plotH;
    return { x, y, ...p };
  });

  const compareCoords = visible.map((p, i) => {
    const scaled =
      maxBook > 0 && maxRev > 0 ? (p.bookings / maxBook) * (maxRev * 0.88) : 0;
    const x = n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW;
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

  const yTicks = [yMax, yMax * 0.75, yMax * 0.5, yMax * 0.25, 0].map((v) => Math.round(v));
  const activePt = hoverIdx !== null ? coords[hoverIdx] : null;
  const xStepIndices = useMemo(() => {
    if (visible.length <= 8) return visible.map((_, i) => i);
    const step = Math.ceil(visible.length / 7);
    return visible.map((_, i) => i).filter((i) => i % step === 0 || i === visible.length - 1);
  }, [visible]);

  return (
    <Card padding={false} className="p-6 dash-chart-card h-full flex flex-col justify-between">
      <div className="card-h flex-wrap gap-3">
        <div>
          <div className="card-t">Revenue</div>
          <div className="card-s">Net of GST{branchName ? ` · ${branchName}` : ''}</div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="font-display font-extrabold text-[20px] leading-tight text-ink tabular-nums">
              <AnimatedNumber value={totalRev} format={(n) => inr(Math.round(n))} />
            </div>
            <div className={`text-[11px] font-semibold ${changeUp ? 'text-emerald-600' : 'text-hot'}`}>
              {changeUp ? '+' : ''}
              {changePct}% vs prior days
            </div>
          </div>
          <div className="tabs" role="tablist" aria-label="Revenue range">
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
      </div>

      <div className="flex gap-3 mt-1">
        <div className="flex flex-col justify-between text-right text-[11px] text-muted tabular-nums pb-7 pt-1 shrink-0 min-w-[38px]">
          {yTicks.map((tick) => (
            <span key={tick}>{shortInr(tick)}</span>
          ))}
        </div>

        <div className="flex-1 min-w-0 flex flex-col">
          <div
            className="relative h-[220px] w-full"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <svg
              className="w-full h-full overflow-visible block"
              viewBox={`0 0 ${vbW} ${vbH}`}
              preserveAspectRatio="none"
              role="img"
              aria-label="Revenue trend chart"
            >
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(53, 152, 203, 0.32)" />
                  <stop offset="100%" stopColor="rgba(53, 152, 203, 0)" />
                </linearGradient>
                <filter id={glowId} x="-10%" y="-20%" width="120%" height="150%">
                  <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#3598CB" floodOpacity="0.45" />
                </filter>
              </defs>

              {yTicks.map((tick) => {
                const y = pad.t + plotH - (tick / yMax) * plotH;
                return (
                  <line
                    key={tick}
                    x1={0}
                    y1={y}
                    x2={vbW}
                    y2={y}
                    stroke="var(--line)"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}

              {areaD ? <path d={areaD} fill={`url(#${fillId})`} /> : null}
              {compareD && maxBook > 0 ? (
                <path
                  d={compareD}
                  fill="none"
                  stroke="rgba(209, 48, 149, 0.45)"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null}
              {lineD ? (
                <path
                  d={lineD}
                  fill="none"
                  stroke="#3598CB"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  filter={`url(#${glowId})`}
                />
              ) : null}
            </svg>

            <div className="absolute inset-0 flex">
              {coords.map((c, i) => (
                <div
                  key={c.date}
                  className="flex-1 h-full cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(i)}
                />
              ))}
            </div>

            {activePt ? (
              <>
                <div
                  className="absolute top-[10px] bottom-[2px] w-px pointer-events-none"
                  style={{
                    left: `${(activePt.x / vbW) * 100}%`,
                    borderLeft: '1px dashed rgba(53, 152, 203, 0.45)',
                  }}
                />
                <div
                  className="absolute w-3 h-3 rounded-full bg-white pointer-events-none -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${(activePt.x / vbW) * 100}%`,
                    top: `${(activePt.y / vbH) * 100}%`,
                    border: '3px solid #3598CB',
                    boxShadow: '0 0 12px rgba(53, 152, 203, 0.7)',
                  }}
                />
                <div
                  className="absolute z-10 pointer-events-none px-3 py-2 rounded-[10px] text-white whitespace-nowrap -translate-y-full -mt-2.5"
                  style={{
                    left: `${Math.max(8, Math.min((activePt.x / vbW) * 100, 82))}%`,
                    top: `${Math.max(22, (activePt.y / vbH) * 100)}%`,
                    transform: 'translate(-50%, -100%)',
                    background: 'rgba(22, 14, 22, 0.94)',
                    border: '1px solid rgba(53, 152, 203, 0.45)',
                    boxShadow: '0 12px 30px -10px rgba(0, 0, 0, 0.45)',
                  }}
                >
                  <div className="text-[11px] font-semibold leading-tight">{activePt.label}</div>
                  <div className="text-[11.5px] font-bold text-[#8fd3f7] mt-0.5 tabular-nums">
                    {inr(activePt.revenue)} · {activePt.bookings} bk
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <div className="flex justify-between items-center pt-2 text-[11px] text-muted tabular-nums">
            {xStepIndices.map((idx) => {
              const p = visible[idx];
              const isToday = idx === todayIdx;
              const isHovered = idx === hoverIdx;
              return (
                <span
                  key={p.date}
                  className={isToday || isHovered ? 'font-semibold text-sky2' : undefined}
                >
                  {p.label}
                </span>
              );
            })}
          </div>
        </div>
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