import { ChevronDown, MapPin, Search } from 'lucide-react';
import { brandWordmarkFromSalonName, effectiveGuestAppSealUrl } from './customerSalonBranding';

type Props = {
  branchName: string;
  salonName: string;
  logoUrl?: string | null;
  wordmarkLine1?: string;
  wordmarkLine2?: string;
  searchPlaceholder?: string;
  onSearchClick?: () => void;
  onAccountClick?: () => void;
};

export function CustomerSalonPlumHeader({
  branchName,
  salonName,
  logoUrl,
  wordmarkLine1,
  wordmarkLine2,
  searchPlaceholder = "Search for 'Facials'",
  onSearchClick,
  onAccountClick,
}: Props) {
  const auto = brandWordmarkFromSalonName(salonName);
  const brand = {
    line1: wordmarkLine1?.trim() || auto.line1,
    line2: wordmarkLine2?.trim() || auto.line2,
  };
  const sealSrc = effectiveGuestAppSealUrl(logoUrl);

  return (
    <header className="plum-header">
      <div className="hdr-top">
        <button type="button" className="loc-btn" aria-label="Select branch">
          <MapPin size={14} color="#F7BDD9" strokeWidth={2} />
          <span>{branchName}</span>
          <ChevronDown size={12} style={{ opacity: 0.85 }} />
        </button>

        <div className="brand-lockup">
          <div className="brand-seal">
            <img className="brand-seal-img" src={sealSrc} alt="" />
          </div>
          <div className="brand-divider" aria-hidden />
          <div className="brand-wordmark">
            <small>{brand.line1}</small>
            <strong>{brand.line2}</strong>
            <svg viewBox="0 0 130 9" style={{ width: 114, height: 7, marginTop: 2 }} aria-hidden>
              <path
                d="M4 5 Q 45 1, 86 6 T 126 3"
                fill="none"
                stroke="#F7BDD9"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        <div className="hdr-right">
          <button
            type="button"
            className="avatar-circle hdr-avatar-btn"
            onClick={onAccountClick}
            aria-label="My account"
          >
            <svg viewBox="0 0 24 24" style={{ width: 21, height: 21, fill: '#FFFFFF' }} aria-hidden>
              <circle cx="12" cy="8.5" r="4" />
              <path d="M4.5 20.5c0-3.9 3.4-6.5 7.5-6.5s7.5 2.6 7.5 6.5" />
            </svg>
          </button>
        </div>
      </div>

      <button type="button" className="hero-search-btn" onClick={onSearchClick}>
        <Search size={16} color="#F7BDD9" strokeWidth={2} />
        <span>{searchPlaceholder}</span>
      </button>
    </header>
  );
}