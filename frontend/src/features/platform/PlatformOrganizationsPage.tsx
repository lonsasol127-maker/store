import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageLoading } from '@/components/ui/PageState';
import { apiFetch } from '@/lib/api';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

type Organization = {
  id: string;
  name: string;
  slug: string;
  vertical: string;
  createdAt: string;
};

export function PlatformOrganizationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        subtitle="Approved salons. Guest header title comes from each org name; the shared app logo is set under Guest app logo."
        actions={
          <Link to="/platform/guest-branding" className="text-sm font-semibold text-sky2 hover:underline">
            Guest app logo →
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
              <div className="min-w-0">
                <p className="font-semibold text-ink">{org.name}</p>
                <p className="text-sm text-muted">
                  {org.slug} · {org.vertical} · guest: /s/{org.slug}
                </p>
              </div>
              <span className="text-xs text-muted">{new Date(org.createdAt).toLocaleDateString()}</span>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}