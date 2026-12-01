import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { useTenant } from '@/context/TenantContext';
import { useFetch } from '@/hooks/useFetch';
import { Inbox, Megaphone, MessageCircle, Star } from 'lucide-react';
import { invalidateApiCache } from '@/lib/api';
import { useCallback, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MarketingWhatsAppPanel, type MarketingWaStatus } from './MarketingWhatsAppPanel';

type Camp = {
  id: string;
  channel: string;
  audience: string;
  status: string;
  reach: number;
  sentAt: string;
  templateName?: string | null;
};

type MarketingPayload = {
  campaigns: Camp[];
  stats: {
    totalCampaigns: number;
    whatsappCampaigns: number;
    whatsappReady: boolean;
  };
  templates: {
    appointmentConfirmed?: string;
    appointmentReminder: string;
    marketing: string;
    utility?: string;
  };
  reviews: { name: string; stars: number; text: string; source: string; when: string }[];
};

const EMPTY_WA: MarketingWaStatus = {
  configured: false,
  dryRun: true,
  phoneNumberId: null,
  defaultLanguage: 'en',
  templates: {
    appointmentConfirmed: 'appointment_confirmed',
    appointmentReminder: 'appointment_reminder',
    marketing: 'salon_marketing',
  },
  recentMessages: [],
};

export function MarketingPage() {
  const { ready, orgName, branches } = useTenant();
  const branchLabel = branches[0]?.name ?? orgName ?? 'Your salon';
  const [waRefresh, setWaRefresh] = useState(0);

  const marketing = useFetch<MarketingPayload>(ready ? 'marketing' : '', [ready, waRefresh]);
  const whatsapp = useFetch<MarketingWaStatus>(ready ? 'whatsapp/status' : '', [ready, waRefresh]);

  const refreshAll = useCallback(() => {
    invalidateApiCache();
    setWaRefresh((n) => n + 1);
  }, []);

  const loading = marketing.loading || whatsapp.loading;
  if (loading) return <PageLoading label="Loading marketing…" />;
  if (marketing.error || !marketing.data) {
    return <PageError>Could not load marketing.</PageError>;
  }

  const data = marketing.data;
  const wa = whatsapp.data ?? EMPTY_WA;

  const subtitle = data.stats.whatsappReady
    ? `WhatsApp connected · ${branchLabel}`
    : `Win-back, reminders & broadcasts · ${branchLabel}`;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Marketing"
        subtitle={subtitle}
        actions={
          <>
            <Link to="/inbox" className="btn-ghost !h-9 text-sm gap-1.5">
              <Inbox size={16} />
              WhatsApp Inbox
            </Link>
          </>
        }
      />

      <MarketingStatsRow stats={data.stats} templates={data.templates} />

      <MarketingWhatsAppPanel whatsapp={wa} onRefresh={refreshAll} />

      <div className="grid lg:grid-cols-2 gap-4">
        <MarketingCampaignsCard campaigns={data.campaigns} />
        <MarketingReviewsCard reviews={data.reviews} />
      </div>
    </div>
  );
}

function MarketingStatsRow({
  stats,
  templates,
}: {
  stats: MarketingPayload['stats'];
  templates: MarketingPayload['templates'];
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <StatTile
        icon={<Megaphone size={18} className="text-sky2" />}
        label="Campaigns"
        value={String(stats.totalCampaigns)}
        hint={`${stats.whatsappCampaigns} on WhatsApp`}
      />
      <StatTile
        icon={<MessageCircle size={18} className="text-emerald-600" />}
        label="WhatsApp"
        value={stats.whatsappReady ? 'Connected' : 'Setup'}
        hint={stats.whatsappReady ? 'Ready to send' : 'Open setup below'}
        accent={stats.whatsappReady}
      />
      <StatTile
        icon={<MessageCircle size={18} className="text-violet-600" />}
        label="Marketing template"
        value={templates.marketing}
        hint="Promo & book slot"
        mono
      />
      <StatTile
        icon={<MessageCircle size={18} className="text-muted" />}
        label="Booking & reminder"
        value={templates.appointmentConfirmed || 'appointment_confirmed'}
        hint={templates.appointmentReminder || 'appointment_reminder'}
        mono
      />
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  hint,
  accent,
  mono,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
  mono?: boolean;
}) {
  return (
    <Card className="p-4 flex gap-3 items-start">
      <div className="shrink-0 mt-0.5">{icon}</div>
      <div className="min-w-0">
        <div className="text-[11px] font-medium text-muted uppercase tracking-wide">{label}</div>
        <div
          className={`text-[15px] font-bold text-ink mt-0.5 truncate ${mono ? 'font-mono text-[12px]' : ''} ${accent ? 'text-emerald-800' : ''}`}
        >
          {value}
        </div>
        <div className="text-[11px] text-muted mt-0.5">{hint}</div>
      </div>
    </Card>
  );
}

