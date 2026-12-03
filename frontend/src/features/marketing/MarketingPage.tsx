import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { useTenant } from '@/context/TenantContext';
import { WhatsAppMetaSetupModal } from '@/features/whatsapp-inbox/WhatsAppMetaSetupModal';
import { useFetch } from '@/hooks/useFetch';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { inr } from '@/lib/format';
import { Inbox, LayoutGrid, MessageCircle, RefreshCw, RotateCcw, Send, Settings2, Star, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MarketingWhatsAppPanel, type MarketingWaStatus } from './MarketingWhatsAppPanel';
import { smartLinkUrl } from './waMarketingPresets';
import { WhatsAppTemplateManager, type TemplatesApiResponse } from './WhatsAppTemplateManager';

type Camp = {
  id: string;
  channel: string;
  audience: string;
  status: string;
  reach: number;
  sentAt: string;
  templateName?: string | null;
};

type ReviewRow = {
  name: string;
  stars: number;
  text: string;
  source: string;
  when: string;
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
  reviews: ReviewRow[];
};

type CustomerSummary = {
  id: string;
  name: string;
  phone: string;
  visits: number;
  spend: number;
  lastVisitDays: number | null;
  branch: string;
  favourite?: string;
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
  const { ready, orgName, orgSlug, branches } = useTenant();
  const orgKey = orgSlug ?? 'default';
  const branchLabel = branches[0]?.name ?? orgName ?? 'Your salon';
  const salonLabel = orgName ?? branchLabel;
  const guestUrl = smartLinkUrl(orgKey);

  const [waRefresh, setWaRefresh] = useState(0);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showMetaSetup, setShowMetaSetup] = useState(false);

  const [tplData, setTplData] = useState<TemplatesApiResponse | null>(null);
  const [tplLoading, setTplLoading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('salon_marketing');
  const [category, setCategory] = useState<'UTILITY' | 'MARKETING'>('MARKETING');

  const [winBackBusyId, setWinBackBusyId] = useState<string | null>(null);
  const [winBackNotice, setWinBackNotice] = useState<string | null>(null);
  const [winBackError, setWinBackError] = useState<string | null>(null);

  const marketing = useFetch<MarketingPayload>(ready ? 'marketing' : '', [ready, waRefresh]);
  const whatsapp = useFetch<MarketingWaStatus>(ready ? 'whatsapp/status' : '', [ready, waRefresh]);
  const inboxSummary = useFetch<{ threadCount: number }>(ready ? 'whatsapp/inbox/summary' : '', [ready, waRefresh]);
  const customersReq = useFetch<{ customers: CustomerSummary[]; total: number }>(
    ready ? 'customers?q=&tier=all' : '',
    [ready, waRefresh],
  );

  const loadTemplates = useCallback(async () => {
    setTplLoading(true);
    const res = await apiFetch('/whatsapp/templates');
    if (res.ok) {
      const json = (await res.json()) as TemplatesApiResponse;
      setTplData(json);
    }
    setTplLoading(false);
  }, []);

  useEffect(() => {
    if (ready) void loadTemplates();
  }, [loadTemplates, orgKey, ready]);

  const refreshAll = useCallback(() => {
    invalidateApiCache();
    setWaRefresh((n) => n + 1);
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    const mkt = tplData?.assigned?.marketing || whatsapp.data?.templates.marketing;
    if (mkt) setSelectedTemplate(mkt);
  }, [tplData?.assigned?.marketing, whatsapp.data?.templates.marketing]);

  const allCustomers = customersReq.data?.customers ?? [];
  const lapsedCustomers = useMemo(
    () =>
      allCustomers
        .filter((c) => c.lastVisitDays != null && c.lastVisitDays >= 60)
        .sort((a, b) => b.spend - a.spend || (b.lastVisitDays ?? 0) - (a.lastVisitDays ?? 0)),
    [allCustomers],
  );
  const vipCount = useMemo(
    () => allCustomers.filter((c) => (c.visits ?? 0) >= 3 || (c.spend ?? 0) >= 5000).length,
    [allCustomers],
  );
  const inboxCount = inboxSummary.data?.threadCount ?? 0;

  function handleSelectTemplate(name: string, forcedCat?: 'UTILITY' | 'MARKETING') {
    setSelectedTemplate(name);
    if (forcedCat) {
      setCategory(forcedCat);
      return;
    }
    const found = tplData?.templates?.find((t) => t.name === name);
    if (found) setCategory(found.category === 'MARKETING' ? 'MARKETING' : 'UTILITY');
  }

  async function sendWinBack(target?: CustomerSummary) {
    setWinBackBusyId(target ? target.id : '__all__');
    setWinBackError(null);
    setWinBackNotice(null);

    const offer = `We miss you at ${salonLabel}! Enjoy 20% off your next visit — book here: ${guestUrl}`;
    const body = target
      ? {
          category: 'MARKETING',
          audience: 'custom',
          templateName: tplData?.assigned?.marketing || selectedTemplate || 'salon_marketing',
          offerText: offer,
          records: [
            ['phone', 'name', 'offer'],
            [target.phone, target.name, offer],
          ],
        }
      : {
          category: 'MARKETING',
          audience: 'lapsed',
          templateName: tplData?.assigned?.marketing || selectedTemplate || 'salon_marketing',
          offerText: offer,
        };

    const res = await apiFetch('/whatsapp/broadcast', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setWinBackBusyId(null);

    if (!res.ok) {
      setWinBackError(json?.error?.message ?? 'Could not send win-back message.');
      return;
    }
    setWinBackNotice(
      target
        ? `Sent win-back WhatsApp to ${target.name}${json.dryRun ? ' (dry run)' : ''}.`
        : `Sent win-back WhatsApp to ${json.sent ?? 0}/${json.total ?? lapsedCustomers.length} lapsed guests${
            json.dryRun ? ' (dry run)' : ''
          }.`,
    );
    invalidateApiCache();
    setWaRefresh((n) => n + 1);
  }

  const loading = marketing.loading || whatsapp.loading;
  if (loading && !marketing.data) return <PageLoading label="Loading marketing…" />;
  if (marketing.error || !marketing.data) {
    return <PageError>Could not load marketing.</PageError>;
  }

  const data = marketing.data;
  const wa = whatsapp.data ?? EMPTY_WA;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Marketing"
        subtitle={`WhatsApp campaigns · reviews · reactivation for ${branchLabel}`}
        actions={
          <>
            <button
              type="button"
              className="btn-ghost !h-9 text-sm gap-1.5"
              onClick={() => void loadTemplates()}
              disabled={tplLoading}
            >
              <RefreshCw size={15} className={tplLoading ? 'animate-spin' : ''} />
              {tplLoading ? 'Syncing…' : 'Sync Meta'}
            </button>
            <button
              type="button"
              className="btn-ghost !h-9 text-sm gap-1.5"
              onClick={() => setShowTemplates(true)}
            >
              <LayoutGrid size={15} />
              Templates
              {tplData?.templates?.length ? (
                <span className="chip-status !text-[10px] !py-0">{tplData.templates.length}</span>
              ) : null}
            </button>
            <Link to="/inbox" className="btn-ghost !h-9 text-sm gap-1.5 no-underline">
              <Inbox size={15} />
              WhatsApp Inbox
            </Link>
            <button
              type="button"
              className="btn-primary !h-9 text-sm gap-1.5"
              onClick={() => setShowMetaSetup(true)}
            >
              <Settings2 size={15} />
              {wa.salonMetaConfigured
                ? wa.salonDisplayPhoneNumber
                  ? `WhatsApp · ${wa.salonDisplayPhoneNumber}`
                  : 'WhatsApp settings'
                : 'Connect WhatsApp'}
            </button>
          </>
        }
      />

      <MarketingWhatsAppPanel
        whatsapp={wa}
        tplData={tplData}
        totalCustomers={customersReq.data?.total ?? allCustomers.length}
        lapsedCount={lapsedCustomers.length}
        vipCount={vipCount}
        inboxCount={inboxCount}
        whatsappCampaignCount={data.stats.whatsappCampaigns}
        selectedTemplate={selectedTemplate}
        category={category}
        onSelectTemplate={handleSelectTemplate}
        onRefresh={refreshAll}
        onOpenTemplates={() => setShowTemplates(true)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <FeedbackBreakdownCard reviews={data.reviews} />
        <RecentReviewsCard reviews={data.reviews} />
        <ReactivationCard
          lapsed={lapsedCustomers}
          busyId={winBackBusyId}
          notice={winBackNotice}
          error={winBackError}
          onSendOne={(c) => void sendWinBack(c)}
          onSendAll={() => void sendWinBack()}
        />
      </div>

      <RecentCampaignsTable
        campaigns={data.campaigns}
        onSelectTemplate={(name) => handleSelectTemplate(name)}
      />

      <Modal
        open={showTemplates}
        onClose={() => setShowTemplates(false)}
        title="Meta WhatsApp Templates"
        size="xl"
      >
        <WhatsAppTemplateManager
          orgSlug={orgKey}
          orgName={salonLabel}
          data={tplData}
          loading={tplLoading}
          onRefresh={() => {
            void loadTemplates();
            refreshAll();
          }}
          onPickForSend={({ name, category: cat }) => {
            handleSelectTemplate(name, cat);
            setShowTemplates(false);
          }}
        />
      </Modal>

      {showMetaSetup ? (
        <WhatsAppMetaSetupModal
          orgSlug={orgKey}
          orgName={orgName ?? 'Salon'}
          salonLabel={branchLabel}
          onClose={() => setShowMetaSetup(false)}
          onSaved={() => refreshAll()}
        />
      ) : null}
    </div>
  );
}

function FeedbackBreakdownCard({ reviews }: { reviews: ReviewRow[] }) {
  const total = reviews.length;
  const avg = total > 0 ? reviews.reduce((s, r) => s + r.stars, 0) / total : 0;
  const counts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => Math.round(r.stars) === star).length,
  }));
  const pctFill = total > 0 ? Math.min(100, Math.round((avg / 5) * 100)) : 0;

  return (
    <Card className="p-5 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h2 className="font-semibold text-ink text-[15px]">Feedback &amp; reviews</h2>
            <p className="text-[12px] text-muted">Smart Link rating summary</p>
          </div>
          <Link to="/smart-link" className="btn-ghost btn-sm no-underline">
            Smart Link
          </Link>
        </div>

        <div className="flex items-center gap-4">
          <div
            className="w-24 h-24 rounded-full shrink-0 grid place-items-center"
            style={{
              background:
                pctFill > 0
                  ? `conic-gradient(#3598CB 0% ${Math.round(pctFill * 0.78)}%, #D13095 ${Math.round(pctFill * 0.78)}% ${pctFill}%, #e3e8f0 ${pctFill}% 100%)`
                  : '#e3e8f0',
            }}
          >
            <div className="w-[70px] h-[70px] rounded-full bg-bg-glass-strong border border-line flex flex-col items-center justify-center">
              <span className="text-[19px] font-extrabold text-ink leading-none tabular-nums">
                {avg.toFixed(1)}
              </span>
              <span className="text-[9.5px] uppercase tracking-wider text-muted mt-1">Rating</span>
            </div>
          </div>

          <div className="flex-1 space-y-1.5 min-w-0">
            {counts.map((row) => {
              const pct = total > 0 ? Math.round((row.count / total) * 100) : 0;
              return (
                <div key={row.star} className="flex items-center gap-2 text-[11.5px]">
                  <span className="w-6 text-secondary font-medium shrink-0">{row.star}★</span>
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--bar-track)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: 'linear-gradient(90deg, #ffb020, #ffcf6b)',
                        boxShadow: pct > 0 ? '0 0 8px rgba(255, 176, 32, 0.55)' : undefined,
                      }}
                    />
                  </div>
                  <span className="w-8 text-right text-muted tabular-nums">{pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-line">
        <div className="rounded-xl bg-bg-glass border border-line p-2.5 text-center">
          <div className="text-[15px] font-bold text-ink tabular-nums">
            <AnimatedNumber value={total} />
          </div>
          <div className="text-[11px] text-muted">Total reviews</div>
        </div>
        <div className="rounded-xl bg-bg-glass border border-line p-2.5 text-center">
          <div className="text-[15px] font-bold text-ink tabular-nums">
            {total > 0 ? `${avg.toFixed(1)}★` : '—'}
          </div>
          <div className="text-[11px] text-muted">Average score</div>
        </div>
      </div>
    </Card>
  );
}

function RecentReviewsCard({ reviews }: { reviews: ReviewRow[] }) {
  return (
    <Card className="p-5 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-semibold text-ink text-[15px] flex items-center gap-2">
          <Star size={16} className="text-sky2" />
          Recent reviews
        </h2>
        <span className="chip-status text-[10.5px]">
          <AnimatedNumber value={reviews.length} /> logged
        </span>
      </div>

      {reviews.length === 0 ? (
        <div className="panel-inset text-center py-10 px-4 text-[13px] text-secondary my-auto">
          No guest reviews yet. Reviews submitted on your{' '}
          <Link to="/smart-link" className="text-sky2 font-semibold">
            Smart Link
          </Link>{' '}
          will appear here.
        </div>
      ) : (
        <ul className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
          {reviews.map((r) => (
            <li key={r.name + r.when} className="panel-inset">
              <div className="flex items-start gap-2.5">
                <Avatar name={r.name} size={30} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink text-[13px] truncate">{r.name}</span>
                    <span className="text-[11px] text-muted shrink-0">
                      {r.source} · {r.when}
                    </span>
                  </div>
                  <div className="text-[11px] text-sky2 leading-none mt-0.5">
                    {'★'.repeat(Math.max(1, Math.round(r.stars)))}
                  </div>
                  <p className="text-[12.5px] text-secondary mt-1.5 leading-snug">{r.text}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ReactivationCard({
  lapsed,
  busyId,
  notice,
  error,
  onSendOne,
  onSendAll,
}: {
  lapsed: CustomerSummary[];
  busyId: string | null;
  notice: string | null;
  error: string | null;
  onSendOne: (c: CustomerSummary) => void;
  onSendAll: () => void;
}) {
  return (
    <div
      className="card p-5 flex flex-col justify-between gap-3"
      style={{
        background:
          'radial-gradient(420px 260px at 100% 0%, rgba(209, 48, 149, 0.14), transparent 70%), radial-gradient(360px 260px at 0% 100%, rgba(123, 92, 255, 0.10), transparent 70%), var(--bg-glass-strong)',
        boxShadow: '0 0 0 1px rgba(209, 48, 149, 0.22), 0 18px 50px -18px rgba(209, 48, 149, 0.35)',
      }}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h2 className="font-semibold text-ink text-[15px]">Customer reactivation</h2>
            <p className="text-[12px] text-muted">60+ days since last visit · {lapsed.length} ready</p>
          </div>
          <div
            className="w-7 h-7 rounded-full shrink-0"
            style={{
              background: 'radial-gradient(circle at 30% 30%, #7fd0fa, #D13095 62%, #7B5CFF)',
              boxShadow: '0 0 18px rgba(209, 48, 149, 0.45)',
            }}
            aria-hidden="true"
          />
        </div>

        {notice ? <p className="text-[12px] font-semibold text-sky2 mb-2">{notice}</p> : null}
        {error ? <p className="text-[12px] text-hot mb-2">{error}</p> : null}

        {lapsed.length === 0 ? (
          <div className="panel-inset text-center py-9 px-4 text-[13px] text-muted">
            No lapsed guests (60+ days) right now.
          </div>
        ) : (
          <ul className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
            {lapsed.slice(0, 8).map((c) => (
              <li
                key={c.id}
                className="flex items-center gap-2.5 rounded-xl border border-line bg-bg-glass px-2.5 py-2"
              >
                <Avatar name={c.name} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold text-ink truncate">{c.name}</div>
                  <div className="text-[11px] text-muted truncate">
                    {c.lastVisitDays}d ago · <span className="font-semibold text-ink">{inr(c.spend)}</span>
                    {c.favourite && c.favourite !== '—' ? ` · ${c.favourite}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-btn shrink-0 text-sky2"
                  title={`Send WhatsApp to ${c.name}`}
                  aria-label={`Send WhatsApp to ${c.name}`}
                  disabled={busyId !== null}
                  onClick={() => onSendOne(c)}
                >
                  <Send size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="btn-primary flex-1 gap-1.5"
          disabled={lapsed.length === 0 || busyId !== null}
          onClick={onSendAll}
        >
          <Zap size={15} />
          {busyId === '__all__' ? 'Sending win-back…' : `Win back all ${lapsed.length}`}
        </button>
        <Link to="/customers" className="btn-ghost px-3 no-underline">
          CRM
        </Link>
      </div>
    </div>
  );
}

function RecentCampaignsTable({
  campaigns,
  onSelectTemplate,
}: {
  campaigns: Camp[];
  onSelectTemplate: (templateName: string) => void;
}) {
  return (
    <Card padding={false} className="tbl-card overflow-hidden">
      <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-2">
        <h2 className="font-semibold text-ink text-[15px]">Recent campaigns</h2>
        <span className="text-[12px] text-muted tabular-nums">
          <AnimatedNumber value={campaigns.length} /> total
        </span>
      </div>

      {campaigns.length === 0 ? (
        <div className="tbl-empty">
          <p className="font-semibold text-ink">No campaigns sent yet</p>
          <p className="text-[13px] text-muted mt-1">
            Use Campaign builder above to send a test or broadcast.
          </p>
        </div>
      ) : (
        <div className="tbl-scroll">
          <table className="tbl">
            <thead>
              <tr>
                <th>Campaign / Template</th>
                <th>Channel</th>
                <th>Audience</th>
                <th className="text-right">Sent</th>
                <th>Status</th>
                <th>Sent at</th>
                <th className="tbl-th-actions">Action</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td className="font-semibold text-ink">
                    {c.templateName ? (
                      <span className="font-mono text-[12.5px]">{c.templateName}</span>
                    ) : (
                      `${c.channel} campaign`
                    )}
                  </td>
                  <td>
                    <span
                      className="chip text-[11px] inline-flex items-center gap-1"
                      style={{ background: 'rgba(var(--accent-2-rgb), 0.14)', color: 'var(--violet)' }}
                    >
                      <MessageCircle size={11} />
                      {c.channel}
                    </span>
                  </td>
                  <td className="text-secondary capitalize">{c.audience}</td>
                  <td className="text-right font-semibold tabular-nums text-ink">
                    <AnimatedNumber value={c.reach} />
                  </td>
                  <td>
                    <span className="chip-status">{c.status}</span>
                  </td>
                  <td className="text-muted text-[12px]">{c.sentAt}</td>
                  <td className="tbl-td-actions">
                    {c.templateName ? (
                      <button
                        type="button"
                        className="btn-ghost btn-sm gap-1 text-[11px]"
                        onClick={() => {
                          onSelectTemplate(c.templateName!);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <RotateCcw size={12} />
                        Reuse
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
