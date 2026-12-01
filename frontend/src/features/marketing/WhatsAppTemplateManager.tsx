import { apiFetch } from '@/lib/api';
import { CheckCircle2, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { CORE_SALON_TEMPLATES, smartLinkUrl } from './waMarketingPresets';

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
  if (s === 'APPROVED') return '!bg-emerald-100 !text-emerald-800';
  if (s === 'PENDING') return '!bg-amber-100 !text-amber-800';
  if (s === 'REJECTED') return '!bg-red-100 !text-red-800';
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

  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [newName, setNewName] = useState('salon_booking_offer');
  const [newCategory, setNewCategory] = useState<'MARKETING' | 'UTILITY'>('MARKETING');
  const [newLanguage, setNewLanguage] = useState('en');
  const [newHeader, setNewHeader] = useState('');
  const [newBody, setNewBody] = useState(
    `Hi {{1}} ✨\n\nWe have a special salon offer at ${orgName || 'our salon'}: {{2}}\n\nTreat yourself and reserve your next appointment online. Reply STOP to opt out.`,
  );
  const [newFooter, setNewFooter] = useState('');
  const [includeButton, setIncludeButton] = useState(true);

  const templateByName = useMemo(() => {
    const map = new Map<string, MetaTemplateItem>();
    for (const t of templates) {
      const prev = map.get(t.name);
      if (!prev || t.status === 'APPROVED') map.set(t.name, t);
    }
    return map;
  }, [templates]);

  const missingCoreNames = useMemo(
    () => CORE_SALON_TEMPLATES.filter((c) => !templateByName.has(c.name)).map((c) => c.name),
    [templateByName],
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
      setNotice(`Dry run: ${createdCount} salon template(s) validated (save Meta WABA ID & token to push live).`);
    } else {
      setNotice(
        `Created ${createdCount} template(s) on Meta${skippedCount ? ` (${skippedCount} already existed)` : ''}. Meta approval usually takes a few minutes.`,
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
      setErrMsg(json?.error?.message ?? 'Could not create template.');
      return;
    }
    setNotice(
      json.dryRun
        ? `Dry run: template "${json.name}" validated.`
        : `Template "${json.name}" submitted to Meta (${json.status ?? 'PENDING'}).`,
    );
    setShowCreate(false);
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

    // Try updated wording with original name first; if Meta enforces 4-week deleted-name lock, create a clean _v2 name.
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
            v.replace('Your Salon', orgName || 'Your Salon').replace('https://www.lonsa.in/s/your-salon', guestUrl),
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
      setErrMsg('Could not save template assignment.');
      return;
    }
    setNotice('Updated active salon template mapping.');
    onRefresh();
  }

  return (
    <div className="rounded-xl border border-line bg-bg-glass/60 p-4 space-y-4 min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-semibold text-ink">
            Salon WhatsApp Templates (Meta WABA)
          </h3>
          <p className="text-[11px] text-muted mt-0.5">
            Only 3 templates needed: Booking confirmation, Appointment reminder, and Marketing (book slot). Remove any unwanted ones below.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            className="btn-ghost !h-8 !px-2.5 text-[11.5px] gap-1"
            onClick={onRefresh}
            disabled={loading || busy}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Sync Meta
          </button>
          {missingCoreNames.length > 0 ? (
            <button
              type="button"
              className="btn-secondary !h-8 !px-3 text-[11.5px] gap-1"
              onClick={() => void createSalonBundle(missingCoreNames)}
              disabled={busy}
            >
              <Sparkles size={13} />
              Create {missingCoreNames.length === 3 ? 'all 3 salon templates' : `${missingCoreNames.length} missing`}
            </button>
          ) : null}
          <button
            type="button"
            className="btn-primary !h-8 !px-3 text-[11.5px] gap-1"
            onClick={() => setShowCreate((v) => !v)}
            disabled={busy}
          >
            <Plus size={13} />
            New template
          </button>
        </div>
      </div>

      {data?.hint ? (
        <p className="text-[11.5px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {data.hint}
        </p>
      ) : null}
      {errMsg ? <p className="text-[12px] text-hot">{errMsg}</p> : null}
      {notice ? <p className="text-[12px] font-medium text-sky2">{notice}</p> : null}

      <div className="grid md:grid-cols-3 gap-2.5 min-w-0">
        {CORE_SALON_TEMPLATES.map((core) => {
          const activeName = assigned[core.key] || core.name;
          const metaTpl = templateByName.get(activeName);
          const sameCat = templates.filter((t) => t.category === core.category);
          return (
            <div key={core.key} className="rounded-lg border border-line bg-white/85 p-3 space-y-2 min-w-0">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-ink">{core.label}</p>
                  <p className="text-[10.5px] text-muted">{core.description}</p>
                </div>
                <span
                  className={`chip-status text-[9.5px] shrink-0 ${metaTpl ? statusBadgeClass(metaTpl.status) : '!bg-slate-100 !text-slate-600'}`}
                >
                  {metaTpl ? metaTpl.status : 'MISSING'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                {sameCat.length > 0 ? (
                  <select
                    className="inp !h-8 text-[11.5px] font-mono min-w-0 flex-1"
                    value={activeName}
                    onChange={(e) => void assignRole(core.key, e.target.value)}
                    disabled={busy}
                  >
                    {!sameCat.some((t) => t.name === activeName) ? (
                      <option value={activeName}>{activeName}</option>
                    ) : null}
                    {sameCat.map((t) => (
                      <option key={`${t.name}-${t.language ?? 'en'}`} value={t.name}>
                        {t.name} ({t.name === 'hello_world' ? 'test-only #131058' : t.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-mono text-[11px] text-ink bg-bg-glass px-2 py-1 rounded flex-1 truncate">
                    {activeName}
                  </span>
                )}
                {!metaTpl ? (
                  <button
                    type="button"
                    className="btn-ghost !h-8 !px-2 text-[11px] shrink-0"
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

      {showCreate ? (
        <form
          onSubmit={(e) => void createCustomTemplate(e)}
          className="rounded-xl border border-sky2/30 bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-[12.5px] font-semibold text-ink">Create new Meta WhatsApp template</h4>
            <button
              type="button"
              className="text-[11px] text-muted hover:text-ink"
              onClick={() => setShowCreate(false)}
            >
              Close
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="lbl">Template name</label>
              <input
                className="inp !h-9 text-xs font-mono"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="salon_marketing"
                required
              />
              <p className="text-[10px] text-muted mt-0.5">Lowercase letters, numbers, underscores</p>
            </div>
            <div>
              <label className="lbl">Category</label>
              <select
                className="inp !h-9 text-xs"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as 'MARKETING' | 'UTILITY')}
              >
                <option value="MARKETING">Marketing (offers / book)</option>
                <option value="UTILITY">Utility (booking / reminder)</option>
              </select>
            </div>
            <div>
              <label className="lbl">Language</label>
              <input
                className="inp !h-9 text-xs"
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value)}
                placeholder="en"
              />
            </div>
          </div>

          <div>
            <label className="lbl">Optional header text</label>
            <input
              className="inp !h-9 text-xs"
              value={newHeader}
              onChange={(e) => setNewHeader(e.target.value)}
              placeholder={`e.g. ${orgName || 'Salon'} Special Offer`}
            />
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="lbl !mb-0">Body message</label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  className="btn-ghost !h-6 !px-2 text-[10px]"
                  onClick={() => setNewBody((b) => `${b} {{1}}`)}
                >
                  + {'{{1}}'} Guest name
                </button>
                <button
                  type="button"
                  className="btn-ghost !h-6 !px-2 text-[10px]"
                  onClick={() => setNewBody((b) => `${b} {{2}}`)}
                >
                  + {'{{2}}'} Offer / message
                </button>
              </div>
            </div>
            <textarea
              className="inp text-xs min-h-[90px]"
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="lbl">Optional footer</label>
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
              Add "Book now" Smart Link button ({guestUrl})
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost !h-8 text-xs" onClick={() => setShowCreate(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary !h-8 text-xs" disabled={busy}>
              {busy ? 'Creating…' : 'Create template'}
            </button>
          </div>
        </form>
      ) : null}

      {templates.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-ink">
            Templates on your Meta account ({templates.length})
          </p>
          <div className="grid md:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-0.5 min-w-0">
            {templates.map((t) => {
              const key = `${t.id ?? t.name}-${t.language ?? 'en'}`;
              const body = templateBodyPreview(t);
              const cat = t.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
              const isCore = CORE_SALON_TEMPLATES.some((c) => c.name === t.name);
              const matchedCore = CORE_SALON_TEMPLATES.find(
                (c) => t.name === c.name || t.name.startsWith(`${c.name}_v`),
              );
              const isHelloWorld = t.name === 'hello_world';
              const hasRealRejection =
                Boolean(t.rejected_reason) && String(t.rejected_reason).toUpperCase() !== 'NONE';
              return (
                <div
                  key={key}
                  className="rounded-lg border border-line bg-white/90 p-2.5 flex flex-col justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="font-mono text-[11.5px] font-semibold text-ink truncate min-w-0">
                        {t.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="chip-status text-[9px]">{cat}</span>
                        <span className={`chip-status text-[9px] ${statusBadgeClass(t.status)}`}>
                          {t.status}
                        </span>
                      </div>
                    </div>
                    {body ? (
                      <p className="text-[10.5px] text-muted mt-1 line-clamp-2 whitespace-pre-wrap break-words">{body}</p>
                    ) : null}
                    {isHelloWorld ? (
                      <p className="text-[10px] text-amber-800 mt-1">
                        Meta test-number only — cannot send from your live salon number (#131058).
                      </p>
                    ) : null}
                    {hasRealRejection ? (
                      <p className="text-[10px] text-hot mt-1">
                        Rejected: {t.rejected_reason}
                        {t.rejected_reason === 'INCORRECT_CATEGORY'
                          ? ' — Meta rejected the category wording. Click Fix & recreate below.'
                          : ''}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-line/60">
                    {t.status === 'REJECTED' && matchedCore ? (
                      <button
                        type="button"
                        className="text-[10.5px] text-sky2 font-semibold inline-flex items-center gap-1 hover:underline"
                        onClick={() => void replaceRejectedCore(t, matchedCore)}
                        disabled={busy}
                      >
                        <Sparkles size={12} />
                        Fix &amp; recreate
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="text-[10.5px] text-sky2 font-semibold inline-flex items-center gap-1 hover:underline"
                        onClick={() => onPickForSend({ name: t.name, category: cat })}
                      >
                        <CheckCircle2 size={12} />
                        Use for send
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
                        title={isCore ? 'Remove from Meta WABA' : 'Remove unwanted template'}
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
        </div>
      ) : !loading ? (
        <p className="text-[11px] text-muted">
          No templates found on Meta WABA yet. Click <b>Create all 3 salon templates</b> above to create Booking confirmation, Appointment reminder, and Marketing.
        </p>
      ) : null}
    </div>
  );
}
