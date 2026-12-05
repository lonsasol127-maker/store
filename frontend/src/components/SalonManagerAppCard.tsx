import { useTenant } from '@/context/TenantContext';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { Copy, Download, ExternalLink, Laptop, QrCode, Share2 } from 'lucide-react';
import { useMemo, useState } from 'react';

export function SalonManagerAppCard() {
  const { orgName } = useTenant();
  const { canInstall, installApp, isStandalone } = usePwaInstall();
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [installNotice, setInstallNotice] = useState<string | null>(null);

  const managerUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
    return `${origin}/login`;
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(managerUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function shareLink() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${orgName ?? 'LonSa'} — Manager & Owner App`,
          text: 'Open the LonSa Manager & Owner CRM and install it as an app shortcut.',
          url: managerUrl,
        });
        return;
      } catch {
        /* dismissed */
      }
    }
    await copyLink();
  }

  async function handleInstall() {
    if (canInstall) {
      const ok = await installApp();
      if (ok) {
        setInstallNotice('LonSa Manager & Owner app installed.');
        return;
      }
    }
    setInstallNotice(
      isStandalone
        ? 'Already running as an installed app.'
        : 'In Chrome/Edge tap the Install icon in the address bar (or ⋮ → Add to Home screen / Install app).',
    );
  }

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=12&data=${encodeURIComponent(managerUrl)}`;

  return (
    <div className="salon-smart-link-card">
      <div className="salon-smart-link-head">
        <span className="salon-smart-link-icon" aria-hidden>
          <Laptop size={20} />
        </span>
        <div>
          <h2 className="salon-smart-link-title">Manager &amp; Owner app (PWA)</h2>
          <p className="salon-smart-link-sub">
            Install the full LonSa dashboard, calendar, POS, customers, staff payroll &amp; settings as an app shortcut on your phone or desktop.
          </p>
        </div>
      </div>
      <div className="salon-smart-link-url-wrap">
        <code className="salon-smart-link-url">{managerUrl}</code>
      </div>
      <div className="salon-smart-link-actions">
        <button type="button" className="btn-primary !h-10" onClick={() => void handleInstall()}>
          <Download size={16} />
          Install PWA
        </button>
        <button type="button" className="btn-ghost !h-10" onClick={() => void shareLink()}>
          <Share2 size={16} />
          Share link
        </button>
        <button type="button" className="btn-ghost !h-10" onClick={() => void copyLink()}>
          <Copy size={16} />
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn-ghost !h-10" onClick={() => setShowQr((v) => !v)}>
          <QrCode size={16} />
          QR code
        </button>
        <a href="/dashboard" className="btn-ghost !h-10">
          <ExternalLink size={16} />
          Open
        </a>
      </div>
      {installNotice ? <p className="text-[12px] text-muted mt-2">{installNotice}</p> : null}
      {showQr ? (
        <div className="salon-smart-link-qr">
          <img src={qrSrc} width={200} height={200} alt={`QR code for ${orgName ?? 'LonSa'} manager & owner app`} />
          <p className="text-[11.5px] text-muted mt-2">Scan on your phone to open and install the Manager &amp; Owner app.</p>
        </div>
      ) : null}
    </div>
  );
}
