import { Card } from '@/components/Card';
import { useTenant } from '@/context/TenantContext';
import { WhatsAppMetaSetupModal } from '@/features/whatsapp-inbox/WhatsAppMetaSetupModal';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { FileSpreadsheet, Inbox, Link2, MessageCircle, Send, Settings2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  CORE_SALON_TEMPLATES,
  SALON_BOOKING_MARKETING_STARTERS,
  smartLinkUrl,
} from './waMarketingPresets';
import {
  WhatsAppTemplateManager,
  templateBodyPreview,
  templateHasImageHeader,
  type TemplatesApiResponse,
} from './WhatsAppTemplateManager';

export type MarketingWaStatus = {
  configured: boolean;
  dryRun: boolean;
  phoneNumberId: string | null;
  defaultLanguage: string;
  templates: {
    appointmentConfirmed?: string;
    appointmentReminder: string;
    marketing: string;
    utility?: string;
  };
  recentMessages: {
    id: string;
    to: string;
    name: string;
    template: string;
    status: string;
    error?: string;
  }[];
  migrationHint?: string;
  salonMetaConfigured?: boolean;
  salonPhoneNumberId?: string | null;
  salonWabaId?: string | null;
  orgSlug?: string | null;
};

type Props = {
  whatsapp: MarketingWaStatus;
  onRefresh: () => void;
};

const BROADCAST_HEADERS = ['phone', 'name', 'offer'];

