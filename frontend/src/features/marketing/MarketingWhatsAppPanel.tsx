import { Card } from '@/components/Card';
import { useTenant } from '@/context/TenantContext';
import { WhatsAppMetaSetupModal } from '@/features/whatsapp-inbox/WhatsAppMetaSetupModal';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { FileSpreadsheet, Inbox, MessageCircle, Send, Settings2 } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';

type WaStatus = {
  configured: boolean;
  dryRun: boolean;
  phoneNumberId: string | null;
  defaultLanguage: string;
  templates: { appointmentReminder: string; marketing: string; utility: string };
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
  whatsapp: WaStatus;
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
  const [reminderBusy, setReminderBusy] = useState(false);
  const [category, setCategory] = useState<'UTILITY' | 'MARKETING'>('MARKETING');
  const [audience, setAudience] = useState<'customers' | 'lapsed' | 'excel'>('customers');
  const [offerText, setOfferText] = useState('20% off this week — book on our Smart Link.');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const apiSending = whatsapp.configured && !whatsapp.dryRun;
  const salonIdsSaved = Boolean(whatsapp.salonMetaConfigured);
  const statusLabel = useMemo(() => {
    if (apiSending && salonIdsSaved) return 'Ready to send';
    if (whatsapp.configured && whatsapp.dryRun) return 'Dry run (API logs only)';
    return 'Finish Meta API Setup';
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

  async function sendReminders() {
    setReminderBusy(true);
    setError(null);
    setMessage(null);
    const res = await apiFetch('/whatsapp/appointment-reminders', {
      method: 'POST',
      body: JSON.stringify({ dayOffset: 1 }),
    });
    const json = await res.json().catch(() => ({}));
    setReminderBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Reminders failed');
      return;
    }
    setMessage(
      `Reminders: ${json.sent ?? 0} sent, ${json.failed ?? 0} failed, ${json.skipped ?? 0} skipped (no phone).`,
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
    <Card className="p-5 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-semibold text-ink text-[15px] flex items-center gap-2">
            <MessageCircle size={18} className="text-sky2" />
            WhatsApp campaigns
          </h2>
          <p className="text-[12px] text-muted mt-0.5 leading-relaxed">
            Your salon&apos;s Meta account · utility + marketing templates · {branchLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/inbox" className="btn-ghost !h-9 text-sm gap-1">
            <Inbox size={16} />
            Business Inbox
          </Link>
          <button type="button" className="btn-primary !h-9 text-sm gap-1.5" onClick={() => setShowMetaSetup(true)}>
            <Settings2 size={16} />
            Meta API Setup
          </button>
        </div>
      </div>

      <WhatsAppStatusBlock whatsapp={whatsapp} statusLabel={statusLabel} salonIdsSaved={salonIdsSaved} apiSending={apiSending} />

      {whatsapp.migrationHint ? (
        <p className="text-[12px] text-hot mb-2">
          Run <code className="text-ink">022_whatsapp_messaging.sql</code> in Supabase to enable message logs and sends.
        </p>
      ) : null}

      {error ? <p className="text-sm text-hot mt-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mt-3">{message}</p> : null}

      <div className="rounded-xl border border-line mt-4 overflow-hidden">
        <CampaignBuilderHeader channelTab={channelTab} setChannelTab={setChannelTab} />
        {channelTab === 'sms' ? (
          <p className="p-4 text-[12.5px] text-muted">SMS campaigns coming soon — use WhatsApp for win-back and reminders now.</p>
        ) : (
          <div className="p-4 grid md:grid-cols-2 gap-4 border-t border-line">
            <form onSubmit={(e) => void sendTest(e)} className="rounded-xl border border-line p-4 space-y-3">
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
              audience={audience}
              setAudience={setAudience}
              category={category}
              setCategory={setCategory}
              offerText={offerText}
              setOfferText={setOfferText}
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

      <button
        type="button"
        className="btn-secondary !h-9 text-sm mt-4"
        disabled={reminderBusy || formsDisabled}
        onClick={() => void sendReminders()}
      >
        {reminderBusy ? 'Sending…' : "Send tomorrow's appointment reminders (utility)"}
      </button>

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

function WhatsAppStatusBlock({
  whatsapp,
  statusLabel,
  salonIdsSaved,
  apiSending,
}: {
  whatsapp: WaStatus;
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
        {salonIdsSaved && whatsapp.salonPhoneNumberId ? (
          <span className="text-muted">Salon Phone ID {whatsapp.salonPhoneNumberId}</span>
        ) : (
          <span className="text-muted">Salon Meta IDs not saved yet</span>
        )}
        {whatsapp.phoneNumberId ? (
          <span className="text-muted">Server Phone ID {whatsapp.phoneNumberId}</span>
        ) : null}
      </div>
      <div className="ai-insight text-[12px] text-secondary leading-relaxed">
        <b className="text-ink">LonSa does not own your WhatsApp number.</b> You connect your Meta Business account
        in <b className="text-ink">Meta API Setup</b> (Phone Number ID for webhooks). The Cloud API token stays on the
        API server only — campaigns and inbox share the same integration. Personalise broadcasts with customer name and
        offer; free-form replies belong in{' '}
        <Link to="/inbox" className="text-sky2 font-semibold">
          WhatsApp Inbox
        </Link>
        .
      </div>
      <p className="text-[11px] text-muted font-mono">
        Templates (env): {whatsapp.templates.utility} · {whatsapp.templates.marketing} · lang{' '}
        {whatsapp.defaultLanguage}
      </p>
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
      <div>
        <div className="card-t text-[14px] font-semibold text-ink">Campaign builder</div>
        <p className="card-s text-[12px] text-muted">
          Personalised with customer name, branch, and service · Meta templates required
        </p>
      </div>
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

function BroadcastForm({
  audience,
  setAudience,
  category,
  setCategory,
  offerText,
  setOfferText,
  broadcastBusy,
  downloadTemplate,
  onUpload,
  sendBroadcast,
  disabled,
  apiSending,
}: {
  audience: string;
  setAudience: (v: 'customers' | 'lapsed' | 'excel') => void;
  category: 'UTILITY' | 'MARKETING';
  setCategory: (v: 'UTILITY' | 'MARKETING') => void;
  offerText: string;
  setOfferText: (v: string) => void;
  broadcastBusy: boolean;
  downloadTemplate: () => void;
  onUpload: (f: File) => void;
  sendBroadcast: () => void;
  disabled?: boolean;
  apiSending: boolean;
}) {
  return (
    <div className="rounded-xl border border-line p-4 space-y-3">
      <h3 className="text-[13px] font-semibold text-ink">Broadcast</h3>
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
        <option value="MARKETING">Marketing template</option>
        <option value="UTILITY">Utility template</option>
      </select>
      <textarea
        className="inp text-sm min-h-[72px]"
        value={offerText}
        onChange={(e) => setOfferText(e.target.value)}
        placeholder="Offer line for template variable {{2}}"
        disabled={disabled}
      />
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

function RecentWhatsAppSends({ whatsapp }: { whatsapp: WaStatus }) {
  if (!whatsapp.recentMessages?.length) {
    return (
      <p className="text-[12px] text-muted mt-4 border-t border-line pt-4">
        No sends logged yet — run a test or broadcast (dry run still creates rows after migration 022).
      </p>
    );
  }
  return (
    <div className="mt-4 border-t border-line pt-4">
      <h3 className="text-[12px] font-semibold text-ink mb-2">Recent sends</h3>
      <ul className="text-[11px] text-muted space-y-1 max-h-32 overflow-y-auto">
        {whatsapp.recentMessages.slice(0, 12).map((m) => (
          <li key={m.id}>
            <span className="text-ink font-mono">{m.to}</span> · {m.template} ·{' '}
            <span className={m.status === 'FAILED' ? 'text-hot' : 'text-sky2'}>{m.status}</span>
            {m.error ? ` — ${m.error}` : null}
          </li>
        ))}
      </ul>
    </div>
  );
}