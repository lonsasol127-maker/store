import { useTenant } from '@/context/TenantContext';
import { Navigate, Outlet } from 'react-router-dom';
import { SmartLinkGuestSettingsProvider } from './SmartLinkGuestSettingsContext';
import { SmartLinkGuestToast } from './SmartLinkGuestToast';

export function SmartLinkGuestRoutesLayout() {
  const { role, ready, orgSlug } = useTenant();

  if (!ready) {
    return <p className="text-sm text-muted py-8">Loading…</p>;
  }

  if (role !== 'owner' && role !== 'manager') {
    return <Navigate to="/dashboard" replace />;
  }

  if (!orgSlug) {
    return <p className="text-sm text-muted py-8">No salon workspace linked yet.</p>;
  }

  return (
    <SmartLinkGuestSettingsProvider>
      <Outlet />
      <SmartLinkGuestToast />
    </SmartLinkGuestSettingsProvider>
  );
}