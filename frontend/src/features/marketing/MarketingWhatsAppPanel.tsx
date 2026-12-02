import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { useTenant } from '@/context/TenantContext';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import {
  CalendarCheck,
  Clock,
  FileSpreadsheet,
  FlaskConical,
  Link2,
  Send,
  Sparkles,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CORE_SALON_TEMPLATES,
  SALON_BOOKING_MARKETING_STARTERS,
  smartLinkUrl,
} from './waMarketingPresets';
import {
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
  salonDisplayPhoneNumber?: string | null;
  salonVerifiedName?: string | null;
  salonQualityRating?: string | null;
  salonConnectionMode?: string | null;
  orgSlug?: string | null;
};

type Props = {
  whatsapp: MarketingWaStatus;
  tplData: TemplatesApiResponse | null;
  totalCustomers: number;
  lapsedCount: number;
  whatsappCampaignCount: number;
  selectedTemplate: string;
  category: 'UTILITY' | 'MARKETING';
  onSelectTemplate: (name: string, cat?: 'UTILITY' | 'MARKETING') => void;
  onRefresh: () => void;
};

const BROADCAST_HEADERS = ['phone', 'name', 'offer'];

export function MarketingWhatsAppPanel({
  whatsapp,
  tplData,
  totalCustomers,
  lapsedCount,
  whatsappCampaignCount,
  selectedTemplate,
  category,
  onSelectTemplate,
  onRefresh,
}: Props) {
  const { orgName, orgSlug, branches } = useTenant();
  const orgKey = orgSlug ?? 'default';
  const branchLabel = branches[0]?.name ?? orgName ?? 'Your salon';
  const salonLabel = orgName ?? branchLabel;
  const guestUrl = smartLinkUrl(orgKey);

  const [testPhone, setTestPhone] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState<'day' | 'hour' | null>(null);
  const [audience, setAudience] = useState<'customers' | 'lapsed' | 'excel'>('customers');
  const [offerText, setOfferText] = useState(() =>
    SALON_BOOKING_MARKETING_STARTERS[0].buildOffer(salonLabel, guestUrl),
  );
  const [headerImageUrl, setHeaderImageUrl] = useState('');
  const [excelCount, setExcelCount] = useState<number>(0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    if (whatsapp.configured && whatsapp.dryRun) return 'Dry run mode';
    return 'Setup needed';
  }, [apiSending, salonIdsSaved, whatsapp.configured, whatsapp.dryRun]);

  const computedReach =
    audience === 'customers' ? totalCustomers : audience === 'lapsed' ? lapsedCount : excelCount;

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
    const label = kind === 'hour' ? '~1 hour before' : 'Tomorrow';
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
      audience,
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
    const errList = Array.isArray(json?.errors)
      ? (json.errors as { phone?: string; message?: string }[])
      : [];
    const firstReason = errList[0]?.message;
    setMessage(
      `Broadcast (${selectedTemplate}): ${json.sent ?? 0}/${json.total ?? 0} sent${
        json.dryRun ? ' (dry run)' : ''
      }${json.failed ? `, ${json.failed} failed` : ''}.`,
    );
    if (json.failed && firstReason) {
      setError(`Meta reason: ${firstReason}`);
    }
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
      setExcelCount(Math.max(0, records.length - 1));
      await sendBroadcast(records);
    } catch {
      setError('Could not read file — use the sample Excel template.');
    }
  }

  const formsDisabled = Boolean(whatsapp.migrationHint);
  const rawPreview =
    templateBodyPreview(activeTemplateObj) ||
    CORE_SALON_TEMPLATES.find((c) => c.name === selectedTemplate)?.body ||
    `Hi {{1}}! {{2}}`;

  const renderedPreview = rawPreview
    .replace(/\{\{1\}\}/g, 'Ananya')
    .replace(/\{\{2\}\}/g, offerText.trim() || `Enjoy 20% off at ${salonLabel}`)
    .replace(/\{\{3\}\}/g, 'Tomorrow 4:00 PM')
    .replace(/\{\{4\}\}/g, salonLabel)
    .replace(/\{\{5\}\}/g, guestUrl);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-stretch">
      <Card className="p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-[17px] font-bold text-ink">Campaign builder</h2>
                <span className={`chip-status ${apiSending ? 'chip-on' : ''}`}>{statusLabel}</span>
                {whatsapp.salonDisplayPhoneNumber ? (
                  <span className="chip-status !text-[11px] font-mono">
                    {whatsapp.salonDisplayPhoneNumber}
                    {whatsapp.salonVerifiedName ? ` · ${whatsapp.salonVerifiedName}` : ''}
                  </span>
                ) : null}
              </div>
              <p className="text-[12px] text-muted mt-0.5">
                {selectedTemplate} · {category}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SALON_BOOKING_MARKETING_STARTERS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="btn-ghost !h-8 !px-2.5 text-[11.5px] gap-1"
                  disabled={formsDisabled}
                  onClick={() => {
                    const mktName =
                      tplData?.assigned?.marketing || whatsapp.templates.marketing || 'salon_marketing';
                    onSelectTemplate(mktName, 'MARKETING');
                    setOfferText(s.buildOffer(salonLabel, guestUrl));
                  }}
                >
                  <Sparkles size={12} className="text-sky2" />
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="lbl">Audience</label>
              <select
                className="inp !h-10 text-sm w-full"
                value={audience}
                onChange={(e) => setAudience(e.target.value as 'customers' | 'lapsed' | 'excel')}
                disabled={formsDisabled}
              >
                <option value="customers">All customers · {totalCustomers}</option>
                <option value="lapsed">Lapsed 60+ days · {lapsedCount}</option>
                <option value="excel">Excel / CSV list</option>
              </select>
            </div>
            <div>
              <label className="lbl">Template</label>
              <select
                className="inp !h-10 text-sm font-mono w-full"
                value={selectedTemplate}
                onChange={(e) => onSelectTemplate(e.target.value)}
                disabled={formsDisabled}
              >
                {templateOptions.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.category}
                    {t.status ? ` · ${t.status}` : ''})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {needsImageHeader ? (
            <div>
              <label className="lbl">Header image URL (required by template)</label>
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
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="lbl !mb-0">Message / Offer</label>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  className="btn-ghost !h-6 !px-2 text-[10.5px]"
                  disabled={formsDisabled}
                  onClick={() => setOfferText((v) => `${v ? `${v} ` : ''}${salonLabel}`)}
                >
                  + Salon name
                </button>
                <button
                  type="button"
                  className="btn-ghost !h-6 !px-2 text-[10.5px]"
                  disabled={formsDisabled}
                  onClick={() => setOfferText((v) => `${v ? `${v} ` : ''}${guestUrl}`)}
                >
                  + Booking link
                </button>
              </div>
            </div>
            <textarea
              className="inp text-sm min-h-[104px]"
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              placeholder={`Invite guests to book at ${salonLabel} via ${guestUrl}`}
              disabled={formsDisabled}
            />
          </div>

          {selectedTemplate === 'hello_world' ? (
            <p className="text-[11.5px] rounded-xl border border-hot/30 bg-bg-glass px-3 py-2 text-hot">
              <b>hello_world</b> only works with Meta&apos;s public test number — switch to an approved salon template before launching.
            </p>
          ) : activeTemplateObj && activeTemplateObj.status !== 'APPROVED' ? (
            <p className="text-[11.5px] rounded-xl border border-hot/30 bg-bg-glass px-3 py-2 text-hot">
              Template <b>{selectedTemplate}</b> is currently <b>{activeTemplateObj.status}</b> in Meta WABA — opens Templates to review or fix.
            </p>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-line bg-bg-glass p-3.5">
              <div className="text-[11px] font-medium text-muted">Audience reach</div>
              <div className="text-[22px] font-extrabold text-ink tabular-nums mt-0.5 leading-tight">
                <AnimatedNumber value={computedReach} />
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-bg-glass p-3.5">
              <div className="text-[11px] font-medium text-muted">WhatsApp campaigns</div>
              <div className="text-[22px] font-extrabold text-ink tabular-nums mt-0.5 leading-tight">
                <AnimatedNumber value={whatsappCampaignCount} />
              </div>
            </div>
            <div
              className="rounded-2xl border p-3.5"
              style={{
                borderColor: 'rgba(var(--accent-rgb), 0.24)',
                background: 'linear-gradient(145deg, rgba(var(--accent-2-rgb), 0.08), rgba(var(--accent-rgb), 0.08))',
              }}
            >
              <div className="text-[11px] font-medium text-muted">Active template</div>
              <div className="text-[13.5px] font-bold text-ink font-mono truncate mt-1.5">
                {selectedTemplate}
              </div>
            </div>
          </div>

          {error ? <p className="text-sm text-hot">{error}</p> : null}
          {message ? <p className="text-sm font-semibold text-sky2">{message}</p> : null}
        </div>

        <div className="space-y-3 pt-2 border-t border-line">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <form onSubmit={(e) => void sendTest(e)} className="flex flex-wrap items-center gap-2">
              <input
                className="inp !h-9 text-sm !w-44"
                placeholder="Test mobile (10 digits)"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                disabled={formsDisabled}
              />
              <button
                type="submit"
                className="btn-ghost !h-9 text-sm gap-1.5"
                disabled={testBusy || formsDisabled || !testPhone.trim()}
              >
                <FlaskConical size={15} />
                {testBusy ? 'Sending…' : 'Send test'}
              </button>
            </form>

            {audience === 'excel' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-ghost !h-9 text-sm gap-1.5"
                  onClick={downloadTemplate}
                  disabled={formsDisabled}
                >
                  <FileSpreadsheet size={15} />
                  Sample Excel
                </button>
                <label
                  className={`btn-primary !h-9 text-sm cursor-pointer inline-flex items-center px-4 gap-1.5 ${
                    formsDisabled ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <Send size={14} />
                  {broadcastBusy ? 'Sending…' : 'Upload & launch'}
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
                className="btn-primary !h-9 text-sm gap-1.5"
                disabled={broadcastBusy || formsDisabled}
                onClick={() => void sendBroadcast()}
              >
                <Send size={15} />
                {broadcastBusy ? 'Launching…' : 'Launch campaign'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              className="btn-ghost !h-8 text-[12px] gap-1.5"
              disabled={reminderBusy !== null || formsDisabled}
              onClick={() => void sendReminders('hour')}
            >
              <Clock size={13} />
              {reminderBusy === 'hour' ? 'Sending…' : '~1h appointment reminders'}
            </button>
            <button
              type="button"
              className="btn-ghost !h-8 text-[12px] gap-1.5"
              disabled={reminderBusy !== null || formsDisabled}
              onClick={() => void sendReminders('day')}
            >
              <CalendarCheck size={13} />
              {reminderBusy === 'day' ? 'Sending…' : "Tomorrow's appointment reminders"}
            </button>
          </div>
        </div>
      </Card>

      {/* Live WhatsApp phone preview */}
      <div
        className="rounded-[30px] p-[6px] shadow-xl flex flex-col max-w-[340px] w-full mx-auto xl:mx-0"
        style={{
          background: 'linear-gradient(160deg, #1b102f 0%, #2a123f 100%)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
        }}
        aria-label="WhatsApp message preview"
      >
        <div className="rounded-[25px] overflow-hidden flex flex-col flex-1 bg-[#f3eff8] dark:bg-[#140d22]">
          <div
            className="px-4 py-3 flex items-center gap-2.5 text-white shrink-0"
            style={{ background: 'linear-gradient(135deg, #25113a 0%, #4b1352 100%)' }}
          >
            <Avatar name={salonLabel} color="#E0409B" size={32} />
            <div className="min-w-0">
              <div className="text-[13px] font-semibold truncate">{salonLabel}</div>
              <div className="text-[10.5px] text-white/70">WhatsApp Business · preview</div>
            </div>
          </div>

          <div
            className="flex-1 p-3.5 flex flex-col gap-2.5"
            style={{
              background:
                'linear-gradient(180deg, rgba(147, 51, 234, 0.06) 0%, rgba(224, 64, 155, 0.06) 100%)',
            }}
          >
            <div className="self-center px-2.5 py-0.5 rounded-full text-[9.5px] font-semibold uppercase tracking-wider bg-bg-glass text-muted border border-line">
              Today
            </div>

            {headerImageUrl.trim() ? (
              <div className="rounded-xl overflow-hidden border border-line bg-bg-glass-strong">
                <img src={headerImageUrl.trim()} alt="" className="w-full h-24 object-cover" />
              </div>
            ) : null}

            <div className="rounded-2xl rounded-tl-sm bg-bg-glass-strong border border-line p-3 shadow-sm text-[12px] text-ink leading-relaxed whitespace-pre-wrap break-words">
              {renderedPreview}
              <div className="text-[9.5px] text-muted text-right mt-1.5">Now</div>
            </div>

            <div className="rounded-xl bg-bg-glass-strong border border-line py-2 px-3 text-center text-[12px] font-semibold text-sky2 flex items-center justify-center gap-1.5 shadow-sm">
              <Link2 size={13} />
              Book now
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
