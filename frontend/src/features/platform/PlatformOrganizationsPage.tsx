import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { PageLoading } from '@/components/ui/PageState';
import { apiFetch } from '@/lib/api';
import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  ImageIcon,
  Inbox,
  MapPin,
  Search,
  Sparkles,
  Tags,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

type Organization = {
  id: string;
  name: string;
  slug: string;
  vertical: string;
  createdAt: string;
};

type OrganizationDetails = Organization & {
  guestUrl?: string;
  branches?: { id: string; name: string; area?: string }[];
  counts?: {
    branches: number;
    staff: number;
    services: number;
    customers: number;
  };
  branding?: {
    logoUrl?: string;
    displayLine1?: string;
    displayLine2?: string;
  };
};

export function PlatformOrganizationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [details, setDetails] = useState<OrganizationDetails | null>(null);
  const [detailsCache, setDetailsCache] = useState<Record<string, OrganizationDetails>>({});
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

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

  async function openOrgModal(org: Organization) {
    setSelectedOrg(org);
    setDetailsError(null);
    const cached = detailsCache[org.id];
    if (cached) {
      setDetails(cached);
      setDetailsLoading(false);
      return;
    }
    setDetails(null);
    setDetailsLoading(true);
    try {
      const res = await apiFetch(`/admin/organizations/${encodeURIComponent(org.id)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.organization) {
        setDetailsError(json?.error?.message ?? 'Could not load organization details.');
      } else {
        const orgDetails = json.organization as OrganizationDetails;
        setDetails(orgDetails);
        setDetailsCache((prev) => ({ ...prev, [org.id]: orgDetails }));
      }
    } catch {
      setDetailsError('Could not load organization details.');
    } finally {
      setDetailsLoading(false);
    }
  }

  function closeOrgModal() {
    setSelectedOrg(null);
    setDetails(null);
    setDetailsError(null);
  }

  function copyFrontpageLink(slug: string) {
    const url = `${window.location.origin}/s/${slug}`;
    void navigator.clipboard?.writeText(url);
    setCopiedSlug(slug);
    window.setTimeout(() => setCopiedSlug((prev) => (prev === slug ? null : prev)), 2000);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        o.slug.toLowerCase().includes(q) ||
        o.vertical.toLowerCase().includes(q),
    );
  }, [organizations, query]);

  const activeDetails = details ?? selectedOrg;

  return (
    <div>
      <PageHeader
        title="Platform overview & organizations"
        subtitle="Approved salons on LonSa. Click any organization to view its details, branches, and guest frontpage."
        actions={
          <Link to="/platform/guest-branding" className="btn-secondary !h-9 text-sm gap-1.5">
            <ImageIcon size={15} />
            Guest app logo
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Card className="p-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-glass border border-line text-sky2">
            <Building2 size={18} />
          </span>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted font-semibold">Organizations</div>
            <div className="text-xl font-bold text-ink">{organizations.length}</div>
          </div>
        </Card>
        <Link to="/platform/guest-categories" className="block">
          <Card className="p-4 flex items-center gap-3 hover:border-sky2 transition h-full">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-glass border border-line text-sky2">
              <Tags size={18} />
            </span>
            <div>
              <div className="text-[13px] font-semibold text-ink">Main categories</div>
              <div className="text-[11px] text-muted">Men, Women & Unisex</div>
            </div>
          </Card>
        </Link>
        <Link to="/platform/service-suggestions" className="block">
          <Card className="p-4 flex items-center gap-3 hover:border-sky2 transition h-full">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-glass border border-line text-sky2">
              <Sparkles size={18} />
            </span>
            <div>
              <div className="text-[13px] font-semibold text-ink">Service lists</div>
              <div className="text-[11px] text-muted">Add default services</div>
            </div>
          </Card>
        </Link>
        <Link to="/platform/access-requests" className="block">
          <Card className="p-4 flex items-center gap-3 hover:border-sky2 transition h-full">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-bg-glass border border-line text-sky2">
              <Inbox size={18} />
            </span>
            <div>
              <div className="text-[13px] font-semibold text-ink">New org requests</div>
              <div className="text-[11px] text-muted">Review & approve salons</div>
            </div>
          </Card>
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-[15px] font-semibold text-ink">Organizations ({filtered.length})</h2>
        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          <input
            type="search"
            className="inp !h-9 !pl-9 text-sm w-full"
            placeholder="Search salon name or slug…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {error ? <p className="text-sm form-alert form-alert-error mb-4">{error}</p> : null}
      {loading ? <PageLoading /> : null}
      {!loading && organizations.length === 0 ? (
        <p className="text-sm text-muted">No organizations yet — approve an access request first.</p>
      ) : null}
      {!loading && organizations.length > 0 && filtered.length === 0 ? (
        <p className="text-sm text-muted">No organizations match “{query}”.</p>
      ) : null}

      <ul className="space-y-3">
        {filtered.map((org) => (
          <li key={org.id}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => void openOrgModal(org)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  void openOrgModal(org);
                }
              }}
              className="cursor-pointer rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky2"
            >
              <Card className="flex flex-wrap items-center justify-between gap-3 py-4 hover:border-sky2 transition">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink">{org.name}</p>
                    <span className="rounded-full border border-line bg-bg-glass px-2 py-0.5 text-[10px] font-semibold text-muted">
                      {org.vertical}
                    </span>
                  </div>
                  <p className="text-sm text-muted mt-0.5">
                    {org.slug} · guest: <code className="text-ink">/s/{org.slug}</code>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={`/s/${org.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="btn-secondary !h-8 text-xs gap-1"
                    title="Open guest frontpage"
                  >
                    <ExternalLink size={13} />
                    Frontpage
                  </a>
                  <span className="text-xs text-muted">{new Date(org.createdAt).toLocaleDateString()}</span>
                </div>
              </Card>
            </div>
          </li>
        ))}
      </ul>

      <Modal
        open={Boolean(selectedOrg)}
        onClose={closeOrgModal}
        title={activeDetails?.name ?? 'Organization details'}
        subtitle={activeDetails ? `${activeDetails.slug} · ${activeDetails.vertical}` : undefined}
        size="lg"
      >
        {detailsLoading ? (
          <p className="text-sm text-muted py-4">Loading organization details…</p>
        ) : detailsError ? (
          <p className="text-sm text-hot py-2">{detailsError}</p>
        ) : activeDetails ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-bg-glass p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-muted font-semibold">Guest frontpage</div>
                <div className="text-sm font-mono text-ink truncate mt-0.5">/s/{activeDetails.slug}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  className="btn-secondary !h-8 text-xs gap-1"
                  onClick={() => copyFrontpageLink(activeDetails.slug)}
                >
                  {copiedSlug === activeDetails.slug ? <Check size={13} /> : <Copy size={13} />}
                  {copiedSlug === activeDetails.slug ? 'Copied' : 'Copy link'}
                </button>
                <a
                  href={`/s/${activeDetails.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary !h-8 text-xs gap-1"
                >
                  <ExternalLink size={13} />
                  Open frontpage
                </a>
              </div>
            </div>

            {details?.counts ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-line p-3">
                  <div className="text-[11px] text-muted">Branches</div>
                  <div className="text-lg font-bold text-ink">{details.counts.branches}</div>
                </div>
                <div className="rounded-xl border border-line p-3">
                  <div className="text-[11px] text-muted">Services</div>
                  <div className="text-lg font-bold text-ink">{details.counts.services}</div>
                </div>
                <div className="rounded-xl border border-line p-3">
                  <div className="text-[11px] text-muted">Staff</div>
                  <div className="text-lg font-bold text-ink">{details.counts.staff}</div>
                </div>
                <div className="rounded-xl border border-line p-3">
                  <div className="text-[11px] text-muted">Customers</div>
                  <div className="text-lg font-bold text-ink">{details.counts.customers}</div>
                </div>
              </div>
            ) : null}

            {details?.branding ? (
              <div className="rounded-xl border border-line p-3.5">
                <div className="text-[11px] uppercase tracking-wider text-muted font-semibold mb-2">
                  Guest header preview
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {details.branding.logoUrl ? (
                      <img
                        src={details.branding.logoUrl}
                        alt=""
                        className="h-10 w-10 rounded-lg border border-line object-cover shrink-0"
                      />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-bg-glass text-muted shrink-0">
                        <Building2 size={18} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-ink truncate">
                        {details.branding.displayLine1 || activeDetails.name}
                      </div>
                      {details.branding.displayLine2 ? (
                        <div className="text-xs text-muted truncate">{details.branding.displayLine2}</div>
                      ) : null}
                    </div>
                  </div>
                  <Link
                    to="/platform/guest-branding"
                    onClick={closeOrgModal}
                    className="text-xs font-semibold text-sky2 hover:underline shrink-0"
                  >
                    Edit shared logo
                  </Link>
                </div>
              </div>
            ) : null}

            {details?.branches && details.branches.length > 0 ? (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-muted font-semibold mb-2">
                  Branches ({details.branches.length})
                </div>
                <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                  {details.branches.map((b) => (
                    <li
                      key={b.id}
                      className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm"
                    >
                      <MapPin size={14} className="text-muted shrink-0" />
                      <span className="font-medium text-ink">{b.name}</span>
                      {b.area ? <span className="text-xs text-muted">· {b.area}</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>
                Org ID: <code className="text-ink">{activeDetails.id}</code>
              </span>
              {activeDetails.createdAt ? (
                <span>Joined {new Date(activeDetails.createdAt).toLocaleDateString()}</span>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
