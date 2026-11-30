import { Card } from '@/components/Card';
import { useTenant } from '@/context/TenantContext';
import { WhatsAppMetaSetupModal } from '@/features/whatsapp-inbox/WhatsAppMetaSetupModal';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { FileSpreadsheet, Inbox, MessageCircle, Send, Settings2 } from 'lucide-react';
import { FormEvent, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  MARKETING_PRESETS,
  META_MARKETING_TEMPLATE_SAMPLES,
  META_UTILITY_TEMPLATE_SAMPLES,
  UTILITY_PRESETS,
  marketingPresetCoverSrc,
  smartLinkUrl,
  type BroadcastPreset,
} from './waMarketingPresets';
import { Link2 } from 'lucide-react';

export type MarketingWaStatus = {
  configured: boolean;
  dryRun: boolean;
  phoneNumberId: string | null;
  defaultLanguage: string;
  templates: {
    appointmentConfirmed?: string;
    appointmentReminder: string;
    marketing: string;
    utility: string;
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
  const [showMetaSetup, setShowMetaSetup] = useState(false);
  const [channelTab, setChannelTab] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [testPhone, setTestPhone] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState<'day' | 'hour' | null>(null);
  const [category, setCategory] = useState<'UTILITY' | 'MARKETING'>('MARKETING');
  const [audience, setAudience] = useState<'customers' | 'lapsed' | 'excel'>('customers');
  const [offerText, setOfferText] = useState(MARKETING_PRESETS[0]?.offer ?? '');
  const [selectedPresetId, setSelectedPresetId] = useState(MARKETING_PRESETS[0]?.id ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apiSending = whatsapp.configured && !whatsapp.dryRun;
  const salonIdsSaved = Boolean(whatsapp.salonMetaConfigured);
  const statusLabel = useMemo(() => {
    if (apiSending && salonIdsSaved) return 'Ready to send';
    if (whatsapp.configured && whatsapp.dryRun) return 'Dry run (API logs only)';
    return 'Finish WhatsApp setup';
  }, [apiSending, salonIdsSaved, whatsapp.configured, whatsapp.dryRun]);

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
        templateName: category === 'MARKETING' ? whatsapp.templates.marketing : whatsapp.templates.utility,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setTestBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Test send failed');
      return;
    }
    setMessage(json.dryRun ? 'Dry run OK — logged in CRM, not delivered on WhatsApp yet.' : 'Test message queued to Meta.');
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
      templateName: category === 'MARKETING' ? whatsapp.templates.marketing : whatsapp.templates.utility,
      offerText: offerText.trim(),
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
      `Broadcast: ${json.sent ?? 0}/${json.total ?? 0} sent${json.dryRun ? ' (dry run)' : ''}${json.failed ? `, ${json.failed} failed` : ''}.`,
    );
    invalidateApiCache();
    onRefresh();
  }

  function downloadTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([BROADCAST_HEADERS, ['9876543210', 'Priya', '20% off facial']]);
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

  return (
    <Card className="p-5 shadow-sm border border-line/80">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-[17px] font-bold text-ink flex items-center gap-2">
            <MessageCircle size={20} className="text-sky2" />
            Campaign builder
          </h2>
          <p className="text-[12.5px] text-muted mt-1 leading-relaxed">
            Win-back offers, appointment reminders, and test sends — billed on your Meta account · {branchLabel}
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

      <WhatsAppStatusBlock whatsapp={whatsapp} statusLabel={statusLabel} salonIdsSaved={salonIdsSaved} apiSending={apiSending} />

      <WhatsAppTemplateGuide templates={whatsapp.templates} />

      {whatsapp.migrationHint ? (
        <p className="text-[12px] text-hot mb-2">WhatsApp campaigns are being enabled for your account.</p>
      ) : null}

      {error ? <p className="text-sm text-hot mt-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mt-3">{message}</p> : null}

      <div className="rounded-xl border border-line mt-4 overflow-hidden">
        <CampaignBuilderHeader channelTab={channelTab} setChannelTab={setChannelTab} />
        {channelTab === 'sms' ? (
          <p className="p-4 text-[12.5px] text-muted">SMS campaigns coming soon — use WhatsApp for win-back and reminders now.</p>
        ) : (
          <div className="p-4 grid lg:grid-cols-2 gap-4 border-t border-line">
            <form onSubmit={(e) => void sendTest(e)} className="rounded-xl border border-line p-4 space-y-3 h-fit">
              <h3 className="text-[13px] font-semibold text-ink">Send test</h3>
              <p className="text-[11px] text-muted -mt-1">Uses approved Meta templates on your WABA.</p>
              <input
                className="inp !h-9 text-sm"
                placeholder="Mobile (10 digits)"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                disabled={formsDisabled}
              />
              <select
                className="inp !h-9 text-sm"
                value={category}
                onChange={(e) => setCategory(e.target.value as 'UTILITY' | 'MARKETING')}
                disabled={formsDisabled}
              >
                <option value="UTILITY">Utility template</option>
                <option value="MARKETING">Marketing template</option>
              </select>
              <button
                type="submit"
                className="btn-primary !h-9 text-sm gap-1.5 w-full"
                disabled={testBusy || formsDisabled}
              >
                <Send size={14} />
                {testBusy ? 'Sending…' : apiSending ? 'Send test' : 'Send test (dry run)'}
              </button>
            </form>

            <BroadcastForm
              orgSlug={orgKey}
              audience={audience}
              setAudience={setAudience}
              category={category}
              setCategory={setCategory}
              offerText={offerText}
              setOfferText={setOfferText}
              selectedPresetId={selectedPresetId}
              setSelectedPresetId={setSelectedPresetId}
              broadcastBusy={broadcastBusy}
              downloadTemplate={downloadTemplate}
              onUpload={onUpload}
              sendBroadcast={() => void sendBroadcast()}
              disabled={formsDisabled}
              apiSending={apiSending}
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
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
      </div>
      <p className="text-[11px] text-muted mt-2">
        Run the hourly button every 15–30 minutes (or automate with a cron). Booking confirmations send automatically
        when a slot is booked with a mobile number.
      </p>

      <RecentWhatsAppSends whatsapp={whatsapp} />

      {showMetaSetup ? (
        <WhatsAppMetaSetupModal
          orgSlug={orgKey}
          orgName={orgName ?? 'Salon'}
          salonLabel={branchLabel}
          onClose={() => setShowMetaSetup(false)}
          onSaved={() => {
            invalidateApiCache();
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

function WhatsAppTemplateGuide({
  templates,
}: {
  templates: MarketingWaStatus['templates'];
}) {
  const confirmed = templates.appointmentConfirmed ?? META_UTILITY_TEMPLATE_SAMPLES.appointmentConfirmed.name;
  const reminder = templates.appointmentReminder ?? META_UTILITY_TEMPLATE_SAMPLES.appointmentReminder.name;
  const utility = templates.utility ?? META_UTILITY_TEMPLATE_SAMPLES.salonUtility.name;

  return (
    <motion className="rounded-xl border border-line bg-bg-glass/60 p-3.5 text-[11.5px] text-secondary leading-relaxed space-y-4">
      <div>
        <p className="font-semibold text-ink text-[12px]">Utility templates (text — no image)</p>
        <p className="text-[10.5px] text-muted mt-0.5">Booking confirm, reminders, short updates</p>
      </div>
      <TemplateSampleBlock
        title={`${confirmed} — auto on booking`}
        sample={META_UTILITY_TEMPLATE_SAMPLES.appointmentConfirmed.body}
      />
      <TemplateSampleBlock
        title={`${reminder} — ~1h & day-before`}
        sample={META_UTILITY_TEMPLATE_SAMPLES.appointmentReminder.body}
      />
      <TemplateSampleBlock title={`${utility} — utility blasts`} sample={META_UTILITY_TEMPLATE_SAMPLES.salonUtility.body} />

      <motion className="border-t border-line pt-3 space-y-3">
        <div>
          <p className="font-semibold text-ink text-[12px]">Marketing templates (add IMAGE header in Meta)</p>
          <p className="text-[10.5px] text-muted mt-0.5">
            Upload an 800×418 banner per template. Body {'{{2}}'} = offer from campaign cards below. Mention Smart Link
            in every message.
          </p>
        </div>
        {META_MARKETING_TEMPLATE_SAMPLES.map((t) => (
          <TemplateSampleBlock key={t.name} title={`${t.name} — ${t.header}`} sample={t.body} />
        ))}
      </motion>
    </motion>
  );
}

function motion({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className}>{children}</div>;
}

function TemplateSampleBlock({ title, sample }: { title: string; sample: string }) {
  return (
    <div>
      <p className="text-ink font-medium text-[11px] mb-1">{title}</p>
      <pre className="rounded-lg bg-white/80 border border-line p-2.5 text-[10.5px] text-ink whitespace-pre-wrap font-sans leading-relaxed">
        {sample}
      </pre>
    </div>
  );
}

function WhatsAppStatusBlock({
  whatsapp,
  statusLabel,
  salonIdsSaved,
  apiSending,
}: {
  whatsapp: MarketingWaStatus;
  statusLabel: string;
  salonIdsSaved: boolean;
  apiSending: boolean;
}) {
  return (
    <div className="space-y-3">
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
        <b className="text-ink">WhatsApp setup</b> — campaigns and inbox use the same connection. Personalise
        broadcasts with customer name and offer; free-form replies belong in{' '}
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

function applyPreset(
  preset: BroadcastPreset,
  setCategory: (v: 'UTILITY' | 'MARKETING') => void,
  setOfferText: (v: string) => void,
  setSelectedPresetId: (v: string) => void,
) {
  setCategory(preset.category);
  setOfferText(preset.offer);
  setSelectedPresetId(preset.id);
}

function BroadcastForm({
  orgSlug,
  audience,
  setAudience,
  category,
  setCategory,
  offerText,
  setOfferText,
  selectedPresetId,
  setSelectedPresetId,
  broadcastBusy,
  downloadTemplate,
  onUpload,
  sendBroadcast,
  disabled,
  apiSending,
}: {
  orgSlug: string;
  audience: string;
  setAudience: (v: 'customers' | 'lapsed' | 'excel') => void;
  category: 'UTILITY' | 'MARKETING';
  setCategory: (v: 'UTILITY' | 'MARKETING') => void;
  offerText: string;
  setOfferText: (v: string) => void;
  selectedPresetId: string;
  setSelectedPresetId: (v: string) => void;
  broadcastBusy: boolean;
  downloadTemplate: () => void;
  onUpload: (f: File) => void;
  sendBroadcast: () => void;
  disabled?: boolean;
  apiSending: boolean;
}) {
  const guestUrl = smartLinkUrl(orgSlug);

  return (
    <div className="rounded-xl border border-line p-4 space-y-3 lg:max-h-[640px] overflow-y-auto">
      <h3 className="text-[13px] font-semibold text-ink">Broadcast</h3>

      <div className="rounded-lg border border-sky2/25 bg-sky2/5 px-3 py-2 text-[11px] text-secondary flex gap-2 items-start">
        <Link2 size={14} className="text-sky2 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-ink">Smart Link</span> — guests log in with mobile & book:{' '}
          <span className="font-mono text-[10px] text-ink break-all">{guestUrl}</span>
          <Link to="/smart-link" className="text-sky2 font-semibold ml-1">
            Preview
          </Link>
        </div>
      </div>

      <div>
        <label className="lbl">Marketing campaigns (image header in Meta)</label>
        <p className="text-[10px] text-muted -mt-1 mb-1">
          Card art matches Meta IMAGE ratio (800×418). Replace files in{' '}
          <span className="font-mono">public/marketing/wa-presets/</span> when your creatives are ready.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-1 max-h-[280px] overflow-y-auto pr-0.5">
          {MARKETING_PRESETS.map((preset) => (
            <MarketingPresetCard
              key={preset.id}
              preset={preset}
              active={selectedPresetId === preset.id && category === 'MARKETING'}
              disabled={Boolean(disabled)}
              onPick={() => applyPreset(preset, setCategory, setOfferText, setSelectedPresetId)}
            />
          ))}
        </div>
      </div>

      <select
        className="inp !h-9 text-sm w-full"
        value={audience}
        onChange={(e) => setAudience(e.target.value as 'customers' | 'lapsed' | 'excel')}
        disabled={disabled}
      >
        <option value="customers">All customers in CRM</option>
        <option value="lapsed">Lapsed regulars (60+ days)</option>
        <option value="excel">Excel / CSV list</option>
      </select>
      <select
        className="inp !h-9 text-sm w-full"
        value={category}
        onChange={(e) => setCategory(e.target.value as 'UTILITY' | 'MARKETING')}
        disabled={disabled}
      >
        <option value="MARKETING">Marketing template (image + Smart Link copy)</option>
        <option value="UTILITY">Utility template (text only)</option>
      </select>
      {category === 'UTILITY' ? (
        <select
          className="inp !h-9 text-sm w-full"
          defaultValue=""
          disabled={disabled}
          onChange={(e) => {
            const preset = UTILITY_PRESETS.find((p) => p.id === e.target.value);
            if (preset) applyPreset(preset, setCategory, setOfferText, setSelectedPresetId);
            e.target.value = '';
          }}
        >
          <option value="">Utility message suggestion…</option>
          {UTILITY_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      ) : null}
      <textarea
        className="inp text-sm min-h-[88px]"
        value={offerText}
        onChange={(e) => setOfferText(e.target.value)}
        placeholder="Offer line for Meta {{2}} — include Smart Link login & book steps"
        disabled={disabled}
      />
      <p className="text-[10px] text-muted -mt-1">
        Pair with an IMAGE header in WhatsApp Manager (salon banner). Customers open{' '}
        <span className="font-mono">{guestUrl}</span> from your site / QR / Smart Link page.
      </p>
      {audience === 'excel' ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary !h-9 text-sm" onClick={downloadTemplate} disabled={disabled}>
            <FileSpreadsheet size={14} className="inline mr-1" />
            Template
          </button>
          <label
            className={`btn-primary !h-9 text-sm cursor-pointer inline-flex items-center px-4 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
          >
            {broadcastBusy ? 'Sending…' : 'Upload & send'}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              disabled={broadcastBusy || disabled}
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
          disabled={broadcastBusy || disabled}
          onClick={sendBroadcast}
        >
          {broadcastBusy ? 'Sending…' : apiSending ? 'Send broadcast' : 'Send broadcast (dry run)'}
        </button>
      )}
    </div>
  );
}

function MarketingPresetCard({
  preset,
  active,
  disabled,
  onPick,
}: {
  preset: BroadcastPreset;
  active: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const card = preset.card;
  if (!card) return null;

  const cover = marketingPresetCoverSrc(preset.id, card.coverSrc);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPick}
      className={`text-left rounded-xl border overflow-hidden transition-all ${active ? 'border-sky2 ring-2 ring-sky2/30 shadow-lg scale-[1.01]' : 'border-line hover:border-sky2/45 hover:shadow-md'} ${disabled ? 'opacity-50' : ''}`}
    >
      <div className="relative aspect-[800/418] w-full overflow-hidden bg-ink/5">
        <img
          src={cover}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
        />
        <div className={`absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/15 to-transparent`} />
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${card.accentClass} mix-blend-soft-light opacity-60`}
        />
        <span className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide text-ink shadow-sm">
          <Link2 size={10} className="text-sky2" aria-hidden />
          Smart Link
        </span>
        <span className="absolute top-2 left-2 rounded-md bg-ink/55 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
          {card.tag}
        </span>
        <p className="absolute bottom-2 left-2.5 right-2 text-[11px] font-semibold leading-snug text-white drop-shadow-md">
          {card.headline}
        </p>
      </div>
      <div className="p-2.5 bg-white/95 border-t border-line/60">
        <p className="text-[9.5px] text-muted line-clamp-2 leading-relaxed">{preset.offer}</p>
        <p className="text-[8px] text-muted/80 mt-1">Meta header: {card.metaImageHint}</p>
      </div>
    </button>
  );
}

function RecentWhatsAppSends({ whatsapp }: { whatsapp: MarketingWaStatus }) {
  if (!whatsapp.recentMessages?.length) {
    return (
      <p className="text-[12px] text-muted mt-4 border-t border-line pt-4">
        No sends logged yet. Send a test message or a small broadcast to see delivery status here.
      </p>
    );
  }
  return (
    <div className="mt-4 border-t border-line pt-4">
      <h3 className="text-[12px] font-semibold text-ink mb-2">Recent sends</h3>
      <ul className="text-[11.5px] space-y-2 max-h-40 overflow-y-auto">
        {whatsapp.recentMessages.slice(0, 12).map((m) => (
          <li key={m.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 panel-inset !py-2 !px-2.5">
            <span className="text-ink font-medium">{m.name || m.to}</span>
            <span className="text-muted font-mono text-[10px]">{m.to}</span>
            <span className="text-muted">· {m.template}</span>
            <span
              className={`ml-auto text-[10px] font-bold uppercase ${m.status === 'FAILED' ? 'text-hot' : 'text-sky2'}`}
            >
              {m.status}
            </span>
            {m.error ? <span className="w-full text-[10px] text-hot">{m.error}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}