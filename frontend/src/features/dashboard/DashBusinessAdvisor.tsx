import { Card } from '@/components/Card';
import { inr } from '@/lib/format';
import { useTenant } from '@/context/TenantContext';
import { ROUTE_PERMISSIONS } from '@/lib/routeAccess';
import { canAccessPath } from '@lon-crm/shared';
import { Link } from 'react-router-dom';
import type { HourlyPoint } from '@/features/dashboard/DashboardCharts';
import { ArrowRight, CalendarClock, SendHorizontal, ShieldCheck, Sparkles, UserRoundX } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type Props = {
  noShowRate: number;
  newCustomers: number;
  revenueToday?: number;
  bookingsToday?: number;
  branchName?: string;
  hourly: HourlyPoint[];
};

function quietSlotInsight(hourly: HourlyPoint[]) {
  const mid = hourly.filter((h) => h.hour >= 11 && h.hour <= 16);
  if (mid.length === 0) return null;
  const sorted = [...mid].sort((a, b) => a.bookings - b.bookings);
  const quiet = sorted[0];
  if (!quiet || quiet.bookings > 2) return null;
  return `${quiet.label} is often open — happy-hour offers fill idle chairs fast.`;
}

function answerAdvisorQuestion(
  q: string,
  {
    noShowRate,
    newCustomers,
    revenueToday = 0,
    bookingsToday = 0,
    branchName = 'this branch',
    hourly,
  }: Props,
): string {
  const s = q.toLowerCase();
  if (/no.?show|cancel|miss/.test(s)) {
    return `No-show rate today at ${branchName} is ${noShowRate}%. Requiring a ₹200 UPI booking deposit and automated WhatsApp reminders 2 hours prior keeps no-shows below 3%.`;
  }
  if (/revenue|sales|money|earn|income/.test(s)) {
    const quiet = quietSlotInsight(hourly);
    return `Today's revenue is ${inr(revenueToday)} across ${bookingsToday} bookings.${quiet ? ' ' + quiet : ' Focus on combo add-ons like Hair Spa or Olaplex to lift ticket size.'}`;
  }
  if (/customer|repeat|lapsed|new/.test(s)) {
    return `${newCustomers} new customer${newCustomers === 1 ? '' : 's'} visited today. Send a day-2 WhatsApp thank-you with a 15% rebook offer within 21 days to maximize repeat visits.`;
  }
  if (/slot|hour|busy|quiet|walk.?in/.test(s)) {
    return quietSlotInsight(hourly) ?? 'Peak hours are filling steadily; keep 1 walk-in chair free around 5–7 PM.';
  }
  return `Today's live pulse at ${branchName}: ${inr(revenueToday)} billed across ${bookingsToday} bookings, ${noShowRate}% no-shows, and ${newCustomers} new customer${newCustomers === 1 ? '' : 's'}.`;
}

export function DashBusinessAdvisor(props: Props) {
  const { noShowRate, newCustomers, branchName = 'today', hourly } = props;
  const tenant = useTenant();
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState<{ q: string; a: string } | null>(null);

  const canRoute = (to: string) =>
    !tenant.role || canAccessPath(tenant.role, to.split('?')[0], tenant.staffAccess, ROUTE_PERMISSIONS);

  const quiet = quietSlotInsight(hourly);
  const items: {
    title: string;
    body: string;
    impact: string;
    ctaLabel: string;
    to: string;
    icon: typeof Sparkles;
  }[] = [];

  if (noShowRate >= 8) {
    items.push({
      title: 'Tighten no-show follow-up',
      body: `No-show rate is ${noShowRate}% today — request a ₹200 UPI deposit or send WhatsApp reminders.`,
      impact: '−38% no-shows',
      ctaLabel: 'Open calendar',
      to: '/calendar',
      icon: ShieldCheck,
    });
  } else {
    items.push({
      title: 'Win back 60+ day lapsed guests',
      body: 'Send a personalised Hair Spa or Keratin WhatsApp offer to regulars who have not visited recently.',
      impact: '+Repeat visits',
      ctaLabel: 'Launch campaign',
      to: canRoute('/marketing') ? '/marketing' : '/customers',
      icon: UserRoundX,
    });
  }

  if (quiet) {
    items.push({
      title: 'Fill a soft afternoon hour',
      body: quiet,
      impact: '+Idle chairs',
      ctaLabel: 'Book walk-in',
      to: '/calendar?book=1',
      icon: CalendarClock,
    });
  }

  if (newCustomers > 0) {
    items.push({
      title: 'Convert today’s new guests',
      body: `${newCustomers} new customer${newCustomers === 1 ? '' : 's'} today — follow up on WhatsApp with a rebook offer.`,
      impact: `+${newCustomers} new`,
      ctaLabel: 'View customers',
      to: canRoute('/customers') ? '/customers' : '/calendar',
      icon: Sparkles,
    });
  }

  function handleAsk(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setReply({ q, a: answerAdvisorQuestion(q, props) });
    setQuestion('');
  }

  return (
    <Card variant="ai" padding={false} className="p-6 flex flex-col h-full">
      <div className="advisor-head">
        <div className="ai-orb" />
        <div className="flex-1 min-w-0">
          <div className="advisor-kicker">AI Business Advisor</div>
          <div className="advisor-title">
            {items.length} moves to boost {branchName}
          </div>
        </div>
        <span className="chip advisor-live-chip">
          <span className="live-dot pink" style={{ width: 6, height: 6 }} />
          Live
        </span>
      </div>

      <div className="advisor-list">
        {items.slice(0, 3).map((item) => {
          const Icon = item.icon;
          const dest = canRoute(item.to) ? item.to : '/calendar';
          return (
            <div key={item.title} className="ai-insight">
              <div className="advisor-insight-row">
                <div className="advisor-insight-ic">
                  <Icon size={15} strokeWidth={2} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="advisor-insight-top">
                    <div className="advisor-insight-title truncate">{item.title}</div>
                    <span className="advisor-insight-impact">{item.impact}</span>
                  </div>
                  <div className="advisor-insight-text">{item.body}</div>
                  <Link to={dest} className="advisor-insight-cta no-underline">
                    {item.ctaLabel}
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {reply ? (
        <div className="ai-insight mt-3">
          <div className="text-[11.5px] font-semibold text-muted mb-1">
            You asked: “{reply.q}”
          </div>
          <div className="text-[12.5px] leading-relaxed text-ink">{reply.a}</div>
        </div>
      ) : null}

      <form onSubmit={handleAsk} className="advisor-ask-bar">
        <input
          type="text"
          className="inp !h-10"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder='Ask anything — "why are no-shows up?"'
        />
        <button type="submit" className="btn-ai !h-10 !px-3.5 shrink-0" aria-label="Ask AI advisor">
          <SendHorizontal size={16} />
        </button>
      </form>
    </Card>
  );
}
