import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Smartphone,
  ThumbsUp,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';

type Props = {
  open: boolean;
  salonName: string;
  customerName: string;
  phone: string;
  appointmentCount: number;
  onClose: () => void;
  onOpenAppointments: () => void;
  onOpenProfile: () => void;
  onOpenRateUs: () => void;
  onOpenInstall?: () => void;
  onLogout: () => void;
};

export function CustomerAccountOverlay({
  open,
  salonName,
  customerName,
  phone,
  appointmentCount,
  onClose,
  onOpenAppointments,
  onOpenProfile,
  onOpenRateUs,
  onOpenInstall,
  onLogout,
}: Props) {
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    if (!open) setConfirmLogout(false);
  }, [open]);

  if (!open) return null;

  const displayName = customerName.trim() || 'Guest';

  return (
    <div id="account-overlay" className="csa-account-overlay open" role="dialog" aria-modal="true" aria-label="My account">
      <div className="acct-topbar">
        <button type="button" className="acct-back-btn" onClick={onClose} aria-label="Back">
          <ChevronLeft size={22} strokeWidth={2.25} />
        </button>
        <h2 className="acct-topbar-title">My Account</h2>
      </div>

      <div className="acct-scroll no-scrollbar">
        <div className="acct-hero-row">
          <div className="acct-avatar-ring">
            <div className="acct-avatar-inner">
              <User size={36} color="#4B138E" strokeWidth={1.75} />
            </div>
          </div>
          <div>
            <p style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#18141E' }}>{displayName}</p>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--muted)' }}>{phone || '—'}</p>
            <p style={{ margin: '6px 0 0', fontSize: 11.5, color: '#6B19D6', fontWeight: 600 }}>{salonName}</p>
          </div>
        </div>

        <div className="acct-menu-card">
          <MenuRow icon={User} label="Profile" onClick={onOpenProfile} />
          <MenuRow
            icon={CalendarDays}
            label="Appointment"
            onClick={() => {
              onOpenAppointments();
              onClose();
            }}
            meta={appointmentCount > 0 ? String(appointmentCount) : undefined}
          />
          {onOpenInstall ? (
            <MenuRow icon={Smartphone} label="Add to Home Screen" meta="App" onClick={onOpenInstall} />
          ) : null}
          <MenuRow icon={ThumbsUp} label="Rate Us" onClick={onOpenRateUs} />
        </div>

        <button type="button" className="acct-logout-card" onClick={() => setConfirmLogout(true)}>
          <span className="acct-logout-icon">
            <LogOut size={20} strokeWidth={2} />
          </span>
          <span className="acct-logout-label">Log out</span>
        </button>
      </div>

      {confirmLogout ? (
        <div className="csa-account-logout-backdrop" role="presentation" onClick={() => setConfirmLogout(false)}>
          <div
            className="csa-account-logout-sheet"
            role="alertdialog"
            aria-labelledby="csa-logout-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="csa-logout-title" className="csa-account-logout-title">
              Log out of {salonName}?
            </h3>
            <p className="csa-muted-copy" style={{ margin: '6px 0 16px', fontSize: 12.5 }}>
              You can sign back in anytime with your mobile number and OTP (dev: 123456).
            </p>
            <div className="csa-account-logout-actions">
              <button type="button" className="csa-secondary-cta" onClick={() => setConfirmLogout(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="csa-logout-confirm"
                onClick={() => {
                  setConfirmLogout(false);
                  onLogout();
                }}
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function MenuRow({
  icon: Icon,
  label,
  onClick,
  meta,
}: {
  icon: typeof User;
  label: string;
  onClick?: () => void;
  meta?: string;
}) {
  const inner = (
    <>
      <span className="acct-icon-box">
        <Icon size={20} strokeWidth={1.9} />
      </span>
      <span className="acct-row-label">{label}</span>
      {meta ? <span className="acct-row-meta">{meta}</span> : null}
      <ChevronRight size={18} className="acct-row-chev" />
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="acct-menu-row" onClick={onClick}>
        {inner}
      </button>
    );
  }
  return (
    <div className="acct-menu-row" style={{ cursor: 'default', opacity: 0.92 }}>
      {inner}
    </div>
  );
}