import { PageLoading } from '@/components/ui/PageState';
import { useAuth } from '@/features/auth/AuthProvider';
import { redirectAfterAuth } from '@/features/auth/redirectAfterAuth';
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Unified team entry route (`/team/:orgSlug`, e.g. from QR scan):
 * sends team members directly into the exact same LonSa CRM UI on both mobile and laptop.
 */
export function TeamEntryRedirect() {
  const { isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      navigate('/login', { replace: true });
      return;
    }
    void redirectAfterAuth(navigate);
  }, [isAuthenticated, loading, navigate]);

  return (
    <div className="min-h-dvh flex items-center justify-center p-6">
      <PageLoading label="Opening LonSa…" />
    </div>
  );
}