function MarketingCampaignsCard({ campaigns }: { campaigns: Camp[] }) {
  const whatsapp = campaigns.filter((c) => c.channel === 'WhatsApp');

  return (
    <Card className="p-5">
      <h2 className="font-semibold text-ink text-[15px] mb-1">Campaign history</h2>
      <p className="text-[12px] text-muted mb-4">Broadcasts and reminders sent from this salon.</p>
      {campaigns.length === 0 ? (
        <div className="panel-inset text-center py-8 text-[13px] text-muted">
          No campaigns yet. Send a test or broadcast above to create your first row.
        </div>
      ) : (
        <ul className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
          {campaigns.map((c) => (
            <li key={c.id} className="panel-inset text-sm">
              <div className="flex justify-between items-start gap-2 font-semibold text-ink">
                <span className="flex items-center gap-1.5">
                  {c.channel === 'WhatsApp' ? (
                    <MessageCircle size={14} className="text-sky2 shrink-0" />
                  ) : null}
                  {c.channel}
                </span>
                <span className="chip-status shrink-0">{c.status}</span>
              </div>
              <p className="text-secondary mt-1">{c.audience}</p>
              {c.templateName ? (
                <p className="text-[11px] text-muted mt-0.5 font-mono">Template: {c.templateName}</p>
              ) : null}
              <p className="text-xs text-muted mt-1">
                Reach {c.reach.toLocaleString('en-IN')} · {c.sentAt}
              </p>
            </li>
          ))}
        </ul>
      )}
      {whatsapp.length > 0 ? (
        <p className="text-[11px] text-muted mt-3 border-t border-line pt-3">
          {whatsapp.length} WhatsApp campaign{whatsapp.length === 1 ? '' : 's'} on record.
        </p>
      ) : null}
    </Card>
  );
}

function MarketingReviewsCard({
  reviews,
}: {
  reviews: { name: string; stars: number; text: string; source: string; when: string }[];
}) {
  return (
    <Card className="p-5">
      <h2 className="font-semibold text-ink text-[15px] mb-1 flex items-center gap-2">
        <Star size={16} className="text-amber-400" />
        Guest reviews
      </h2>
      <p className="text-[12px] text-muted mb-4">Salon and visit reviews from your Smart Link app.</p>
      {reviews.length === 0 ? (
        <div className="panel-inset text-center py-8 px-4 text-[13px] text-secondary leading-relaxed">
          Reviews from guests will show here after they rate a visit in the{' '}
          <Link to="/smart-link" className="text-sky2 font-semibold">
            Smart Link
          </Link>
          .
        </div>
      ) : (
        <ul className="space-y-3 text-sm max-h-[340px] overflow-y-auto">
          {reviews.map((r) => (
            <li key={r.name + r.when} className="panel-inset">
              <div className="flex justify-between text-ink">
                <span className="font-semibold">{r.name}</span>
                <span className="text-amber-400">{'★'.repeat(r.stars)}</span>
              </div>
              <p className="text-secondary mt-0.5">{r.text}</p>
              <p className="text-xs text-muted">
                {r.source} · {r.when}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}