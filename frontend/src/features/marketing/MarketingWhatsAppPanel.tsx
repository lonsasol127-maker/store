import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Card } from '@/components/Card';
import { useTenant } from '@/context/TenantContext';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import {
  CalendarCheck,
  Clock,
  FileSpreadsheet,
  FlaskConical,
  Image as ImageIcon,
  IndianRupee,
  Send,
  Sparkles,
  Upload,
  UsersRound,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CORE_SALON_TEMPLATES,
  SALON_BOOKING_MARKETING_STARTERS,
  smartLinkUrl,
} from './waMarketingPresets';
import {
  templateBodyPreview,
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

type AudienceKey = 'customers' | 'inbox' | 'lapsed' | 'vip' | 'excel';

type Props = {
  whatsapp: MarketingWaStatus;
  tplData: TemplatesApiResponse | null;
  totalCustomers: number;
  lapsedCount: number;
  vipCount?: number;
  inboxCount?: number;
  whatsappCampaignCount: number;
  selectedTemplate: string;
  category: 'UTILITY' | 'MARKETING';
  onSelectTemplate: (name: string, cat?: 'UTILITY' | 'MARKETING') => void;
  onRefresh: () => void;
  onOpenTemplates?: () => void;
};

const BROADCAST_HEADERS = ['phone', 'name', 'offer'];

export function MarketingWhatsAppPanel({
  whatsapp,
  tplData,
  totalCustomers,
  lapsedCount,
  vipCount = 0,
  inboxCount = 0,
  whatsappCampaignCount,
  selectedTemplate,
  onSelectTemplate,
  onRefresh,
  onOpenTemplates,
}: Props) {
  const { orgName, orgSlug, branches } = useTenant();
  const orgKey = orgSlug ?? 'default';
  const branchLabel = branches[0]?.name ?? orgName ?? 'Your salon';
  const salonLabel = orgName ?? branchLabel;
  const guestUrl = smartLinkUrl(orgKey);

  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [sendMode, setSendMode] = useState<'template' | 'custom'>('template');
  const [audience, setAudience] = useState<AudienceKey>('customers');
  const [testPhone, setTestPhone] = useState('+91 ');
  const [offerText, setOfferText] = useState(
    () => `Hi {name}! ✨ We miss you at ${salonLabel}. Enjoy 20% off Hair Spa this week — book in 10 seconds: ${guestUrl}`,
  );

  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [headerImageUrl, setHeaderImageUrl] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);

  const [excelCount, setExcelCount] = useState(0);
  const [testBusy, setTestBusy] = useState(false);
  const [broadcastBusy, setBroadcastBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState<'day' | 'hour' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiWriting, setAiWriting] = useState(false);
  const aiTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (aiTimerRef.current !== null) window.clearInterval(aiTimerRef.current);
    };
  }, []);

  const allTemplates = tplData?.templates ?? [];
  const activeTemplateObj = useMemo(
    () => allTemplates.find((t) => t.name === selectedTemplate) ?? null,
    [allTemplates, selectedTemplate],
  );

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

  const effectiveCategory = activeTemplateObj?.category === 'UTILITY' ? 'UTILITY' : 'MARKETING';
  const formsDisabled = Boolean(whatsapp.migrationHint);

  const computedReach = useMemo(() => {
    if (audience === 'customers') return totalCustomers;
    if (audience === 'lapsed') return lapsedCount;
    if (audience === 'vip') return vipCount;
    if (audience === 'inbox') return inboxCount;
    return excelCount;
  }, [audience, totalCustomers, lapsedCount, vipCount, inboxCount, excelCount]);

  const smsSegments = Math.max(1, Math.ceil(offerText.trim().length / 160));
  const estCost = Math.round(
    computedReach * (channel === 'whatsapp' ? 0.78 : 0.21 * smsSegments),
  );
  const convRate = audience === 'lapsed' ? 0.18 : 0.12;
  const projectedRevenue = Math.round(computedReach * convRate * 1650);

  const rawTemplateText = useMemo(() => {
    if (channel === 'whatsapp' && sendMode === 'template') {
      return (
        templateBodyPreview(activeTemplateObj) ||
        CORE_SALON_TEMPLATES.find((c) => c.name === selectedTemplate)?.body ||
        offerText
      );
    }
    return offerText;
  }, [channel, sendMode, activeTemplateObj, selectedTemplate, offerText]);

  const renderedPreview = useMemo(() => {
    const cleanOffer = offerText.trim() || `Enjoy 20% off Hair Spa at ${salonLabel}: ${guestUrl}`;
    return rawTemplateText
      .replace(/\{\{1\}\}/g, 'Ananya')
      .replace(/\{\{2\}\}/g, cleanOffer)
      .replace(/\{\{3\}\}/g, 'Tomorrow 4:00 PM')
      .replace(/\{\{4\}\}/g, salonLabel)
      .replace(/\{\{5\}\}/g, guestUrl)
      .replace(/\{name\}/gi, 'Ananya')
      .replace(/\{branch\}|\{salon\}/gi, salonLabel)
      .replace(/\{link\}|\{url\}/gi, guestUrl);
  }, [rawTemplateText, offerText, salonLabel, guestUrl]);

  function writeWithAi() {
    if (channel === 'whatsapp' && sendMode === 'template') {
      setSendMode('custom');
    }
    if (aiTimerRef.current !== null) window.clearInterval(aiTimerRef.current);
    const options = [
      `Hi {name} ✨ It's been a while! Enjoy 25% off Hair Spa & Styling at ${salonLabel} till Sunday — book in 10 seconds: ${guestUrl}`,
      `Namaste {name}! 🌸 Wedding & festive season is here. Book a glow facial at ${salonLabel} and unlock a complimentary hair wash: ${guestUrl}`,
    ];
    const target = options[Math.floor(Math.random() * options.length)];
    let idx = 0;
    setAiWriting(true);
    setOfferText('');
    aiTimerRef.current = window.setInterval(() => {
      idx += 4;
      setOfferText(target.slice(0, idx));
      if (idx >= target.length) {
        if (aiTimerRef.current !== null) window.clearInterval(aiTimerRef.current);
        aiTimerRef.current = null;
        setAiWriting(false);
      }
    }, 18);
  }

  async function onPickPhoto(file: File) {
    setError(null);
    setMessage(null);
    setPhotoName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);

    setPhotoUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result ?? ''));
        r.onerror = () => reject(new Error('Could not read photo'));
        r.readAsDataURL(file);
      });
      const res = await apiFetch('/guest/media/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, folder: 'banner' }),
      });
      const json = (await res.json().catch(() => ({}))) as { publicUrl?: string; error?: { message?: string } };
      if (!res.ok || !json.publicUrl) {
        throw new Error(json?.error?.message ?? 'Could not upload photo for Meta delivery');
      }
      setHeaderImageUrl(json.publicUrl);
      setMessage('Photo uploaded and ready to send with WhatsApp.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Photo upload failed');
    } finally {
      setPhotoUploading(false);
    }
  }

  function clearPhoto() {
    setPhotoDataUrl('');
    setPhotoName('');
    setHeaderImageUrl('');
  }

  async function sendTest() {
    if (channel === 'sms') {
      setMessage(`SMS preview ready (${smsSegments} segment · DLT carrier setup required for live SMS).`);
      return;
    }
    const cleanPhone = testPhone.trim();
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      setError('Enter a valid test WhatsApp number with country code (e.g. +91 96067 96570).');
      return;
    }
    setTestBusy(true);
    setError(null);
    setMessage(null);
    const res = await apiFetch('/whatsapp/test', {
      method: 'POST',
      body: JSON.stringify({
        phone: cleanPhone,
        mode: sendMode,
        category: effectiveCategory,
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
        : sendMode === 'custom'
          ? 'Custom 24h WhatsApp test queued to Meta.'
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
    if (channel === 'sms') {
      setMessage(`SMS DLT preview prepared for ${computedReach} recipient(s). Connect an SMS DLT sender to dispatch.`);
      return;
    }
    setBroadcastBusy(true);
    setError(null);
    setMessage(null);
    const body: Record<string, unknown> = {
      mode: sendMode,
      category: effectiveCategory,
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
      `Broadcast (${sendMode === 'custom' ? '24h Custom' : selectedTemplate}): ${json.sent ?? 0}/${json.total ?? 0} sent${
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
    XLSX.utils.book_append_sheet(wb, ws, 'Recipients');
    XLSX.writeFile(wb, 'whatsapp-broadcast-template.xlsx');
  }

  async function onUploadExcel(file: File) {
    setError(null);
    setMessage(null);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
      const clean = rows
        .filter((r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim()))
        .map((r) => (r as unknown[]).map((c) => String(c ?? '')));
      setExcelCount(Math.max(0, clean.length - 1));
      await sendBroadcast(clean);
    } catch {
      setError('Could not read file — use the sample Excel template.');
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
      <Card className="p-6 space-y-4">
        {/* Card header: exact HTML Campaign builder + WhatsApp | SMS tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[15px] font-bold text-ink">Campaign builder</h2>
              {whatsapp.salonDisplayPhoneNumber ? (
                <span className="chip-status !text-[10.5px] font-mono">
                  {whatsapp.salonDisplayPhoneNumber}
                </span>
              ) : null}
            </div>
            <p className="text-[12px] text-muted mt-0.5">
              Attach photos, pick a Meta template, and send right from LonSa
            </p>
          </div>

          <div
            className="inline-flex p-1 rounded-xl border border-line bg-bg-glass text-xs"
            role="tablist"
            aria-label="Campaign channel"
          >
            <button
              type="button"
              role="tab"
              aria-selected={channel === 'whatsapp'}
              onClick={() => setChannel('whatsapp')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                channel === 'whatsapp'
                  ? 'bg-white text-[#1e6f99] shadow-sm dark:bg-white/15 dark:text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              WhatsApp
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={channel === 'sms'}
              onClick={() => setChannel('sms')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                channel === 'sms'
                  ? 'bg-white text-[#1e6f99] shadow-sm dark:bg-white/15 dark:text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              SMS
            </button>
          </div>
        </div>

        {/* Mode bar matching LonSa HTML: Meta-Approved Template | Custom Photo / Message + Template <select> + + New */}
        {channel === 'whatsapp' ? (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSendMode('template')}
              className={`px-3 py-1 rounded-full text-[11.5px] font-semibold transition ${
                sendMode === 'template'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-muted hover:text-ink'
              }`}
            >
              Meta-Approved Template
            </button>
            <button
              type="button"
              onClick={() => setSendMode('custom')}
              className={`px-3 py-1 rounded-full text-[11.5px] font-semibold transition ${
                sendMode === 'custom'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-muted hover:text-ink'
              }`}
            >
              Custom Photo / Message (24h Inbox)
            </button>

            {sendMode === 'template' ? (
              <div className="flex items-center gap-2 sm:ml-auto w-full sm:w-auto">
                <select
                  className="inp !h-9 !py-1 text-[12.5px] flex-1 sm:w-auto min-w-[200px]"
                  value={selectedTemplate}
                  onChange={(e) => onSelectTemplate(e.target.value)}
                  disabled={formsDisabled}
                >
                  {templateOptions.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.status ?? t.category})
                    </option>
                  ))}
                </select>
                {onOpenTemplates ? (
                  <button
                    type="button"
                    className="btn-ghost !h-9 !px-3 text-xs shrink-0"
                    onClick={onOpenTemplates}
                  >
                    + New
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 2-column form: Audience & Test WhatsApp number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="lbl">Audience</label>
            <select
              className="inp"
              value={audience}
              onChange={(e) => setAudience(e.target.value as AudienceKey)}
              disabled={formsDisabled}
            >
              <option value="customers">All customers · {totalCustomers}</option>
              <option value="inbox">WhatsApp Inbox contacts · {inboxCount}</option>
              <option value="lapsed">Lapsed 60+ days · {lapsedCount}</option>
              <option value="vip">VIP / Platinum &amp; Gold · {vipCount}</option>
              <option value="excel">Excel / CSV list · {excelCount}</option>
            </select>
          </div>
          <div>
            <label className="lbl">Test WhatsApp number</label>
            <input
              className="inp"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="+91 96067 96570"
              disabled={formsDisabled}
            />
          </div>

          {/* Attach photo (optional) dashed card */}
          {channel === 'whatsapp' ? (
            <div className="sm:col-span-2">
              <label className="lbl">Attach photo (optional)</label>
              <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/70 dark:bg-white/5">
                {photoDataUrl || headerImageUrl ? (
                  <img
                    src={photoDataUrl || headerImageUrl}
                    alt="Campaign header"
                    className="w-12 h-12 rounded-xl object-cover border border-line shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl grid place-items-center bg-white dark:bg-white/10 border border-line text-slate-400 shrink-0">
                    <ImageIcon size={20} />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="text-[12.5px] font-semibold text-ink truncate">
                    {photoUploading
                      ? `Uploading ${photoName || 'photo'}…`
                      : photoName || 'Upload a salon offer, service, or before/after photo'}
                  </div>
                  <div className="text-[11px] text-muted">
                    {headerImageUrl
                      ? 'Uploaded & ready for WhatsApp templates / 24h photo messages'
                      : 'JPG, PNG or WEBP · stays on $0 free tier'}
                  </div>
                </div>

                <label className="btn-ghost !h-8 !px-3 text-xs cursor-pointer gap-1.5 shrink-0">
                  <Upload size={13} />
                  {photoDataUrl || headerImageUrl ? 'Change' : 'Choose Photo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={formsDisabled || photoUploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void onPickPhoto(f);
                    }}
                  />
                </label>
                {photoDataUrl || headerImageUrl ? (
                  <button type="button" className="btn-ghost !h-8 !px-2.5 text-xs" onClick={clearPhoto}>
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Message / Offer */}
          <div className="sm:col-span-2">
            <div className="flex justify-between items-center mb-1.5">
              <label className="lbl !mb-0">
                {channel === 'whatsapp' && sendMode === 'template' ? 'Offer / variable text (fills template)' : 'Message'}
              </label>
              <button
                type="button"
                className="text-[12px] font-semibold text-hot inline-flex items-center gap-1 hover:opacity-80"
                disabled={formsDisabled}
                onClick={writeWithAi}
              >
                <Sparkles size={13} />
                {aiWriting ? 'Writing…' : 'Write with AI'}
              </button>
            </div>
            <textarea
              className="inp text-sm"
              rows={3}
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              disabled={formsDisabled}
              placeholder={`Invite guests to book at ${salonLabel} via ${guestUrl}`}
            />
          </div>
        </div>

        {/* Template warning if hello_world or unapproved */}
        {channel === 'whatsapp' && sendMode === 'template' && selectedTemplate === 'hello_world' ? (
          <p className="text-[11.5px] rounded-xl border border-hot/30 bg-bg-glass px-3 py-2 text-hot">
            <b>hello_world</b> only works with Meta&apos;s public test number — pick an approved salon template.
          </p>
        ) : channel === 'whatsapp' &&
          sendMode === 'template' &&
          activeTemplateObj &&
          activeTemplateObj.status !== 'APPROVED' ? (
          <p className="text-[11.5px] rounded-xl border border-hot/30 bg-bg-glass px-3 py-2 text-hot">
            Template <b>{selectedTemplate}</b> is currently <b>{activeTemplateObj.status}</b> in Meta WABA — wait for approval or click <b>+ New</b>.
          </p>
        ) : null}

        {/* 3 Exact HTML KPI Cards: Reach (#3598CB), Est. cost (#7B5CFF), Projected revenue (#D13095) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div
            className="rounded-2xl p-3.5"
            style={{
              background: 'color-mix(in srgb, #3598CB 7%, var(--bg-glass-strong))',
              border: '1px solid color-mix(in srgb, #3598CB 18%, transparent)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
              <UsersRound size={13} style={{ color: '#3598CB' }} />
              Reach
            </div>
            <div className="font-display font-extrabold text-[18px] text-ink mt-1 tabular-nums">
              <AnimatedNumber value={computedReach} />
            </div>
          </div>

          <div
            className="rounded-2xl p-3.5"
            style={{
              background: 'color-mix(in srgb, #7B5CFF 7%, var(--bg-glass-strong))',
              border: '1px solid color-mix(in srgb, #7B5CFF 18%, transparent)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
              <IndianRupee size={13} style={{ color: '#7B5CFF' }} />
              Est. cost{whatsappCampaignCount > 0 ? ` · ${whatsappCampaignCount} sent` : ''}
            </div>
            <div className="font-display font-extrabold text-[18px] text-ink mt-1 tabular-nums">
              ₹{estCost.toLocaleString('en-IN')}
            </div>
          </div>

          <div
            className="rounded-2xl p-3.5"
            style={{
              background: 'color-mix(in srgb, #D13095 7%, var(--bg-glass-strong))',
              border: '1px solid color-mix(in srgb, #D13095 18%, transparent)',
            }}
          >
            <div className="flex items-center gap-1.5 text-[11.5px] text-muted">
              <Sparkles size={13} style={{ color: '#D13095' }} />
              Projected revenue
            </div>
            <div className="font-display font-extrabold text-[18px] text-ink mt-1 tabular-nums">
              ₹{projectedRevenue.toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {error ? <p className="text-sm text-hot">{error}</p> : null}
        {message ? <p className="text-sm font-semibold text-[#1e6f99] dark:text-sky-300">{message}</p> : null}

        {/* Bottom action row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-ghost !h-8 text-[11.5px] gap-1"
              disabled={reminderBusy !== null || formsDisabled}
              onClick={() => void sendReminders('hour')}
            >
              <Clock size={12} />
              {reminderBusy === 'hour' ? 'Sending…' : '~1h reminders'}
            </button>
            <button
              type="button"
              className="btn-ghost !h-8 text-[11.5px] gap-1"
              disabled={reminderBusy !== null || formsDisabled}
              onClick={() => void sendReminders('day')}
            >
              <CalendarCheck size={12} />
              {reminderBusy === 'day' ? 'Sending…' : "Tomorrow's reminders"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {audience === 'excel' ? (
              <>
                <button
                  type="button"
                  className="btn-ghost !h-9 text-xs gap-1.5"
                  onClick={downloadTemplate}
                  disabled={formsDisabled}
                >
                  <FileSpreadsheet size={14} />
                  Sample Excel
                </button>
                <label
                  className="h-9 px-4 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    background: 'linear-gradient(135deg, #43a7da, #3598CB 50%, #2a7fae)',
                    boxShadow: '0 8px 22px -8px rgba(53, 152, 203, 0.7)',
                  }}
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
                      if (f) void onUploadExcel(f);
                    }}
                  />
                </label>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-ghost !h-9 text-sm gap-1.5"
                  disabled={testBusy || formsDisabled}
                  onClick={() => void sendTest()}
                >
                  <FlaskConical size={15} />
                  {testBusy ? 'Sending…' : 'Send test'}
                </button>
                <button
                  type="button"
                  className="h-9 px-4 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-1.5 transition hover:-translate-y-0.5 disabled:opacity-50"
                  style={{
                    background: 'linear-gradient(135deg, #43a7da, #3598CB 50%, #2a7fae)',
                    boxShadow: '0 8px 22px -8px rgba(53, 152, 203, 0.7)',
                  }}
                  disabled={broadcastBusy || formsDisabled}
                  onClick={() => void sendBroadcast()}
                >
                  <Send size={15} />
                  {broadcastBusy ? 'Launching…' : `Launch campaign (${computedReach})`}
                </button>
              </>
            )}
          </div>
        </div>
      </Card>

      {/* Right Column: Exact HTML Phone Preview (#120c16 bezel, #0b5c4c header, #e9ded4 screen) */}
      <div className="flex justify-center">
        <div
          className="w-[270px] rounded-[38px] p-[10px]"
          style={{
            background: '#120c16',
            boxShadow: '0 0 0 2px #2a1f2e, 0 30px 70px -20px rgba(0, 0, 0, 0.4)',
          }}
          aria-label="Campaign phone preview"
        >
          {channel === 'whatsapp' ? (
            <div className="rounded-[30px] overflow-hidden min-h-[440px] flex flex-col" style={{ background: '#e9ded4' }}>
              <div
                className="px-3.5 pt-[22px] pb-2.5 flex items-center gap-2.5 text-white shrink-0"
                style={{ background: '#0b5c4c' }}
              >
                <div
                  className="w-8 h-8 rounded-full grid place-items-center text-[13px] font-extrabold text-white shrink-0"
                  style={{
                    background: 'conic-gradient(from 210deg, #3598CB, #D13095, #FF8A4C, #3598CB)',
                  }}
                >
                  {salonLabel.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold truncate text-white">{salonLabel}</div>
                  <div className="text-[10.5px] opacity-75 text-white">Business account · verified</div>
                </div>
              </div>

              <div className="p-3 space-y-2 flex-1">
                <div className="text-center">
                  <span className="text-[10px] bg-white/70 rounded-md px-2 py-0.5 text-slate-500 font-semibold">
                    TODAY
                  </span>
                </div>
                <div
                  className="max-w-[90%] rounded-[12px] rounded-tl-[3px] bg-white p-2.5 text-[12px] leading-snug whitespace-pre-wrap break-words"
                  style={{ color: '#1e2433', boxShadow: '0 1px 1px rgba(0, 0, 0, 0.08)' }}
                >
                  {photoDataUrl || headerImageUrl ? (
                    <img
                      src={photoDataUrl || headerImageUrl}
                      alt=""
                      className="w-full h-28 object-cover rounded-lg mb-2"
                    />
                  ) : null}
                  {renderedPreview}
                  <div className="text-[9.5px] text-slate-400 text-right mt-1">6:00 PM</div>
                </div>
                <div
                  className="max-w-[90%] rounded-[12px] bg-white py-2 text-center text-[12.5px] font-semibold"
                  style={{ color: '#0b8f75', boxShadow: '0 1px 1px rgba(0, 0, 0, 0.08)' }}
                >
                  📅 Book now
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-[30px] overflow-hidden min-h-[440px] flex flex-col bg-white">
              <div className="px-4 pt-6 pb-3 text-center border-b border-slate-100">
                <div
                  className="w-10 h-10 rounded-full mx-auto grid place-items-center text-white font-bold text-sm"
                  style={{ background: '#3598CB' }}
                >
                  LS
                </div>
                <div className="text-[12px] font-semibold mt-1 text-slate-900">LONSA-S</div>
              </div>
              <div className="p-3 flex-1 bg-white">
                <div
                  className="rounded-xl p-2.5 text-[12px] leading-snug whitespace-pre-wrap break-words"
                  style={{ background: '#e7e9ee', color: '#1e2433' }}
                >
                  {renderedPreview.slice(0, 320)}
                </div>
                <div className="text-[10px] text-slate-400 mt-1.5 ml-1">
                  {smsSegments} SMS segment(s) · DLT approved
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
