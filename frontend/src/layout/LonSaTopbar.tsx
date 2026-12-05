import { LonSaLogo } from '@/components/LonSaLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { BranchSwitcher } from '@/layout/BranchSwitcher';
import { useTenant } from '@/context/TenantContext';
import { TopbarJumpSearch } from '@/layout/TopbarJumpSearch';
import { TopbarNotifications } from '@/layout/TopbarNotifications';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { BOOK_APPOINTMENT_EVENT } from '@/lib/bookAppointment';
import { ROUTE_PERMISSIONS } from '@/lib/routeAccess';
import { canAccessPath, hasPermission } from '@lon-crm/shared';
import { LogIn, LogOut, Menu, Plus, Search } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';

type Props = {
  onMenuClick: () => void;
};

export function LonSaTopbar({ onMenuClick }: Props) {
  const tenant = useTenant();
  const navigate = useNavigate();
  const location = useLocation();
  const canBook = Boolean(
    tenant.role && hasPermission(tenant.role, 'calendar:write', tenant.staffAccess),
  );
  const canAccessAi =
    !tenant.role || canAccessPath(tenant.role, '/ai', tenant.staffAccess, ROUTE_PERMISSIONS);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [shiftState, setShiftState] = useState<'none' | 'in' | 'out'>('none');
  const [shiftBusy, setShiftBusy] = useState(false);

  const loadShiftState = useCallback(async () => {
    if (!tenant.ready) return;
    const q = tenant.branchId ? `?branchId=${encodeURIComponent(tenant.branchId)}` : '';
    const res = await apiFetch(`/staff/me/dashboard${q}`);
    if (!res.ok) return;
    const json = (await res.json()) as {
      todayAttendance?: { checkedInAt?: string | null; checkedOutAt?: string | null };
    };
    const att = json.todayAttendance;
    if (att?.checkedInAt && !att.checkedOutAt) setShiftState('in');
    else if (att?.checkedInAt && att.checkedOutAt) setShiftState('out');
    else setShiftState('none');
  }, [tenant.ready, tenant.branchId]);

  useEffect(() => {
    void loadShiftState();
  }, [loadShiftState]);

  async function toggleShift() {
    setShiftBusy(true);
    try {
      const endpoint = shiftState === 'in' ? '/staff/me/check-out' : '/staff/me/check-in';
      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ branchId: tenant.branchId }),
      });
      if (!res.ok) return;
      invalidateApiCache();
      await loadShiftState();
    } finally {
      setShiftBusy(false);
    }
  }

  function openNewAppointment() {
    if (location.pathname === '/calendar') {
      window.dispatchEvent(new CustomEvent(BOOK_APPOINTMENT_EVENT));
      return;
    }
    navigate('/calendar?book=1');
  }

  return (
    <header className="topbar topbar-responsive shrink-0 flex items-center gap-2 sm:gap-3 relative z-30">
      <div className="topbar-start flex items-center gap-2 min-w-0">
        <button
          type="button"
          className="topbar-icon-btn lg:hidden"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div className="topbar-mobile-brand lg:hidden flex items-center gap-2 min-w-0">
          <LonSaLogo size="sm" />
          <span className="font-bold text-[var(--shell-active-text)] text-[15px] truncate">LonSa</span>
        </div>
      </div>

      {tenant.branches.length > 0 ? (
        <BranchSwitcher variant="topbar" className="hidden md:block shrink-0" />
      ) : null}

      <div
        className={`topbar-search-wrap hidden sm:flex flex-1 lg:max-w-[340px] min-w-0 px-1 ${mobileSearch ? '!flex sm:!flex' : ''}`}
      >
        <TopbarJumpSearch />
      </div>

      <div className="hidden lg:block flex-1" />

      <button
        type="button"
        className="topbar-icon-btn sm:hidden"
        aria-label="Search"
        onClick={() => setMobileSearch((v) => !v)}
      >
        <Search size={20} />
      </button>

      <div className="topbar-actions flex items-center gap-1.5 sm:gap-2 shrink-0">
        {tenant.ready ? (
          <button
            type="button"
            className={`top-btn shrink-0 ${shiftState === 'in' ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-300' : ''}`}
            disabled={shiftBusy}
            onClick={() => void toggleShift()}
            title={shiftState === 'in' ? 'Checked in — click to check out' : 'Click to check in for today'}
          >
            {shiftState === 'in' ? <LogOut size={14} /> : <LogIn size={14} />}
            <span className="hidden sm:inline">
              {shiftBusy ? 'Saving…' : shiftState === 'in' ? 'On shift' : 'Check in'}
            </span>
          </button>
        ) : null}
        <ThemeToggle variant="topbar" />
        {canAccessAi ? (
          <Link to="/ai" className="top-btn topbar-voice-pill hidden xl:inline-flex">
            <span className="live-dot pink" aria-hidden />
            <span className="topbar-voice-pill-text">AI Receptionist live</span>
            <span className="wave" aria-hidden>
              <span />
              <span />
              <span />
              <span />
            </span>
          </Link>
        ) : (
          <div className="top-btn topbar-voice-pill hidden xl:inline-flex">
            <span className="live-dot pink" aria-hidden />
            <span className="topbar-voice-pill-text">AI Receptionist live</span>
            <span className="wave" aria-hidden>
              <span />
              <span />
              <span />
              <span />
            </span>
          </div>
        )}
        <TopbarNotifications />
        {canBook ? (
          <button type="button" className="btn-primary topbar-cta shrink-0" onClick={openNewAppointment}>
            <Plus size={16} />
            <span className="topbar-cta-label">New appointment</span>
          </button>
        ) : null}
      </div>

      {mobileSearch ? (
        <div className="topbar-search-mobile sm:hidden absolute left-0 right-0 top-full px-3 py-3 border-b border-[var(--shell-border)] bg-[var(--topbar-surface)] shadow-lg backdrop-blur-md">
          <TopbarJumpSearch />
        </div>
      ) : null}
    </header>
  );
}