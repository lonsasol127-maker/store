import { buildSalonStaffUrl } from '@/lib/customerAppLink';
import { useTenant } from '@/context/TenantContext';
import { Copy, ExternalLink, QrCode, Share2, UserCheck } from 'lucide-react';
import { useMemo, useState } from 'react';

export function SalonStaffAppCard() {
  const { orgSlug, orgName } = useTenant();
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const staffUrl = useMemo(() => (orgSlug ? buildSalonStaffUrl(orgSlug) : ''), [orgSlug]);

  if (!orgSlug) return null;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(staffUrl);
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
          title: `${orgName ?? 'Salon'} Team App`,
          text: 'Install the Staff & Manager app on your phone.',
          url: staffUrl,
        });
        return;
      } catch {
        /* dismissed */
      }
    }
    await copyLink();
  }

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=12&data=${encodeURIComponent(staffUrl)}`;

  return (
    <div className="salon-smart-link-card">
      <div className="salon-smart-link-head">
        <span className="salon-smart-link-icon" aria-hidden>
          <UserCheck size={20} />
        </span>
        <div>
          <h2 className="salon-smart-link-title">Staff &amp; Manager app link</h2>
          <p className="salon-smart-link-sub">
            Share this link with your stylists &amp; managers. They sign in with their LonSa login, see modules enabled in Settings, and can install it on their phone.
          </p>
        </div>
      </div>
      <div className="salon-smart-link-url-wrap">
        <code className="salon-smart-link-url">{staffUrl}</code>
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
        <a
          href={staffUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-ghost !h-10"
        >
          <ExternalLink size={16} />
          Open
        </a>
      </div>
      {showQr ? (
        <div className="salon-smart-link-qr">
          <img src={qrSrc} width={200} height={200} alt={`QR code for ${orgName ?? 'salon'} staff & manager app`} />
          <p className="text-[11.5px] text-muted mt-2">Scan from any staff phone to open and install.</p>
        </div>
      ) : null}
    </div>
  );
}
