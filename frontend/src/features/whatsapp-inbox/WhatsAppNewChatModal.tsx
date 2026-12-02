import { FormEvent, useState } from 'react';
import { WA_QUICK_TEMPLATES } from './waInboxTypes';

export type NewChatPayload = {
  mode: 'template' | 'text';
  phone: string;
  name: string;
  message: string;
  templateName?: string;
  category?: 'UTILITY' | 'MARKETING';
};

type Props = {
  salonName: string;
  onClose: () => void;
  onSend: (payload: NewChatPayload) => void;
  busy?: boolean;
  error?: string | null;
};

const TEMPLATE_OPTIONS = [
  { name: 'appointment_reminder', label: 'appointment_reminder (Utility)', category: 'UTILITY' as const },
  { name: 'appointment_confirmed', label: 'appointment_confirmed (Utility)', category: 'UTILITY' as const },
  { name: 'salon_marketing', label: 'salon_marketing (Marketing)', category: 'MARKETING' as const },
  { name: 'hello_world', label: 'hello_world (Meta built-in)', category: 'UTILITY' as const },
];

export function WhatsAppNewChatModal({ salonName, onClose, onSend, busy = false, error = null }: Props) {
  const [mode, setMode] = useState<'template' | 'text'>('template');
  const [phone, setPhone] = useState('+91 ');
  const [name, setName] = useState('');
  const [templateName, setTemplateName] = useState('appointment_reminder');
  const [message, setMessage] = useState('');

  function applyTemplate(id: string) {
    const tp = WA_QUICK_TEMPLATES.find((x) => x.id === id);
    if (!tp) return;
    const first = (name.trim() || 'there').split(' ')[0];
    setMessage(tp.text.replace(/\{name\}/g, first).replace(/\{salon\}/g, salonName));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const p = phone.trim();
    if (!p) return;
    if (mode === 'text' && !message.trim()) return;
    const picked = TEMPLATE_OPTIONS.find((t) => t.name === templateName);
    onSend({
      mode,
      phone: p,
      name: name.trim() || p,
      message: message.trim(),
      templateName,
      category: picked?.category ?? 'UTILITY',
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
                <label className="lbl">Approved Meta template</label>
                <select
                  className="inp font-mono text-xs"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                >
                  {TEMPLATE_OPTIONS.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted mt-1">
                  Meta requires an approved template to start a new conversation before the customer replies.
                </p>
              </div>
              <div>
                <label className="lbl">Offer / note text (optional variable)</label>
                <input
                  className="inp text-xs"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Optional note or offer text for template variable"
                />
              </div>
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
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Sending…' : mode === 'template' ? 'Send template' : 'Send message'}
          </button>
        </div>
      </form>
    </div>
  );
}
