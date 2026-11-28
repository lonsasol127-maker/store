import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageLoading } from '@/components/ui/PageState';
import { PlatformOrgBrandingModal } from '@/features/platform/PlatformOrgBrandingModal';
import { apiFetch } from '@/lib/api';
import { ImageIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

type Organization = {
  id: string;
  name: string;
  slug: string;
  vertical: string;
  createdAt: string;
  logoUrl?: string | null;
};

export function PlatformOrganizationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [brandingOrg, setBrandingOrg] = useState<Pick<Organization, 'id' | 'name' | 'slug'> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch('/admin/organizations');
    if (!res.ok) {
      setError('Could not load organizations.');
      setLoading(false);
      return;
    }
    const data = (await res.json()) as { organizations: Organization[] };
    setOrganizations(data.organizations ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Organizations"
        subtitle="Set each salon’s guest-app logo & header title here. New orgs appear after access approval."
        actions={
          <Link to="/platform/access-requests" className="text-sm font-semibold text-sky2 hover:underline">
            Pending access requests →
          </Link>
        }
      />
      {error ? <p className="text-sm form-alert form-alert-error mb-4">{error}</p> : null}
      {loading ? <PageLoading /> : null}
      {!loading && organizations.length === 0 ? (
        <p className="text-sm text-muted">No organizations yet — approve an access request first.</p>
      ) : null}
      <ul className="space-y-3">
        {organizations.map((org) => (
          <li key={org.id}>
            <Card className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="flex items-center gap-3 min-w-0">
                {org.logoUrl ? (
                  <img
                    src={org.logoUrl}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-full border border-line object-contain bg-bg-glass p-1"
                  />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-bg-glass text-muted">
                    <ImageIcon size={18} />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{org.name}</p>
                  <p className="text-sm text-muted">
                    {org.slug} · {org.vertical}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn-secondary !h-9 text-sm"
                  onClick={() => setBrandingOrg({ id: org.id, name: org.name, slug: org.slug })}
                >
                  Guest logo & title
                </button>
                <span className="text-xs text-muted">{new Date(org.createdAt).toLocaleDateString()}</span>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <PlatformOrgBrandingModal
        org={brandingOrg}
        onClose={() => setBrandingOrg(null)}
        onSaved={() => void load()}
      />
    </div>
  );
}