import { useId } from 'react';

type Props = {
  values: number[];
  color?: string;
  /** Second tone for layered waves (bookings KPI) */
  colorAlt?: string;
  /** bars | area | waves | line */
  variant?: 'bars' | 'area' | 'waves' | 'line';
  className?: string;
};

function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const mx = (prev.x + cur.x) / 2;
    d += ` C ${mx} ${prev.y}, ${mx} ${cur.y}, ${cur.x} ${cur.y}`;
  }
  return d;
}

export function KpiSparkline({
  values,
  color = '#3598CB',
  colorAlt = '#D13095',
  variant = 'bars',
  className = '',
}: Props) {
  if (values.length === 0) return null;

  const max = Math.max(...values, 1);

  if (variant === 'bars') {
    return (
      <div
        className={`kpi-spark-bars ${className}`.trim()}
        role="img"
        aria-label="Seven day trend"
      >
        {values.map((v, i) => {
          const h = v > 0 ? Math.max(18, Math.round((v / max) * 100)) : 0;
          const isToday = i === values.length - 1;
          return (
            <div key={i} className="kpi-spark-bar-col">
              <span
                className={[
                  'kpi-spark-bar',
                  isToday ? 'is-today' : '',
                  v === 0 ? 'is-empty' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={
                  v > 0
                    ? {
                        height: `${h}%`,
                        background: color,
                        opacity: isToday ? 1 : 0.4,
                      }
                    : undefined
                }
              />
            </div>
          );
        })}
      </div>
    );
  }

  const gradId = useId().replace(/:/g, '');
  const gradId2 = `${gradId}-b`;
  const w = 120;
  const h = 36;
  const pad = { t: 4, b: 4, l: 0, r: 0 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;
  const n = values.length;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = maxVal - minVal || 1;

  const pts = values.map((v, i) => {
    const x = pad.l + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
    const y = maxVal === 0 ? h - pad.b : h - pad.b - ((v - minVal) / span) * plotH;
    return { x, y, v };
  });

  const lineD = smoothPath(pts);
  const baseY = pad.t + plotH;
  const areaD = `${lineD} L ${w} ${h} L 0 ${h} Z`;

  if (variant === 'line') {
    return (
      <svg
        className={`kpi-sparkline kpi-sparkline--line ${className}`.trim()}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          d={lineD}
          fill="none"
          stroke={color}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={i === pts.length - 1 ? 3.5 : 2.5}
            fill={i === pts.length - 1 ? color : 'transparent'}
            stroke={color}
            strokeWidth="1.5"
          />
        ))}
      </svg>
    );
  }

  if (variant === 'waves') {
    const ptsAlt = values.map((v, i) => {
      const scaled = v * 0.78;
      const x = pad.l + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
      const y = pad.t + plotH - (scaled / max) * plotH;
      return { x, y };
    });
    const lineAlt = smoothPath(ptsAlt);
    const areaAlt = `${lineAlt} L ${ptsAlt[ptsAlt.length - 1].x} ${baseY} L ${ptsAlt[0].x} ${baseY} Z`;

    return (
      <svg
        className={`kpi-sparkline kpi-sparkline--waves ${className}`.trim()}
        viewBox={`0 0 ${w} ${h}`}
        preserveAspectRatio="none"
        aria-hidden
      >
        <defs>
          <linearGradient id={gradId2} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colorAlt} stopOpacity="0.35" />
            <stop offset="100%" stopColor={colorAlt} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.4" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaAlt} fill={`url(#${gradId2})`} />
        <path d={areaD} fill={`url(#${gradId})`} />
        <path d={lineAlt} fill="none" stroke={colorAlt} strokeWidth="1.5" strokeOpacity="0.55" vectorEffect="non-scaling-stroke" />
        <path d={lineD} fill="none" stroke={color} strokeWidth="2.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    );
  }

  return (
    <svg
      className={`kpi-sparkline kpi-sparkline--area overflow-visible ${className}`.trim()}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path
        d={lineD}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        style={{ filter: `drop-shadow(0 2px 5px ${color})` }}
      />
    </svg>
  );
}