export function MarketingWhatsAppPanel({ whatsapp, onRefresh }: Props) {
  const { orgName, orgSlug, branches } = useTenant();
  const orgKey = orgSlug ?? 'default';
  const branchLabel = branches[0]?.name ?? orgName ?? 'Your salon';
  const salonLabel = orgName ?? branchLabel;
  const guestUrl = smartLinkUrl(orgKey);

  const [showMetaSetup, setShowMetaSetup] = useState(false);
  const [channelTab, setChannelTab] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [testPhone, setTestPhone] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState<'day' | 'hour' | null>(null);

  const [category, setCategory] = useState<'UTILITY' | 'MARKETING'>('MARKETING');
  const [selectedTemplate, setSelectedTemplate] = useState<string>(
    whatsapp.templates.marketing || 'salon_marketing',
  );
  const [audience, setAudience] = useState<'customers' | 'lapsed' | 'excel'>('customers');
  const [offerText, setOfferText] = useState(() =>
    SALON_BOOKING_MARKETING_STARTERS[0].buildOffer(salonLabel, guestUrl),
  );
  const [headerImageUrl, setHeaderImageUrl] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tplData, setTplData] = useState<TemplatesApiResponse | null>(null);
  const [tplLoading, setTplLoading] = useState(false);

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
    void loadTemplates();
  }, [loadTemplates, orgKey]);

  const allTemplates = tplData?.templates ?? [];
  const activeTemplateObj = useMemo(
    () => allTemplates.find((t) => t.name === selectedTemplate) ?? null,
    [allTemplates, selectedTemplate],
  );
  const needsImageHeader = templateHasImageHeader(activeTemplateObj);

  const templateOptions = useMemo(() => {
    const map = new Map<string, { name: string; category: 'MARKETING' | 'UTILITY'; status?: string }>();
    for (const c of CORE_SALON_TEMPLATES) {
      const name = tplData?.assigned?.[c.key] || whatsapp.templates[c.key] || c.name;
      map.set(name, { name, category: c.category });
    }
    for (const t of allTemplates) {
      const cat = t.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
      map.set(t.name, { name: t.name, category: cat, status: t.status });
    }
    return [...map.values()];
  }, [allTemplates, tplData?.assigned, whatsapp.templates]);

  const apiSending = whatsapp.configured && !whatsapp.dryRun;
  const salonIdsSaved = Boolean(whatsapp.salonMetaConfigured);
  const statusLabel = useMemo(() => {
    if (apiSending && salonIdsSaved) return 'Ready to send';
    if (whatsapp.configured && whatsapp.dryRun) return 'Dry run (API logs only)';
    return 'Finish WhatsApp setup';
  }, [apiSending, salonIdsSaved, whatsapp.configured, whatsapp.dryRun]);

  function selectTemplate(name: string, forcedCategory?: 'MARKETING' | 'UTILITY') {
    setSelectedTemplate(name);
    if (forcedCategory) {
      setCategory(forcedCategory);
      return;
    }
    const found = templateOptions.find((t) => t.name === name);
    if (found) setCategory(found.category);
  }

  async function sendTest(e: FormEvent) {
    e.preventDefault();
    setTestBusy(true);
    setError(null);
    setMessage(null);
    const res = await apiFetch('/whatsapp/test', {
      method: 'POST',
      body: JSON.stringify({
        phone: testPhone.trim(),
        category,
        templateName: selectedTemplate,
        offerText: offerText.trim(),
        headerImageUrl: headerImageUrl.trim() || undefined,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setTestBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Test send failed');
      return;
    }
    setMessage(
      json.dryRun
        ? 'Dry run OK — logged in CRM, not delivered on WhatsApp yet.'
        : `Test message (${selectedTemplate}) queued to Meta.`,
    );
    invalidateApiCache();
    onRefresh();
  }

  async function sendReminders(kind: 'day' | 'hour') {
    setReminderBusy(kind);
    setError(null);
    setMessage(null);
    const res = await apiFetch('/whatsapp/appointment-reminders', {
      method: 'POST',
      body: JSON.stringify(kind === 'hour' ? { kind: 'hour' } : { kind: 'day', dayOffset: 1 }),
    });
    const json = await res.json().catch(() => ({}));
    setReminderBusy(null);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Reminders failed');
      return;
    }
    const label = kind === 'hour' ? '~1 hour before' : 'tomorrow';
    setMessage(
      `${label} reminders: ${json.sent ?? 0} sent, ${json.failed ?? 0} failed, ${json.skipped ?? 0} skipped.`,
    );
    invalidateApiCache();
    onRefresh();
  }

  async function sendBroadcast(records?: string[][]) {
    setBroadcastBusy(true);
    setError(null);
    setMessage(null);
    const body: Record<string, unknown> = {
      category,
      audience: audience === 'excel' ? 'excel' : audience,
      templateName: selectedTemplate,
      offerText: offerText.trim(),
      headerImageUrl: headerImageUrl.trim() || undefined,
    };
    if (records) body.records = records;

    const res = await apiFetch('/whatsapp/broadcast', { method: 'POST', body: JSON.stringify(body) });
    const json = await res.json().catch(() => ({}));
    setBroadcastBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Broadcast failed');
      return;
    }
    setMessage(
      `Broadcast (${selectedTemplate}): ${json.sent ?? 0}/${json.total ?? 0} sent${json.dryRun ? ' (dry run)' : ''}${json.failed ? `, ${json.failed} failed` : ''}.`,
    );
    invalidateApiCache();
    onRefresh();
  }

  function downloadTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([
      BROADCAST_HEADERS,
      ['9876543210', 'Priya', SALON_BOOKING_MARKETING_STARTERS[0].buildOffer(salonLabel, guestUrl)],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'WhatsApp');
    XLSX.writeFile(wb, 'whatsapp-broadcast-template.xlsx');
  }

  async function onUpload(file: File) {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const records = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as string[][];
      await sendBroadcast(records);
    } catch {
      setError('Could not read file — use the Excel template.');
    }
  }

  const formsDisabled = channelTab === 'sms' || Boolean(whatsapp.migrationHint);
  const previewBody =
    templateBodyPreview(activeTemplateObj) ||
    CORE_SALON_TEMPLATES.find((c) => c.name === selectedTemplate)?.body ||
    '';

  return (
    <Card className="p-5 shadow-sm border border-line/80 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[17px] font-bold text-ink flex items-center gap-2">
            <MessageCircle size={20} className="text-sky2" />
            WhatsApp Campaigns &amp; Templates
          </h2>
          <p className="text-[12.5px] text-muted mt-1 leading-relaxed">
            Booking confirmations, appointment reminders, and marketing broadcasts to drive bookings · {branchLabel}
          </p>
        </div>
        <PanelActions>
          <Link to="/inbox" className="btn-ghost !h-9 text-sm gap-1">
            <Inbox size={16} />
            Inbox
          </Link>
          <button type="button" className="btn-primary !h-9 text-sm gap-1.5" onClick={() => setShowMetaSetup(true)}>
            <Settings2 size={16} />
            WhatsApp setup
          </button>
        </PanelActions>
      </div>

      <WhatsAppStatusBlock statusLabel={statusLabel} salonIdsSaved={salonIdsSaved} apiSending={apiSending} />

      <WhatsAppTemplateManager
        orgSlug={orgKey}
        orgName={salonLabel}
        data={tplData}
        loading={tplLoading}
        onRefresh={() => {
          void loadTemplates();
          onRefresh();
        }}
        onPickForSend={({ name, category: cat }) => selectTemplate(name, cat)}
      />

      {whatsapp.migrationHint ? (
        <p className="text-[12px] text-hot">WhatsApp campaigns are being enabled for your account.</p>
      ) : null}

      {error ? <p className="text-sm text-hot">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2">{message}</p> : null}
      {selectedTemplate === 'hello_world' ? (
        <p className="text-[12px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <b>hello_world</b> only works from Meta&apos;s Public Test Number (error #131058 on live salon numbers). Select or create <b>salon_marketing</b>, <b>appointment_confirmed</b>, or <b>appointment_reminder</b> instead.
        </p>
      ) : null}

      <div className="rounded-xl border border-line overflow-hidden">
        <CampaignBuilderHeader channelTab={channelTab} setChannelTab={setChannelTab} />
        {channelTab === 'sms' ? (
          <p className="p-4 text-[12.5px] text-muted">
            SMS campaigns coming soon — use WhatsApp for booking promos and reminders now.
          </p>
        ) : (
          <div className="p-4 grid lg:grid-cols-2 gap-4 border-t border-line">
            <form onSubmit={(e) => void sendTest(e)} className="rounded-xl border border-line p-4 space-y-3 h-fit">
              <h3 className="text-[13px] font-semibold text-ink">Send test</h3>
              <p className="text-[11px] text-muted -mt-1">Verify any template on your own WhatsApp number first.</p>
              <input
                className="inp !h-9 text-sm"
                placeholder="Mobile (10 digits)"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                disabled={formsDisabled}
              />
              <select
                className="inp !h-9 text-sm font-mono"
                value={selectedTemplate}
                onChange={(e) => selectTemplate(e.target.value)}
                disabled={formsDisabled}
              >
                {templateOptions.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.category}{t.status ? ` · ${t.status}` : ''})
                  </option>
                ))}
              </select>
              {previewBody ? (
                <pre className="rounded-lg bg-bg-glass border border-line p-2.5 text-[11px] text-secondary whitespace-pre-wrap font-sans leading-relaxed">
                  {previewBody
                    .replace(/\{\{1\}\}/g, 'Test Guest')
                    .replace(/\{\{2\}\}/g, offerText.trim() || `Book at ${salonLabel}`)
                    .replace(/\{\{3\}\}/g, 'Tomorrow 4:00 PM')
                    .replace(/\{\{4\}\}/g, salonLabel)
                    .replace(/\{\{5\}\}/g, guestUrl)}
                </pre>
              ) : null}
              <button
                type="submit"
                className="btn-primary !h-9 text-sm gap-1.5 w-full"
                disabled={testBusy || formsDisabled}
              >
                <Send size={14} />
                {testBusy ? 'Sending…' : apiSending ? 'Send test' : 'Send test (dry run)'}
              </button>
            </form>

            <div className="rounded-xl border border-line p-4 space-y-3">
              <h3 className="text-[13px] font-semibold text-ink">Broadcast marketing to book</h3>

              <div className="rounded-lg border border-sky2/25 bg-sky2/5 px-3 py-2 text-[11px] text-secondary flex gap-2 items-start">
                <Link2 size={14} className="text-sky2 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-ink">Smart Link</span> — guests log in with mobile &amp; book:{' '}
                  <span className="font-mono text-[10px] text-ink break-all">{guestUrl}</span>
                  <Link to="/smart-link" className="text-sky2 font-semibold ml-1">
                    Preview
                  </Link>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="lbl">Audience</label>
                  <select
                    className="inp !h-9 text-sm w-full"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as 'customers' | 'lapsed' | 'excel')}
                    disabled={formsDisabled}
                  >
                    <option value="customers">All customers in CRM</option>
                    <option value="lapsed">Lapsed regulars (60+ days)</option>
                    <option value="excel">Excel / CSV list</option>
                  </select>
                </div>
                <div>
                  <label className="lbl">Template</label>
                  <select
                    className="inp !h-9 text-sm font-mono w-full"
                    value={selectedTemplate}
                    onChange={(e) => selectTemplate(e.target.value)}
                    disabled={formsDisabled}
                  >
                    {templateOptions.map((t) => (
                      <option key={t.name} value={t.name}>
                        {t.name} ({t.category})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="lbl">Quick salon booking copy</label>
                <div className="flex flex-wrap gap-1.5">
                  {SALON_BOOKING_MARKETING_STARTERS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="btn-ghost !h-7 !px-2.5 text-[11px]"
                      disabled={formsDisabled}
                      onClick={() => {
                        setCategory('MARKETING');
                        const mktName = tplData?.assigned?.marketing || whatsapp.templates.marketing || 'salon_marketing';
                        setSelectedTemplate(mktName);
                        setOfferText(s.buildOffer(salonLabel, guestUrl));
                      }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {needsImageHeader ? (
                <div>
                  <label className="lbl">Header image URL (required by this Meta template)</label>
                  <input
                    className="inp !h-9 text-xs"
                    value={headerImageUrl}
                    onChange={(e) => setHeaderImageUrl(e.target.value)}
                    placeholder="https://.../salon-banner.jpg"
                    disabled={formsDisabled}
                  />
                </div>
              ) : null}

              <div>
                <label className="lbl">Offer &amp; booking message ({'{{2}}'})</label>
                <textarea
                  className="inp text-sm min-h-[88px]"
                  value={offerText}
                  onChange={(e) => setOfferText(e.target.value)}
                  placeholder={`Invite guests to book at ${salonLabel} via ${guestUrl}`}
                  disabled={formsDisabled}
                />
              </div>

              {audience === 'excel' ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-secondary !h-9 text-sm"
                    onClick={downloadTemplate}
                    disabled={formsDisabled}
                  >
                    <FileSpreadsheet size={14} className="inline mr-1" />
                    Sample Excel
                  </button>
                  <label
                    className={`btn-primary !h-9 text-sm cursor-pointer inline-flex items-center px-4 ${formsDisabled ? 'opacity-50 pointer-events-none' : ''}`}
                  >
                    {broadcastBusy ? 'Sending…' : 'Upload & send'}
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      className="sr-only"
                      disabled={broadcastBusy || formsDisabled}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void onUpload(f);
                      }}
                    />
                  </label>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-primary !h-9 text-sm w-full"
                  disabled={broadcastBusy || formsDisabled}
                  onClick={() => void sendBroadcast()}
                >
                  {broadcastBusy ? 'Sending…' : apiSending ? 'Send broadcast' : 'Send broadcast (dry run)'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-secondary !h-9 text-sm"
          disabled={reminderBusy !== null || formsDisabled}
          onClick={() => void sendReminders('hour')}
        >
          {reminderBusy === 'hour' ? 'Sending…' : 'Send ~1 hour before reminders'}
        </button>
        <button
          type="button"
          className="btn-secondary !h-9 text-sm"
          disabled={reminderBusy !== null || formsDisabled}
          onClick={() => void sendReminders('day')}
        >
          {reminderBusy === 'day' ? 'Sending…' : 'Remind guests with appointments tomorrow'}
        </button>
        <span className="text-[11px] text-muted">
          Booking confirmations send automatically when a slot is booked with a mobile number.
        </span>
      </div>

      {showMetaSetup ? (
        <WhatsAppMetaSetupModal
          orgSlug={orgKey}
          orgName={orgName ?? 'Salon'}
          salonLabel={branchLabel}
          onClose={() => setShowMetaSetup(false)}
          onSaved={() => {
            invalidateApiCache();
            void loadTemplates();
            onRefresh();
          }}
        />
      ) : null}
    </Card>
  );
}

function PanelActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

function WhatsAppStatusBlock({
  statusLabel,
  salonIdsSaved,
  apiSending,
}: {
  statusLabel: string;
  salonIdsSaved: boolean;
  apiSending: boolean;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2 text-[12px] items-center">
        <span className={`chip-status ${apiSending ? '!bg-green-100 !text-green-800' : ''}`}>
          {statusLabel}
        </span>
        {salonIdsSaved ? (
          <span className="text-muted">Meta IDs saved</span>
        ) : (
          <span className="text-muted">Save your Meta IDs in WhatsApp setup</span>
        )}
      </div>
      <div className="ai-insight text-[12px] text-secondary leading-relaxed">
        <b className="text-ink">Your salon owns the WhatsApp number.</b> Connect Meta once under{' '}
        <b className="text-ink">WhatsApp setup</b>, create or sync your 3 salon templates above, and send broadcasts or reminders. Free-form replies belong in{' '}
        <Link to="/inbox" className="text-sky2 font-semibold">
          WhatsApp Inbox
        </Link>
        .
      </div>
    </div>
  );
}

function CampaignBuilderHeader({
  channelTab,
  setChannelTab,
}: {
  channelTab: 'whatsapp' | 'sms';
  setChannelTab: (v: 'whatsapp' | 'sms') => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-4 pb-0">
      <p className="text-[12px] text-muted">
        Test, broadcast, or upload a list — messages use your approved Meta templates.
      </p>
      <div className="tabs flex gap-1">
        {(
          [
            ['whatsapp', 'WhatsApp'],
            ['sms', 'SMS'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={`rounded-lg px-3 py-1.5 text-[12px] font-medium border ${
              channelTab === k ? 'border-sky2 bg-bg-glass text-ink' : 'border-transparent text-muted'
            }`}
            onClick={() => setChannelTab(k)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
