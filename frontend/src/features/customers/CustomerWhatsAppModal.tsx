import { Modal } from '@/components/ui/Modal';
import { useTenant } from '@/context/TenantContext';
import {
  CORE_SALON_TEMPLATES,
  SALON_BOOKING_MARKETING_STARTERS,
  smartLinkUrl,
} from '@/features/marketing/waMarketingPresets';
import {
  templateBodyPreview,
  templateHasImageHeader,
  type TemplatesApiResponse,
} from '@/features/marketing/WhatsAppTemplateManager';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { MessageCircle, Send } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';

export type SelectedCustomerTarget = {
  id: string;
  name: string;
  phone: string;
};

type Props = {
  open: boolean;
  recipients: SelectedCustomerTarget[];
  onClose: () => void;
  onSent?: (summary: string) => void;
};

export function CustomerWhatsAppModal({ open, recipients, onClose, onSent }: Props) {
  const { orgName, orgSlug, branches } = useTenant();
  const orgKey = orgSlug ?? 'default';
  const salonLabel = orgName ?? branches[0]?.name ?? 'Your salon';
  const guestUrl = smartLinkUrl(orgKey);

  const [tplData, setTplData] = useState<TemplatesApiResponse | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState('salon_marketing');
  const [category, setCategory] = useState<'MARKETING' | 'UTILITY'>('MARKETING');
  const [offerText, setOfferText] = useState(() =>
    SALON_BOOKING_MARKETING_STARTERS[0].buildOffer(salonLabel, guestUrl),
  );
  const [headerImageUrl, setHeaderImageUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    void (async () => {
      const res = await apiFetch('/whatsapp/templates');
      if (res.ok) {
        const json = (await res.json()) as TemplatesApiResponse;
        setTplData(json);
        const preferred = json.assigned?.marketing || 'salon_marketing';
        setSelectedTemplate(preferred);
      }
    })();
  }, [open, orgKey]);

  const allTemplates = tplData?.templates ?? [];
  const activeTemplateObj = useMemo(
    () => allTemplates.find((t) => t.name === selectedTemplate) ?? null,
    [allTemplates, selectedTemplate],
  );
  const needsImageHeader = templateHasImageHeader(activeTemplateObj);

  const options = useMemo(() => {
    const map = new Map<string, { name: string; category: 'MARKETING' | 'UTILITY'; status?: string }>();
    for (const c of CORE_SALON_TEMPLATES) {
      const name = tplData?.assigned?.[c.key] || c.name;
      map.set(name, { name, category: c.category });
    }
    for (const t of allTemplates) {
      map.set(t.name, {
        name: t.name,
        category: t.category === 'MARKETING' ? 'MARKETING' : 'UTILITY',
        status: t.status,
      });
    }
    return [...map.values()];
  }, [allTemplates, tplData?.assigned]);

  const previewBody =
    templateBodyPreview(activeTemplateObj) ||
    CORE_SALON_TEMPLATES.find((c) => c.name === selectedTemplate)?.body ||
    '';

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!recipients.length) return;
    setBusy(true);
    setError(null);
    const records: string[][] = [
      ['phone', 'name', 'offer'],
      ...recipients.map((r) => [r.phone, r.name, offerText.trim()]),
    ];
    const res = await apiFetch('/whatsapp/broadcast', {
      method: 'POST',
      body: JSON.stringify({
        category,
        audience: 'custom',
        templateName: selectedTemplate,
        offerText: offerText.trim(),
        headerImageUrl: headerImageUrl.trim() || undefined,
        records,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Could not send WhatsApp messages.');
      return;
    }
    const errList = Array.isArray(json?.errors)
      ? (json.errors as { phone?: string; message?: string }[])
      : [];
    if (json.failed > 0 && Number(json.sent ?? 0) === 0 && errList[0]?.message) {
      setError(`Failed to send (${json.failed}): ${errList[0].message}`);
      return;
    }
    invalidateApiCache();
    const extraErr = json.failed && errList[0]?.message ? ` (${json.failed} failed: ${errList[0].message})` : '';
    onSent?.(
      `WhatsApp sent to ${json.sent ?? 0}/${json.total ?? recipients.length} selected customer(s)${
        json.dryRun ? ' (dry run)' : ''
      }${extraErr}.`,
    );
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={`Send WhatsApp (${recipients.length} selected)`}
      size="md"
    >
      <form onSubmit={(e) => void handleSend(e)} className="space-y-3">
        <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
          {recipients.map((r) => (
            <span key={r.id} className="chip text-[11px]">
              {r.name} · {r.phone}
            </span>
          ))}
        </div>

        <div>
          <label className="lbl">WhatsApp template</label>
          <select
            className="inp !h-9 text-sm font-mono w-full"
            value={selectedTemplate}
            onChange={(e) => {
              const name = e.target.value;
              setSelectedTemplate(name);
              const found = options.find((o) => o.name === name);
              if (found) setCategory(found.category);
            }}
          >
            {options.map((o) => (
              <option key={o.name} value={o.name}>
                {o.name} ({o.category}{o.status ? ` · ${o.status}` : ''})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SALON_BOOKING_MARKETING_STARTERS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="btn-ghost !h-7 !px-2.5 text-[11px]"
              onClick={() => setOfferText(s.buildOffer(salonLabel, guestUrl))}
            >
              {s.label}
            </button>
          ))}
        </div>

        {needsImageHeader ? (
          <div>
            <label className="lbl">Header image URL (required by template)</label>
            <input
              className="inp !h-9 text-xs"
              value={headerImageUrl}
              onChange={(e) => setHeaderImageUrl(e.target.value)}
              placeholder="https://.../salon-banner.jpg"
            />
          </div>
        ) : null}

        <div>
          <label className="lbl">Message / Offer ({'{{2}}'})</label>
          <textarea
            className="inp text-sm min-h-[84px]"
            value={offerText}
            onChange={(e) => setOfferText(e.target.value)}
          />
        </div>

        {previewBody ? (
          <pre className="rounded-xl bg-bg-glass border border-line p-3 text-[11.5px] text-secondary whitespace-pre-wrap font-sans leading-relaxed">
            {previewBody
              .replace(/\{\{1\}\}/g, recipients[0]?.name || 'Guest')
              .replace(/\{\{2\}\}/g, offerText.trim() || `Book at ${salonLabel}`)
              .replace(/\{\{3\}\}/g, 'Tomorrow 4:00 PM')
              .replace(/\{\{4\}\}/g, salonLabel)
              .replace(/\{\{5\}\}/g, guestUrl)}
          </pre>
        ) : null}

        {error ? <p className="text-[12.5px] text-hot">{error}</p> : null}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary gap-1.5" disabled={busy || recipients.length === 0}>
            {busy ? <MessageCircle size={15} /> : <Send size={15} />}
            {busy ? 'Sending…' : `Send WhatsApp (${recipients.length})`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
