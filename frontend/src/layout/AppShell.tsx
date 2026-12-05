import { useAuth } from '@/features/auth/AuthProvider';
import { Avatar } from '@/components/Avatar';
import { LonSaLogo } from '@/components/LonSaLogo';
import { LonSaBackground } from '@/layout/LonSaBackground';
import { LonSaTopbar } from '@/layout/LonSaTopbar';
import { LiveBookingToaster } from '@/layout/LiveBookingToaster';
import { PwaInstallBannerSheet } from '@/components/PwaInstallBannerSheet';
import { displayName } from '@/lib/greeting';
import {
  CalendarDays,
  Clock,
  Gift,
  Image,
  LayoutDashboard,
  LogOut,
  Link2,
  Megaphone,
  MessageCircle,
  Package,
  ReceiptIndianRupee,
  Scissors,
  Settings,
  Smartphone,
  Sparkles,
  UserCog,
  UsersRound,
} from 'lucide-react';
import { TenantProvider, useTenant } from '@/context/TenantContext';
import { canAccessPath, type StaffAccessConfig } from '@lon-crm/shared';
import { ROUTE_PERMISSIONS } from '@/lib/routeAccess';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { buildDisconnectedRoute } from '@/features/auth/redirectAfterAuth';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useWhatsAppInboxUnread } from '@/features/whatsapp-inbox/useWhatsAppInboxUnread';

const operate = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/pos', label: 'POS & Billing', icon: ReceiptIndianRupee },
  { to: '/customers', label: 'Customers', icon: UsersRound },
  { to: '/staff', label: 'Staff & Payroll', icon: UserCog },
  { to: '/inventory', label: 'Inventory', icon: Package },
];

type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  ownerManagerOnly?: boolean;
  unreadBadge?: boolean;
  badge?: number;
  textBadge?: string;
};

const grow: NavItem[] = [
  { to: '/smart-link', label: 'Smart Link', icon: Link2, ownerManagerOnly: true },
  { to: '/smart-link/banners', label: 'Guest banners', icon: Image, ownerManagerOnly: true },
  { to: '/smart-link/packages', label: 'Guest packages', icon: Gift, ownerManagerOnly: true },
  { to: '/smart-link/timings', label: 'Opening hours', icon: Clock, ownerManagerOnly: true },
  { to: '/smart-link/services', label: 'Guest services', icon: Scissors, ownerManagerOnly: true },
  { to: '/inbox', label: 'WhatsApp Inbox', icon: MessageCircle, unreadBadge: true },
  { label: 'Marketing', to: '/marketing', icon: Megaphone },
  { to: '/ai', label: 'AI Studio', icon: Sparkles, textBadge: 'AI' },
];

const operateNavItems: NavItem[] = [
  ...operate,
  { to: '/settings', label: 'Settings', icon: Settings, ownerManagerOnly: true },
];

function filterNav(items: NavItem[], role: string | null, staffAccess: StaffAccessConfig | null) {
  if (!role) return items;
  return items.filter((item) => {
    if (item.ownerManagerOnly && role !== 'owner' && role !== 'manager') return false;
    return canAccessPath(role, item.to, staffAccess, ROUTE_PERMISSIONS);
  });
}

export function AppShell() {
  return (
    <TenantProvider>
      <AppShellInner />
    </TenantProvider>
  );
}

