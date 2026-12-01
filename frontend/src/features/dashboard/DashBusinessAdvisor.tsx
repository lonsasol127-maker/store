import { Card } from '@/components/Card';
import { CardHeader } from '@/components/CardHeader';
import { Link } from 'react-router-dom';
import type { HourlyPoint } from '@/features/dashboard/DashboardCharts';
import { ArrowRight, ArrowUpRight, CalendarClock, Sparkles, UserRound } from 'lucide-react';

type Props = {
  noShowRate: number;
  newCustomers: number;
  hourly: HourlyPoint[];
};

function quietSlotInsight(hourly: HourlyPoint[]) {
  const mid = hourly.filter((h) => h.hour >= 11 && h.hour <= 16);
  if (mid.length === 0) return null;
  const sorted = [...mid].sort((a, b) => a.bookings - b.bookings);
  const quiet = sorted[0];
  if (!quiet || quiet.bookings > 2) return null;
  return `${quiet.label} is often open — good for walk-ins`;
}

export function DashBusinessAdvisor({ noShowRate, newCustomers, hourly }: Props) {
  const quiet = quietSlotInsight(hourly);

  const items: {
    tone: 'rose' | 'amber' | 'teal';
    title: string;
    body: string;
    ctaLabel: string;
    to: string;
    icon: typeof Sparkles;
  }[] = [];

  if (noShowRate >= 8) {
    items.push({
      tone: 'rose',
      title: 'Tighten no-show follow-up',
      body: `No-show rate is ${noShowRate}% today — send WhatsApp reminders for tomorrow's holds.`,
      ctaLabel: 'Send reminders',
      to: '/marketing',
      icon: UserRound,
    });
  }

  if (quiet) {
    items.push({
      tone: 'amber',
      title: 'Fill a soft hour',
      body: quiet,
      ctaLabel: 'Book walk-in',
      to: '/calendar?book=1',
      icon: CalendarClock,
    });
  }

  if (newCustomers > 0) {
    items.push({
      tone: 'teal',
      title: 'Welcome new guests',
      body: `${newCustomers} new customer${newCustomers === 1 ? '' : 's'} today — follow up on WhatsApp or review profiles.`,
      ctaLabel: 'View customers',
      to: '/customers',
      icon: Sparkles,
    });
  }

  if (items.length === 0) {
    items.push({
      tone: 'teal',
      title: 'Operations look healthy',
      body: 'Keep chairs full by sending a win-back offer to guests who have not visited in 60+ days.',
      ctaLabel: 'Open Marketing',
      to: '/marketing',
      icon: Sparkles,
    });
  }

  return (
    <Card className="p-5 dash-advisor-card h-full flex flex-col justify-between gap-3">
      <div>
        <CardHeader
          title="Business advisor"
          subtitle="Actionable next steps"
          action={
            <Link to="/ai" className="icon-btn" aria-label="AI Studio">
              <ArrowUpRight size={16} />
            </Link>
          }
        />
        <ul className="dash-advisor-list">
          {items.slice(0, 3).map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className={`dash-advisor-item dash-advisor-item--${item.tone}`}>
                <span className={`dash-advisor-badge dash-advisor-badge--${item.tone}`}>
                  <Icon size={14} strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="dash-advisor-title">{item.title}</div>
                  <p className="dash-advisor-body">{item.body}</p>
                  <Link
                    to={item.to}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-sky2 mt-1.5 hover:underline no-underline"
                  >
                    {item.ctaLabel}
                    <ArrowRight size={12} />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}
