import { FormAlert, Input, Label } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Check, Copy, KeyRound, MessageCircle, RefreshCw } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';

type Props = {
  open: boolean;
  targetName: string;
  targetEmail?: string;
  subtitle?: string;
  onClose: () => void;
  onConfirm: (password: string) => Promise<void>;
};

function generateTempPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'Lon';
  for (let i = 0; i < 5; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function ResetPasswordModal({
  open,
  targetName,
  targetEmail,
  subtitle,
  onClose,
  onConfirm,
}: Props) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setPassword(generateTempPassword());
      setBusy(false);
      setError(null);
      setIssuedPassword(null);
      setCopied(false);
    }
  }, [open, targetName, targetEmail]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Temporary password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await onConfirm(password);
      setIssuedPassword(password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  }

  function copyCredentials() {
    if (!issuedPassword) return;
    const text = [
      `LonSa Login Reset`,
      targetEmail ? `Email: ${targetEmail}` : null,
      `Temporary password: ${issuedPassword}`,
    ]
      .filter(Boolean)
      .join('\n');
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  }

  const waHref = issuedPassword
    ? `https://wa.me/?text=${encodeURIComponent(
        `Hi ${targetName.split(' ')[0]}, your LonSa temporary password has been set.\n${targetEmail ? `Email: ${targetEmail}\n` : ''}Temporary password: ${issuedPassword}`,
      )}`
    : '#';

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={issuedPassword ? 'Temporary password ready' : 'Set temporary password'}
      size="sm"
    >
      {issuedPassword ? (
        <div className="grid gap-4">
          <div className="flex items-center gap-3">
            <div className="kpi-ic shrink-0" style={{ '--c': '#3598CB' } as React.CSSProperties}>
              <KeyRound size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-ink truncate">{targetName}</p>
              {targetEmail ? <p className="text-[12px] text-muted truncate">{targetEmail}</p> : null}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-bg-glass p-3.5">
            <div className="text-[11px] uppercase tracking-wider text-muted font-semibold">
              Temporary password (shown once)
            </div>
            <div className="mt-1 font-display text-[20px] font-extrabold text-hot tracking-wide select-all">
              {issuedPassword}
            </div>
          </div>

          <p className="text-[12px] text-secondary leading-relaxed">
            Share this temporary password with {targetName.split(' ')[0]} so they can sign in immediately.
          </p>

          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" className="btn-ghost gap-1.5" onClick={copyCredentials}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary gap-1.5 no-underline"
            >
              <MessageCircle size={15} />
              WhatsApp
            </a>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={onSubmit}>
          <div className="text-[13px] text-secondary leading-relaxed">
            Set a temporary password for <strong className="text-ink">{targetName}</strong>
            {targetEmail ? <> ({targetEmail})</> : null}.
            {subtitle ? <div className="mt-1 text-[12px] text-muted">{subtitle}</div> : null}
          </div>

          {error ? <FormAlert>{error}</FormAlert> : null}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <Label htmlFor="temp-pwd-input">
                Temporary password
              </Label>
              <button
                type="button"
                className="text-[11.5px] font-semibold text-sky2 inline-flex items-center gap-1 hover:underline"
                onClick={() => setPassword(generateTempPassword())}
              >
                <RefreshCw size={12} />
                Generate
              </button>
            </div>
            <Input
              id="temp-pwd-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <div className="flex gap-2 justify-end">
            <button type="button" className="btn-ghost" disabled={busy} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Updating…' : 'Set temporary password'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
