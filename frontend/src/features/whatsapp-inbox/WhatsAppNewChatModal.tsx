import type { TemplatesApiResponse } from '@/features/marketing/WhatsAppTemplateManager';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  buildInboxTemplateOptions,
  pickDefaultInboxTemplate,
  renderInboxTemplatePreview,
} from './waInboxTemplateUtils';
import { WA_QUICK_TEMPLATES } from './waInboxTypes';

export type NewChatPayload = {
  mode: 'template' | 'text';
  phone: string;
  name: string;
  message: string;
  templateName?: string;
  category?: 'UTILITY' | 'MARKETING';
  language?: string;
  headerImageUrl?: string;
};

type Props = {
  salonName: string;
  orgSlug: string;
  templatesData: TemplatesApiResponse | null;
  templatesLoading?: boolean;
  onClose: () => void;
  onSend: (payload: NewChatPayload) => void;
  busy?: boolean;
  error?: string | null;
};

export function WhatsAppNewChatModal({
  salonName,
  orgSlug,
  templatesData,
  templatesLoading = false,
  onClose,
  onSend,
  busy = false,
  error = null,
}: Props) {
  const options = useMemo(() => buildInboxTemplateOptions(templatesData), [templatesData]);
  const defaultTpl = useMemo(
    () => pickDefaultInboxTemplate(options, templatesData?.assigned),
    [options, templatesData?.assigned],
  );

  const [mode, setMode] = useState<'template' | 'text'>('template');
  const [phone, setPhone] = useState('+91 ');
  const [name, setName] = useState('');
  const [templateName, setTemplateName] = useState(() => defaultTpl?.name ?? 'appointment_reminder');
  const [message, setMessage] = useState('');
  const [headerImageUrl, setHeaderImageUrl] = useState('');

  useEffect(() => {
    if (!options.length) return;
    if (!options.some((o) => o.name === templateName) && defaultTpl) {
      setTemplateName(defaultTpl.name);
    }
  }, [options, templateName, defaultTpl]);

  const selectedTpl = useMemo(
    () => options.find((o) => o.name === templateName) ?? defaultTpl ?? null,
    [options, templateName, defaultTpl],
  );

  const previewText = useMemo(
    () =>
      renderInboxTemplatePreview({
        template: selectedTpl,
        contactName: name,
        offerText: message,
        salonName,
        orgSlug,
      }),
    [selectedTpl, name, message, salonName, orgSlug],
  );

  const canSubmitTemplate =
    mode !== 'template' ||
    (Boolean(selectedTpl) &&
      selectedTpl!.isApproved &&
      (!selectedTpl!.needsImageHeader || Boolean(headerImageUrl.trim())));

  function applyTemplate(id: string) {
    const tp = WA_QUICK_TEMPLATES.find((x) => x.id === id);
    if (!tp) return;
    const first = (name.trim() || 'there').split(' ')[0];
    setMessage(tp.text.replace(/\{name\}/gi, first).replace(/\{salon\}|\{branch\}/gi, salonName));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const p = phone.trim();
    if (!p) return;
    if (mode === 'text' && !message.trim()) return;
    if (mode === 'template' && !canSubmitTemplate) return;
    onSend({
      mode,
      phone: p,
      name: name.trim() || p,
      message: message.trim(),
      templateName: selectedTpl?.name ?? templateName,
      category: selectedTpl?.category ?? 'UTILITY',
      language: selectedTpl?.language,
      headerImageUrl: headerImageUrl.trim() || undefined,
    });
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm">
      <form onSubmit={submit} className="card w-full max-w-lg p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-[20px] font-extrabold text-ink">New WhatsApp message</h3>
            <p className="text-[12.5px] text-muted mt-0.5">Start a chat by phone · {salonName}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 mt-4 p-1 rounded-xl bg-bg-glass border border-line text-xs">
          <button
            type="button"
            className={`py-1.5 px-2 rounded-lg font-semibold transition ${mode === 'template' ? 'bg-primary text-white' : 'text-muted hover:text-ink'}`}
            onClick={() => setMode('template')}
          >
            Approved Template (First chat)
          </button>
          <button
            type="button"
            className={`py-1.5 px-2 rounded-lg font-semibold transition ${mode === 'text' ? 'bg-primary text-white' : 'text-muted hover:text-ink'}`}
            onClick={() => setMode('text')}
          >
            Free-form text (24h window)
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <div>
            <label className="lbl">Phone (with country code)</label>
            <input className="inp" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 …" />
          </div>
          <div>
            <label className="lbl">Contact name (optional)</label>
            <input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="Guest name" />
          </div>

          {mode === 'template' ? (
            <div className="col-span-2 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="lbl !mb-0">
                    {templatesLoading ? 'Loading Meta templates…' : 'Synced Meta template'}
                  </label>
                  <Link to="/marketing" className="text-[11px] font-semibold text-sky2 hover:underline">
                    Manage in Marketing
                  </Link>
                </div>
                <select
                  className="inp font-mono text-xs"
                  value={selectedTpl?.name ?? templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                >
                  {options.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.category}
                      {t.isLiveSynced ? ` · ${t.status}` : ' · default'})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted mt-1">
                  {selectedTpl?.isLiveSynced
                    ? `Language: ${selectedTpl.language || 'en'} · Status: ${selectedTpl.status}`
                    : 'Meta requires an approved template to start a new conversation before the customer replies.'}
                </p>
              </div>

              {selectedTpl && !selectedTpl.isApproved ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 dark:bg-amber-950/20 dark:border-amber-900/40 px-3 py-2 text-[11.5px] text-amber-900 dark:text-amber-200">
                  Template <strong>{selectedTpl.name}</strong> is <strong>{selectedTpl.status}</strong> in Meta. Pick an{' '}
                  <strong>APPROVED</strong> template (such as{' '}
                  {options.find((o) => o.isApproved)?.name ?? 'hello_world'}) to send.
                </div>
              ) : null}

              {selectedTpl?.needsImageHeader ? (
                <div>
                  <label className="lbl">Header image URL (required by this Meta template)</label>
                  <input
                    className="inp text-xs"
                    value={headerImageUrl}
                    onChange={(e) => setHeaderImageUrl(e.target.value)}
                    placeholder="https://…/banner.jpg"
                  />
                </div>
              ) : null}

              {!selectedTpl || selectedTpl.varCount > 0 ? (
                <div>
                  <label className="lbl">Offer / note text (optional variable)</label>
                  <input
                    className="inp text-xs"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="e.g. Enjoy 20% off Hair Spa this week"
                  />
                </div>
              ) : null}

              {previewText ? (
                <div className="rounded-xl border border-line bg-bg-glass px-3 py-2.5 text-[11.5px] text-secondary">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                    Template preview
                  </div>
                  <div className="whitespace-pre-wrap text-ink leading-relaxed">{previewText}</div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="col-span-2">
              <label className="lbl">Message</label>
              <textarea
                className="inp min-h-[88px]"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Hi! Your appointment…"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {WA_QUICK_TEMPLATES.map((tp) => (
                  <button
                    key={tp.id}
                    type="button"
                    className="btn-ghost !h-7 !px-2.5 !text-[11px]"
                    onClick={() => applyTemplate(tp.id)}
                  >
                    {tp.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {error ? <p className="text-[12px] text-red-600 mt-3">{error}</p> : null}

        <div className="flex justify-end gap-2 mt-5">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy || !canSubmitTemplate}>
            {busy ? 'Sending…' : mode === 'template' ? 'Send template' : 'Send message'}
          </button>
        </div>
      </form>
    </div>
  );
}
