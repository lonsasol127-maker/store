import { apiFetch } from '@/lib/api';
import { CheckCircle2, Plus, RefreshCw, Send, Sparkles, Trash2 } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import {
  CORE_SALON_TEMPLATES,
  SALON_TEMPLATE_IDEAS,
  smartLinkUrl,
  type SalonTemplateIdea,
} from './waMarketingPresets';

export type MetaTemplateComponent = {
  type?: string;
  format?: string;
  text?: string;
};

export type MetaTemplateItem = {
  id?: string;
  name: string;
  category: string;
  language?: string;
  status: string;
  rejected_reason?: string;
  components?: MetaTemplateComponent[];
};

export type TemplateAssignments = {
  appointmentConfirmed?: string;
  appointmentReminder?: string;
  marketing?: string;
};

export type TemplatesApiResponse = {
  templates: MetaTemplateItem[];
  assigned: TemplateAssignments;
  dryRun: boolean;
  wabaConfigured: boolean;
  hint?: string;
};

type Props = {
  orgSlug: string;
  orgName: string;
  data: TemplatesApiResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onPickForSend: (tpl: { name: string; category: 'MARKETING' | 'UTILITY' }) => void;
};

function statusBadgeClass(status: string) {
  const s = status.toUpperCase();
  if (s === 'APPROVED') return '!bg-emerald-100 !text-emerald-800 dark:!bg-emerald-950/60 dark:!text-emerald-300';
  if (s === 'PENDING') return '!bg-amber-100 !text-amber-800 dark:!bg-amber-950/60 dark:!text-amber-200';
  if (s === 'REJECTED') return '!bg-red-100 !text-red-800 dark:!bg-red-950/60 dark:!text-red-300';
  return '';
}

export function templateBodyPreview(tpl?: MetaTemplateItem | null): string {
  const body = tpl?.components?.find((c) => String(c.type ?? '').toUpperCase() === 'BODY');
  return body?.text ?? '';
}

export function templateHasImageHeader(tpl?: MetaTemplateItem | null): boolean {
  const hdr = tpl?.components?.find((c) => String(c.type ?? '').toUpperCase() === 'HEADER');
  return String(hdr?.format ?? '').toUpperCase() === 'IMAGE';
}

