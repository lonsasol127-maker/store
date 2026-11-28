import { buildSalonCustomerUrl } from '@/lib/customerAppLink';
import { useTenant } from '@/context/TenantContext';
import { Copy, QrCode, Share2, Smartphone } from 'lucide-react';
import { useMemo, useState } from 'react';

export function SalonCustomerAppCard() {
  const { orgSlug, orgName } = useTenant();
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const customerUrl = useMemo(() => (orgSlug ? buildSalonCustomerUrl(orgSlug) : ''), [orgSlug]);

  if (!orgSlug) return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(customerUrl);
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
          title: `${orgName ?? 'Salon'} on LonSa`,
          text: 'Install our salon app on your phone — book and get updates.',
          url: customerUrl,
        });
        return;
      } catch {
        /* dismissed */
      }
    }
    await copyLink();
  }

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=12&data=${encodeURIComponent(customerUrl)}`;

  return (
    <div className="salon-smart-link-card">
      <div className="salon-smart-link-head">
        <span className="salon-smart-link-icon" aria-hidden>
          <Smartphone size={20} />
        </span>
        <div>
          <h2 className="salon-smart-link-title">Customer app link</h2>
          <p className="salon-smart-link-sub">
            Share this smart link so guests open your salon page and can install the web app on their phone.
          </p>
        </div>
      </div>
      <div className="salon-smart-link-url-wrap">
        <code className="salon-smart-link-url">{customerUrl}</code>
      </div>
      <div className="salon-smart-link-actions">
        <button type="button" className="btn-primary !h-10" onClick={() => void shareLink()}>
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
      </div>
      {showQr ? (
        <div className="salon-smart-link-qr">
          <img src={qrSrc} width={200} height={200} alt={`QR code for ${orgName ?? 'salon'} customer link`} />
          <p className="text-[11.5px] text-muted mt-2">Print at reception or send on WhatsApp.</p>
        </div>
      ) : null}
    </div>
  );
}