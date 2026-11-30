import { FormEvent, useState } from 'react';
import { WA_QUICK_TEMPLATES } from './waInboxTypes';

type Props = {
  salonName: string;
  onClose: () => void;
  onSend: (payload: { phone: string; name: string; message: string }) => void;
};

export function WhatsAppNewChatModal({ salonName, onClose, onSend }: Props) {
  const [phone, setPhone] = useState('+91 ');
  const [name, setName] = useState('');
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
    const m = message.trim();
    if (!p || !m) return;
    onSend({ phone: p, name: name.trim() || p, message: m });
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
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div>
            <label className="lbl">Phone (with country code)</label>
            <input className="inp" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 …" />
          </div>
          <div>
            <label className="lbl">Contact name (optional)</label>
            <input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="Guest name" />
          </div>
          <div className="col-span-2">
            <label className="lbl">Message</label>
            <textarea
              className="inp min-h-[88px]"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Hi! Your appointment…"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {WA_QUICK_TEMPLATES.map((tp) => (
            <button key={tp.id} type="button" className="btn-ghost !h-7 !px-2.5 !text-[11px]" onClick={() => applyTemplate(tp.id)}>
              {tp.label}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            Send message
          </button>
        </div>
      </form>
    </div>
  );
}