export function WhatsAppTemplateManager({
  orgSlug,
  orgName,
  data,
  loading,
  onRefresh,
  onPickForSend,
}: Props) {
  const templates = data?.templates ?? [];
  const assigned = data?.assigned ?? {};
  const guestUrl = smartLinkUrl(orgSlug);
  const salonName = orgName || 'Your Salon';

  const [tab, setTab] = useState<'list' | 'create'>('list');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [newName, setNewName] = useState('festive_glow_offer');
  const [newCategory, setNewCategory] = useState<'MARKETING' | 'UTILITY'>('MARKETING');
  const [newLanguage, setNewLanguage] = useState('en');
  const [newHeader, setNewHeader] = useState('Festive Glow Offer');
  const [newBody, setNewBody] = useState(
    `Hi {{1}} ✨\n\nCelebrate with our seasonal salon glow package at ${salonName}: {{2}}.\n\nReserve your preferred stylist slot before seats fill. Reply STOP to opt out.`,
  );
  const [newFooter, setNewFooter] = useState('Reply STOP to opt out');
  const [includeButton, setIncludeButton] = useState(true);

  function applyIdea(idea: SalonTemplateIdea) {
    setNewName(idea.name);
    setNewCategory(idea.category);
    setNewHeader(idea.headerText);
    setNewBody(idea.body);
    setNewFooter(idea.footerText);
    setIncludeButton(idea.includeButton);
    setErrMsg(null);
  }

  const templateByName = useMemo(() => {
    const map = new Map<string, MetaTemplateItem>();
    for (const t of templates) {
      const prev = map.get(t.name);
      if (!prev || t.status === 'APPROVED') map.set(t.name, t);
    }
    return map;
  }, [templates]);

  const missingCoreNames = useMemo(
    () =>
      CORE_SALON_TEMPLATES.filter((c) => {
        if (templateByName.has(c.name)) return false;
        const override = assigned[c.key];
        if (override && override !== 'hello_world' && templateByName.has(override)) return false;
        const alt = [`${c.name}_v2`, `${c.name}_v3`, `${c.name}_salon`].some((n) => templateByName.has(n));
        return !alt;
      }).map((c) => c.name),
    [templateByName, assigned],
  );

  async function createSalonBundle(names?: string[]) {
    setBusy(true);
    setErrMsg(null);
    setNotice(null);
    const res = await apiFetch('/whatsapp/templates', {
      method: 'POST',
      body: JSON.stringify({ preset: 'salon_bundle', names }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErrMsg(json?.error?.message ?? 'Could not create templates on Meta.');
      return;
    }
    const createdCount = Array.isArray(json.created) ? json.created.length : 0;
    const skippedCount = Array.isArray(json.skipped) ? json.skipped.length : 0;
    const firstErr = Array.isArray(json.errors) && json.errors[0]?.message;
    if (firstErr) {
      setErrMsg(firstErr);
    } else if (json.dryRun) {
      setNotice(`Dry run: ${createdCount} salon template(s) validated.`);
    } else {
      setNotice(
        `Submitted ${createdCount} core template(s) to Meta${skippedCount ? ` (${skippedCount} already existed)` : ''}. Click Sync Meta in 30–60s to check approval.`,
      );
    }
    onRefresh();
  }

  async function createCustomTemplate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    setNotice(null);
    const res = await apiFetch('/whatsapp/templates', {
      method: 'POST',
      body: JSON.stringify({
        name: newName.trim().toLowerCase(),
        category: newCategory,
        language: newLanguage.trim() || 'en',
        headerText: newHeader.trim() || undefined,
        body: newBody.trim(),
        footerText: newFooter.trim() || undefined,
        buttonText: includeButton ? 'Book now' : undefined,
        buttonUrl: includeButton ? guestUrl : undefined,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErrMsg(json?.error?.message ?? 'Could not submit template.');
      return;
    }
    setNotice(
      json.dryRun
        ? `Dry run: template "${json.name}" validated.`
        : `Submitted "${json.name}" to Meta (${json.status ?? 'PENDING'}).`,
    );
    setTab('list');
    onRefresh();
  }

  async function deleteTemplate(tpl: MetaTemplateItem) {
    setBusy(true);
    setErrMsg(null);
    setNotice(null);
    const params = new URLSearchParams({ name: tpl.name });
    if (tpl.id && !tpl.id.startsWith('dry_')) params.set('hsmId', tpl.id);
    const res = await apiFetch(`/whatsapp/templates?${params.toString()}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    setConfirmDelete(null);
    if (!res.ok) {
      setErrMsg(json?.error?.message ?? `Could not delete "${tpl.name}".`);
      return;
    }
    setNotice(
      json.dryRun
        ? `Dry run: removed "${tpl.name}" locally.`
        : `Deleted template "${tpl.name}" from Meta WABA.`,
    );
    onRefresh();
  }

  async function replaceRejectedCore(tpl: MetaTemplateItem, core: (typeof CORE_SALON_TEMPLATES)[number]) {
    setBusy(true);
    setErrMsg(null);
    setNotice(null);

    const delParams = new URLSearchParams({ name: tpl.name });
    if (tpl.id && !tpl.id.startsWith('dry_')) delParams.set('hsmId', tpl.id);
    await apiFetch(`/whatsapp/templates?${delParams.toString()}`, { method: 'DELETE' }).catch(() => null);

    const candidates = [core.name, `${core.name}_v2`, `${core.name}_v3`].filter(
      (n) => !templates.some((existing) => existing.name === n && existing.status !== 'REJECTED'),
    );

    let createdName: string | null = null;
    let lastError = 'Could not recreate template.';

    for (const candidateName of candidates) {
      const res = await apiFetch('/whatsapp/templates', {
        method: 'POST',
        body: JSON.stringify({
          name: candidateName,
          category: core.category,
          language: tpl.language || 'en',
          body: core.body,
          bodyExamples: core.bodyExamples.map((v) =>
            v.replace('Your Salon', salonName).replace('https://www.lonsa.in/s/your-salon', guestUrl),
          ),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        createdName = json.name ?? candidateName;
        break;
      }
      lastError = json?.error?.message ?? lastError;
    }

    if (!createdName) {
      setBusy(false);
      setErrMsg(lastError);
      onRefresh();
      return;
    }

    await apiFetch('/whatsapp/templates/assignments', {
      method: 'PATCH',
      body: JSON.stringify({ [core.key]: createdName }),
    });
    setBusy(false);
    setNotice(`Created updated template "${createdName}" and assigned it to ${core.label}.`);
    onPickForSend({ name: createdName, category: core.category });
    onRefresh();
  }

  async function assignRole(
    key: 'appointmentConfirmed' | 'appointmentReminder' | 'marketing',
    value: string,
  ) {
    setErrMsg(null);
    const res = await apiFetch('/whatsapp/templates/assignments', {
      method: 'PATCH',
      body: JSON.stringify({ [key]: value }),
    });
    if (!res.ok) {
      setErrMsg('Could not save template mapping.');
      return;
    }
    setNotice(`Assigned "${value}" cleanly.`);
    onRefresh();
  }

  const livePreviewBody = newBody
    .replace(/\{\{1\}\}/g, 'Ananya')
    .replace(/\{\{2\}\}/g, '20% off Hair Spa & Styling')
    .replace(/\{\{3\}\}/g, 'Tomorrow 4:00 PM')
    .replace(/\{\{4\}\}/g, salonName)
    .replace(/\{\{5\}\}/g, guestUrl);

  return (
    <div className="space-y-4 min-w-0">
      {/* Clean top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex p-1 rounded-xl border border-line bg-bg-glass text-xs">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition ${
              tab === 'list'
                ? 'bg-white text-ink shadow-sm dark:bg-white/15'
                : 'text-muted hover:text-ink'
            }`}
          >
            Meta Templates ({templates.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition inline-flex items-center gap-1 ${
              tab === 'create'
                ? 'bg-white text-ink shadow-sm dark:bg-white/15'
                : 'text-muted hover:text-ink'
            }`}
          >
            <Plus size={13} />
            Request New Template
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-ghost !h-8 !px-3 text-xs gap-1.5"
            onClick={onRefresh}
            disabled={loading || busy}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Sync Meta
          </button>
          {missingCoreNames.length > 0 ? (
            <button
              type="button"
              className="h-8 px-3 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
              style={{
                background: 'linear-gradient(135deg, #43a7da, #3598CB 50%, #2a7fae)',
                boxShadow: '0 6px 18px -6px rgba(53, 152, 203, 0.7)',
              }}
              onClick={() => void createSalonBundle(missingCoreNames)}
              disabled={busy}
            >
              <Sparkles size={13} />
              Create {missingCoreNames.length === 3 ? '3 core templates' : `${missingCoreNames.length} missing core`}
            </button>
          ) : null}
        </div>
      </div>

      {data?.hint ? (
        <p className="text-[12px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {data.hint}
        </p>
      ) : null}
      {errMsg ? (
        <p className="text-[12px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{errMsg}</p>
      ) : null}
      {notice ? (
        <p className="text-[12px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
          {notice}
        </p>
      ) : null}

      {tab === 'list' ? (
        <div className="space-y-4">
          {/* Core 3 Automation Slots */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2">
              Required Salon Automation Templates
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {CORE_SALON_TEMPLATES.map((core) => {
                const rawAssigned = assigned[core.key];
                const altMatch = [`${core.name}_v2`, `${core.name}_v3`, `${core.name}_salon`].find((n) =>
                  templateByName.has(n),
                );
                const resolvedName =
                  rawAssigned && rawAssigned !== 'hello_world' && templateByName.has(rawAssigned)
                    ? rawAssigned
                    : templateByName.has(core.name)
                      ? core.name
                      : altMatch ?? core.name;
                const metaTpl = templateByName.get(resolvedName);
                const usableInCat = templates.filter(
                  (t) => t.category === core.category && t.name !== 'hello_world',
                );

                return (
                  <div
                    key={core.key}
                    className="rounded-2xl border border-line bg-bg-glass p-3.5 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-ink">{core.label}</span>
                        <span
                          className={`chip-status text-[9.5px] shrink-0 ${
                            metaTpl ? statusBadgeClass(metaTpl.status) : '!bg-slate-100 !text-slate-600'
                          }`}
                        >
                          {metaTpl ? metaTpl.status : 'NOT CREATED'}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted leading-snug">{core.description}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {usableInCat.length > 0 ? (
                        <select
                          className="inp !h-8 text-[11.5px] font-mono flex-1 min-w-0"
                          value={metaTpl ? metaTpl.name : resolvedName}
                          onChange={(e) => void assignRole(core.key, e.target.value)}
                          disabled={busy}
                        >
                          {!usableInCat.some((t) => t.name === (metaTpl ? metaTpl.name : resolvedName)) ? (
                            <option value={resolvedName}>{resolvedName}</option>
                          ) : null}
                          {usableInCat.map((t) => (
                            <option key={`${t.name}-${t.language ?? 'en'}`} value={t.name}>
                              {t.name} ({t.status})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="font-mono text-[11px] text-ink bg-white/70 dark:bg-white/5 border border-line px-2.5 py-1 rounded-lg flex-1 truncate">
                          {core.name}
                        </span>
                      )}

                      {!metaTpl ? (
                        <button
                          type="button"
                          className="btn-primary !h-8 !px-2.5 text-[11px] shrink-0"
                          onClick={() => void createSalonBundle([core.name])}
                          disabled={busy}
                        >
                          Create
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* All Synced WABA Templates */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2">
              Your Connected Meta Account Templates ({templates.length})
            </p>
            {templates.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-2.5 max-h-[280px] overflow-y-auto pr-0.5">
                {templates.map((t) => {
                  const key = `${t.id ?? t.name}-${t.language ?? 'en'}`;
                  const body = templateBodyPreview(t);
                  const cat = t.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
                  const matchedCore = CORE_SALON_TEMPLATES.find(
                    (c) => t.name === c.name || t.name.startsWith(`${c.name}_v`),
                  );
                  const isHelloWorld = t.name === 'hello_world';
                  const hasRealRejection =
                    Boolean(t.rejected_reason) && String(t.rejected_reason).toUpperCase() !== 'NONE';

                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-line bg-bg-glass p-3 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[12px] font-semibold text-ink truncate">
                            {t.name}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="chip-status text-[9px]">{cat}</span>
                            <span className="chip-status text-[9px]">{t.language || 'en'}</span>
                            <span className={`chip-status text-[9px] ${statusBadgeClass(t.status)}`}>
                              {t.status}
                            </span>
                          </div>
                        </div>
                        {body ? (
                          <p className="text-[11px] text-muted mt-1 line-clamp-2 whitespace-pre-wrap break-words">
                            {body}
                          </p>
                        ) : null}
                        {isHelloWorld ? (
                          <p className="text-[10.5px] text-amber-700 mt-1">
                            Meta sandbox test-number only (#131058) — use salon templates on live numbers.
                          </p>
                        ) : null}
                        {hasRealRejection ? (
                          <p className="text-[10.5px] text-hot mt-1">Rejected: {t.rejected_reason}</p>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-line/60">
                        {t.status === 'REJECTED' && matchedCore ? (
                          <button
                            type="button"
                            className="text-[11px] text-sky2 font-semibold inline-flex items-center gap-1 hover:underline"
                            onClick={() => void replaceRejectedCore(t, matchedCore)}
                            disabled={busy}
                          >
                            <Sparkles size={12} />
                            Fix &amp; recreate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="text-[11px] text-[#1e6f99] dark:text-sky-300 font-semibold inline-flex items-center gap-1 hover:underline"
                            onClick={() => onPickForSend({ name: t.name, category: cat })}
                          >
                            <CheckCircle2 size={12} />
                            Use in Campaign
                          </button>
                        )}

                        {confirmDelete === key ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              className="text-[10.5px] font-semibold text-hot hover:underline"
                              onClick={() => void deleteTemplate(t)}
                              disabled={busy}
                            >
                              Confirm delete
                            </button>
                            <button
                              type="button"
                              className="text-[10.5px] text-muted"
                              onClick={() => setConfirmDelete(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="text-[10.5px] text-muted hover:text-hot inline-flex items-center gap-1"
                            onClick={() => setConfirmDelete(key)}
                            disabled={busy}
                          >
                            <Trash2 size={12} />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-muted">
                No templates synced from Meta yet. Click <b>Create 3 core templates</b> above or switch to{' '}
                <b>Request New Template</b>.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Tab 2: Request New Template (2-col clean composer + live WhatsApp preview) */
        <form onSubmit={(e) => void createCustomTemplate(e)} className="grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-5 items-start">
          <div className="space-y-3.5">
            <div>
              <label className="lbl mb-1.5">1-Click Salon Presets (Meta-compliant)</label>
              <div className="flex flex-wrap gap-1.5">
                {SALON_TEMPLATE_IDEAS.map((idea) => (
                  <button
                    key={idea.name}
                    type="button"
                    className={`btn-ghost !h-7 !px-2.5 text-[11px] gap-1 ${
                      newName === idea.name ? '!border-[#3598CB] !text-ink font-semibold' : ''
                    }`}
                    onClick={() => applyIdea(idea)}
                  >
                    <Sparkles size={11} className="text-[#D13095]" />
                    {idea.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="lbl">Template name</label>
                <input
                  className="inp !h-9 text-xs font-mono"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="festive_glow_offer"
                  required
                />
              </div>
              <div>
                <label className="lbl">Category</label>
                <select
                  className="inp !h-9 text-xs"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as 'MARKETING' | 'UTILITY')}
                >
                  <option value="MARKETING">Marketing (Offers)</option>
                  <option value="UTILITY">Utility (Reminders)</option>
                </select>
              </div>
              <div>
                <label className="lbl">Language</label>
                <select
                  className="inp !h-9 text-xs"
                  value={newLanguage}
                  onChange={(e) => setNewLanguage(e.target.value)}
                >
                  <option value="en">English (en)</option>
                  <option value="en_US">English US (en_US)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="lbl">Header text (optional)</label>
              <input
                className="inp !h-9 text-xs"
                value={newHeader}
                onChange={(e) => setNewHeader(e.target.value)}
                placeholder={`e.g. ${salonName} Offer`}
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <label className="lbl !mb-0">Body message</label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    className="btn-ghost !h-6 !px-2 text-[10.5px]"
                    onClick={() => setNewBody((b) => `${b} {{1}}`)}
                  >
                    + {'{{1}}'} Guest name
                  </button>
                  <button
                    type="button"
                    className="btn-ghost !h-6 !px-2 text-[10.5px]"
                    onClick={() => setNewBody((b) => `${b} {{2}}`)}
                  >
                    + {'{{2}}'} Offer / note
                  </button>
                </div>
              </div>
              <textarea
                className="inp text-xs min-h-[100px]"
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                required
              />
              <p className="text-[10.5px] text-muted mt-1">
                Meta tip: keep variables sequential (&#123;&#123;1&#125;&#125;, &#123;&#123;2&#125;&#125;) and end with normal text, never a bare variable.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="lbl">Footer (optional)</label>
                <input
                  className="inp !h-9 text-xs"
                  value={newFooter}
                  onChange={(e) => setNewFooter(e.target.value)}
                  placeholder="Reply STOP to opt out"
                />
              </div>
              <label className="flex items-center gap-2 text-[11.5px] text-ink mt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeButton}
                  onChange={(e) => setIncludeButton(e.target.checked)}
                />
                Add &quot;Book now&quot; Smart Link CTA
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className="btn-ghost !h-9 text-xs" onClick={() => setTab('list')}>
                Back to list
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-9 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                style={{
                  background: 'linear-gradient(135deg, #43a7da, #3598CB 50%, #2a7fae)',
                  boxShadow: '0 8px 22px -8px rgba(53, 152, 203, 0.7)',
                }}
              >
                <Send size={13} />
                {busy ? 'Submitting to Meta…' : 'Submit to Meta for Approval'}
              </button>
            </div>
          </div>

          {/* Right: Live Meta Template Preview */}
          <div
            className="rounded-3xl p-2.5"
            style={{ background: '#120c16', boxShadow: '0 0 0 1px #2a1f2e' }}
          >
            <div className="rounded-2xl overflow-hidden flex flex-col" style={{ background: '#e9ded4', minHeight: 330 }}>
              <div className="px-3 py-2.5 text-white flex items-center gap-2" style={{ background: '#0b5c4c' }}>
                <div
                  className="w-7 h-7 rounded-full grid place-items-center text-xs font-extrabold"
                  style={{ background: 'conic-gradient(from 210deg, #3598CB, #D13095, #FF8A4C, #3598CB)' }}
                >
                  {salonName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{salonName}</div>
                  <div className="text-[10px] opacity-75">Meta preview · {newCategory}</div>
                </div>
              </div>
              <div className="p-3 space-y-2 flex-1">
                <div className="rounded-xl rounded-tl-sm bg-white p-2.5 text-[11.5px] leading-snug shadow-sm" style={{ color: '#1e2433' }}>
                  {newHeader.trim() ? (
                    <div className="font-bold text-[12px] mb-1 text-slate-900">{newHeader.trim()}</div>
                  ) : null}
                  <div className="whitespace-pre-wrap break-words">{livePreviewBody}</div>
                  {newFooter.trim() ? (
                    <div className="text-[10px] text-slate-400 mt-1.5">{newFooter.trim()}</div>
                  ) : null}
                </div>
                {includeButton ? (
                  <div
                    className="rounded-xl bg-white py-1.5 text-center text-[11.5px] font-semibold shadow-sm"
                    style={{ color: '#0b8f75' }}
                  >
                    📅 Book now
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
