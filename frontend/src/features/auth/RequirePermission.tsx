import { canAccessPath, homeRouteForRole } from '@lon-crm/shared';
import { Navigate } from 'react-router-dom';
import { useTenant } from '@/context/TenantContext';
import { ROUTE_PERMISSIONS } from '@/lib/routeAccess';
import { useLocation } from 'react-router-dom';

export function RequirePermission({ children }: { children: React.ReactNode }) {
  const { role, staffAccess, ready } = useTenant();
  const location = useLocation();

  if (!ready) {
    return (
      <div className="text-sm text-muted py-8">Loading access…</div>
    );
  }

  if (role && !canAccessPath(role, location.pathname, staffAccess, ROUTE_PERMISSIONS)) {
    return <Navigate to={homeRouteForRole(role, staffAccess)} replace />;
  }

  return children;
}