import { Card } from '@/components/Card';
import { CardHeader } from '@/components/CardHeader';
import { Link } from 'react-router-dom';
import type { HourlyPoint } from '@/features/dashboard/DashboardCharts';
import { ArrowUpRight, CalendarClock, Sparkles, UserRound } from 'lucide-react';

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

  const items: { tone: 'rose' | 'amber' | 'teal'; title: string; body: string; icon: typeof Sparkles }[] = [];

  if (noShowRate >= 8) {
    items.push({
      tone: 'rose',
      title: 'Tighten no-show follow-up',
      body: `No-show rate is ${noShowRate}% today — send reminders for tomorrow’s holds.`,
      icon: UserRound,
    });
  }

  if (quiet) {
    items.push({
      tone: 'amber',
      title: 'Fill a soft hour',
      body: quiet,
      icon: CalendarClock,
    });
  }

  if (newCustomers > 0) {
    items.push({
      tone: 'teal',
      title: 'Welcome new guests',
      body: `${newCustomers} new customer${newCustomers === 1 ? '' : 's'} today — add them to your nurture list.`,
      icon: Sparkles,
    });
  }

  if (items.length === 0) {
    items.push({
      tone: 'teal',
      title: 'You’re on track',
      body: 'Bookings look healthy. Open AI Studio for campaign ideas.',
      icon: Sparkles,
    });
  }

  return (
    <Card className="p-5 dash-advisor-card h-full">
      <CardHeader
        title="Business advisor"
        subtitle="Quick wins"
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
              <div className="min-w-0">
                <div className="dash-advisor-title">{item.title}</div>
                <p className="dash-advisor-body">{item.body}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}