function AppShellInner() {
  const { signOut, session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const tenant = useTenant();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (tenant.disconnected) {
    return (
      <Navigate
        to={buildDisconnectedRoute(tenant.disconnected.orgName, tenant.disconnected.reason)}
        replace
      />
    );
  }

  const role = tenant.role;
  const inboxUnread = useWhatsAppInboxUnread();
  const operateNav = filterNav(operateNavItems, role, tenant.staffAccess);
  const growNav = filterNav(grow, role, tenant.staffAccess).map((item) =>
    item.unreadBadge ? { ...item, badge: inboxUnread } : item,
  );

  const userName =
    session?.user.user_metadata?.full_name?.trim() ||
    displayName(undefined, session?.user.email ?? session?.user.phone);
  const branchCount = tenant.branches.length;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.classList.add('lonsa-nav-open');
    } else {
      document.body.classList.remove('lonsa-nav-open');
    }
    return () => document.body.classList.remove('lonsa-nav-open');
  }, [mobileOpen]);

  async function logout() {
    await signOut();
    navigate('/');
  }

  const rail = false;
  const canAccessAi = !role || canAccessPath(role, '/ai', tenant.staffAccess, ROUTE_PERMISSIONS);

  const sidebarClasses = [
    'sidebar',
    mobileOpen ? 'sidebar--mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <ShellFrame>
      <LonSaBackground />
      <div className="lonsa-app app-chrome relative z-10 h-full flex min-h-0">
        {mobileOpen ? (
          <button
            type="button"
            className="sidebar-scrim"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
        ) : null}

        <aside className={sidebarClasses} aria-label="Main navigation">
          <div className="sidebar-head">
            <div className="sidebar-brand">
              <LonSaLogo size="md" className="sidebar-brand-mark shrink-0" />
              <div className="sidebar-brand-text">
                <div className="sidebar-brand-title">LonSa</div>
                <div className="sidebar-brand-sub">AI Salon OS · India</div>
              </div>
            </div>
          </div>

          <nav className="sidebar-nav flex-1 overflow-y-auto overflow-x-hidden px-2 pb-2 min-h-0">
            {tenant.orgSlug ? (
              <NavLink
                to={`/team/${encodeURIComponent(tenant.orgSlug)}`}
                title={rail ? 'Team Home & Attendance' : undefined}
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'active' : ''} ${rail ? 'nav-item--rail' : ''}`
                }
              >
                <span className="nav-ic-wrap" aria-hidden>
                  <Smartphone size={20} strokeWidth={1.75} className="nav-ic" />
                </span>
                <span className="nav-item-label">Team Home</span>
              </NavLink>
            ) : null}
            <NavGroup label="Operate" items={operateNav} iconOnly={rail} />
            {growNav.length > 0 ? (
              <NavGroup label="Grow" items={growNav} iconOnly={rail} withRailSpacer={rail} />
            ) : null}
          </nav>

          {canAccessAi ? (
            <NavLink to="/ai" className="sidebar-voice-card">
              <div className="sidebar-voice-row">
                <div className="ai-orb sm listening" />
                <div className="sidebar-voice-meta">
                  <div className="sidebar-voice-title">LonSa Voice</div>
                  <div className="sidebar-voice-sub">AI Receptionist · Active</div>
                </div>
                <div className="wave" aria-hidden>
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            </NavLink>
          ) : (
            <div className="sidebar-voice-card">
              <div className="sidebar-voice-row">
                <div className="ai-orb sm listening" />
                <div className="sidebar-voice-meta">
                  <div className="sidebar-voice-title">LonSa Voice</div>
                  <div className="sidebar-voice-sub">AI Receptionist · Active</div>
                </div>
                <div className="wave" aria-hidden>
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            </div>
          )}

          <div className="sidebar-user">
            <Avatar name={userName} color="#D13095" size={34} />
            <div className="sidebar-user-text flex-1 min-w-0">
              <div className="sidebar-user-name truncate">{userName}</div>
              <div className="sidebar-user-meta truncate">
                {role === 'team' ? 'Staff' : (role ?? 'Member')}
                {branchCount > 0 ? ` · ${branchCount} branch${branchCount === 1 ? '' : 'es'}` : ''}
              </div>
            </div>
            <button
              type="button"
              className="icon-btn shrink-0 sidebar-logout"
              title="Log out"
              aria-label="Log out"
              onClick={() => void logout()}
            >
              <LogOut size={17} strokeWidth={1.75} />
            </button>
          </div>
        </aside>

        <div className="app-main-column flex-1 flex flex-col min-w-0 min-h-0">
          <LonSaTopbar onMenuClick={() => setMobileOpen(true)} />
          <main key={location.pathname} className="app-main flex-1 overflow-y-auto view-enter">
            <div className="app-viewport">
              {tenant.error ? (
                <p className="mb-4 text-[13px] text-hot rounded-xl px-4 py-3 border border-hot/20 form-alert-error">
                  {tenant.error}
                </p>
              ) : null}
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      <LiveBookingToaster />
      <PwaInstallBannerSheet />
    </ShellFrame>
  );
}

function ShellFrame({ children }: { children: ReactNode }) {
  return <div className="h-full min-h-dvh">{children}</div>;
}

function NavGroup({
  label,
  items,
  iconOnly,
  withRailSpacer,
}: {
  label: string;
  items: (NavItem & { badge?: number })[];
  iconOnly?: boolean;
  withRailSpacer?: boolean;
}) {
  return (
    <>
      <div
        className={`nav-group ${iconOnly ? 'nav-group--rail' : ''} ${withRailSpacer ? 'nav-group--rail-spacer' : ''}`}
      >
        {label}
      </div>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          title={iconOnly ? item.label : undefined}
          className={({ isActive }) =>
            `nav-item ${isActive ? 'active' : ''} ${iconOnly ? 'nav-item--rail' : ''}`
          }
        >
          <span className="nav-ic-wrap" aria-hidden>
            <item.icon size={20} strokeWidth={1.75} className="nav-ic" />
          </span>
          <span className="nav-item-label">{item.label}</span>
          {item.badge && item.badge > 0 ? (
            <span className="nav-item-badge" aria-label={`${item.badge} unread`}>
              {item.badge > 99 ? '99+' : item.badge}
            </span>
          ) : item.textBadge ? (
            <span className="nav-item-badge">{item.textBadge}</span>
          ) : null}
        </NavLink>
      ))}
    </>
  );
}