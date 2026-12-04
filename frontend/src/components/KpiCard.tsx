import { AnimatedNumber } from '@/components/AnimatedNumber';
import { KpiSparkline } from '@/components/KpiSparkline';
import { kpiAccentAltFor, kpiSparkVariant, type KpiTint } from '@/lib/kpiTints';
import { useTheme } from '@/context/ThemeContext';
import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';

type Props = {
  label: string;
  value: string;
  /** Numeric value to smoothly animate to via AnimatedNumber */
  numericValue?: number;
  formatValue?: (n: number) => string;
  sub?: string;
  icon: LucideIcon;
  color: string;
  delta?: string;
  good?: boolean;
  /** Pastel tint (reference dashboard KPI row) */
  tint?: KpiTint;
  /** Last 7 days — simple strip at bottom of card */
  sparkline?: number[];
};

function kpiTintClass(tint?: KpiTint) {
  if (!tint) return '';
  if (tint === 'noShow') return 'kpi--tint-noshow';
  return `kpi--tint-${tint}`;
}

export function KpiCard({
  label,
  value,
  numericValue,
  formatValue,
  sub,
  icon: Icon,
  color,
  delta,
  good,
  tint,
  sparkline,
}: Props) {
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';
  const hasTrend = Boolean(sparkline?.length);
  const refLayout = Boolean(tint && hasTrend);
  const sparkVariant = tint ? kpiSparkVariant(tint) : 'bars';
  const colorAlt = tint ? kpiAccentAltFor(tint, isDark) : undefined;
  const renderedValue =
    numericValue !== undefined ? <AnimatedNumber value={numericValue} format={formatValue} /> : value;

  return (
    <div
      className={`card kpi relative overflow-hidden ${kpiTintClass(tint)} ${
        refLayout ? 'kpi-html-card' : hasTrend ? 'kpi--with-trend' : 'kpi--compact'
      }`.trim()}
      style={{ '--c': color } as React.CSSProperties}
    >
      <div className="kpi-glow" />
      {refLayout ? (
        <>
          <div className="kpi-html-top">
            <div className="kpi-html-ic">
              <Icon size={17} strokeWidth={1.9} />
            </div>
            {delta ? (
              <span className={`delta ${good !== false ? 'good' : 'bad'}`}>
                {good === false ? <TrendingDown size={13} /> : <TrendingUp size={13} />}
                {delta}
              </span>
            ) : null}
          </div>
          <div className="kpi-html-label">{label}</div>
          <div className="kpi-html-mid">
            <div className="kpi-html-value">{renderedValue}</div>
            <div className="kpi-html-spark" aria-hidden>
              <KpiSparkline
                values={sparkline!}
                color={color}
                colorAlt={colorAlt}
                variant={sparkVariant}
              />
            </div>
          </div>
          {sub ? <div className="kpi-html-sub">{sub}</div> : null}
        </>
      ) : (
        <>
          <div className="relative kpi-top flex items-start gap-3">
            <div className="kpi-ic shrink-0">
              <Icon size={18} strokeWidth={1.9} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[12.5px] font-medium kpi-label">{label}</div>
                {delta ? (
                  <span className={`delta shrink-0 ${good !== false ? 'good' : 'bad'}`}>{delta}</span>
                ) : null}
              </div>
              <div className="kpi-value text-[29px] leading-none font-extrabold tracking-tight tabular-nums mt-1">
                {renderedValue}
              </div>
              {sub ? <div className="text-[11.5px] kpi-sub mt-1">{sub}</div> : null}
            </div>
          </div>
          {hasTrend ? (
            <div className="kpi-spark-foot">
              <span className="kpi-spark-caption">Last 7 days</span>
              <KpiSparkline values={sparkline!} color={color} variant="bars" />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}