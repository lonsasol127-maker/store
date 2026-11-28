import { usePwaInstall } from '@/hooks/usePwaInstall';
import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';

type Props = {
  open: boolean;
  salonName: string;
  onClose: () => void;
  onInstalled?: () => void;
};

export function GuestInstallSheet({ open, salonName, onClose, onInstalled }: Props) {
  const { canInstall, installApp, isStandalone } = usePwaInstall();
  const [busy, setBusy] = useState(false);

  if (!open || isStandalone) return null;

  const title = salonName.trim() || 'Salon';

  async function onInstallTap() {
    setBusy(true);
    try {
      const ok = await installApp();
      if (ok) {
        onInstalled?.();
        onClose();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="csa-install-backdrop" role="presentation" onClick={onClose}>
      <div
        className="csa-install-sheet"
        role="dialog"
        aria-labelledby="csa-install-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="csa-install-close" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        <div className="csa-install-emoji-wrap" aria-hidden>
          <Smartphone size={28} strokeWidth={1.75} />
        </div>
        <h2 id="csa-install-title" className="csa-install-title">
          Add {title} to your home screen
        </h2>
        <p className="csa-install-sub">
          Install like a mobile app — full screen, one tap to book.
        </p>

        {canInstall ? (
          <button type="button" className="csa-primary-cta csa-install-primary" disabled={busy} onClick={() => void onInstallTap()}>
            <Download size={18} />
            {busy ? 'Installing…' : `Install ${title}`}
          </button>
        ) : (
          <p className="csa-install-hint">Use the steps below if you do not see an install button.</p>
        )}

        <div className="csa-install-steps">
          <div className="csa-install-step-card">
            <div className="csa-install-step-head">Android Chrome</div>
            <ol className="csa-install-step-list">
              <li>
                Tap <strong>⋮</strong> (menu) in Chrome.
              </li>
              <li>
                Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.
              </li>
            </ol>
          </div>
          <div className="csa-install-step-card csa-install-step-card--alt">
            <div className="csa-install-step-head">iPhone Safari</div>
            <ol className="csa-install-step-list">
              <li>
                Tap <strong>Share</strong> at the bottom of Safari.
              </li>
              <li>
                Tap <strong>Add to Home Screen</strong>.
              </li>
            </ol>
          </div>
        </div>

        <button type="button" className="csa-secondary-cta csa-install-done" onClick={onClose}>
          Continue in browser
        </button>
      </div>
    </div>
  );
}