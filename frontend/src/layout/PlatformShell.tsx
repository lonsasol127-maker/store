import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/features/auth/AuthProvider';
import { LonSaLogo } from '@/components/LonSaLogo';
import { LonSaBackground } from '@/layout/LonSaBackground';
import { Building2, ClipboardList, ImageIcon, Inbox, LogOut, ShieldCheck, Sparkles, Tags } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';

const navGroups = [
  {
    group: 'Overview',
    items: [
      { to: '/platform/organizations', label: 'Organizations', icon: Building2 },
    ],
  },
  {
    group: 'Guest Frontpage',
    items: [
      { to: '/platform/guest-categories', label: 'Main categories', icon: Tags },
      { to: '/platform/service-suggestions', label: 'Service lists', icon: Sparkles },
      { to: '/platform/guest-branding', label: 'Guest app logo', icon: ImageIcon },
    ],
  },
  {
    group: 'Approvals',
    items: [
      { to: '/platform/access-requests', label: 'New org requests', icon: Inbox },
      { to: '/platform/platform-requests', label: 'Platform requests', icon: ClipboardList },
    ],
  },
];

export function PlatformShell() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  async function onSignOut() {
    await signOut();
    navigate('/', { replace: true });
  }

  return (
    <div className="lonsa-app h-full min-h-screen relative">
      <LonSaBackground />
      <div className="app-chrome relative z-10 h-full min-h-screen flex">
        <aside className="sidebar w-[250px] shrink-0 flex flex-col">
          <div className="flex items-center gap-3 px-5 h-16 shrink-0">
            <LonSaLogo size="md" />
            <div>
              <div className="sidebar-brand-title">LonSa</div>
              <div className="sidebar-brand-sub">Superadmin</div>
            </div>
          </div>
          <nav className="flex-1 overflow-y-auto px-3 pb-3 space-y-4">
            {navGroups.map(({ group, items }) => (
              <div key={group}>
                <div className="nav-group">{group}</div>
                {items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Icon size={16} strokeWidth={1.9} className="nav-ic shrink-0" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-user px-4 py-3 flex items-center gap-2 mt-auto">
            <ThemeToggle variant="topbar" />
            <button type="button" onClick={() => void onSignOut()} className="nav-item flex-1 !px-2 !mb-0">
              <LogOut size={16} className="nav-ic shrink-0" />
              <span>Sign out</span>
            </button>
          </div>
        </aside>
        <div className="app-main-column flex-1 flex flex-col min-w-0">
          <header className="topbar h-14 shrink-0 flex items-center justify-between gap-4 px-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={16} className="text-sky2 shrink-0" />
              <h1 className="text-[14px] font-semibold text-[var(--shell-active-text)]">Platform console</h1>
              <span className="hidden sm:inline-flex items-center rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-white/75">
                Superadmin
              </span>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle variant="topbar" />
            </div>
          </header>
          <main className="app-main flex-1 overflow-y-auto px-7 py-6 view-enter">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
