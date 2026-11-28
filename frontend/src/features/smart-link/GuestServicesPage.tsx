import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import {
  AddCatalogItemModal,
  type CatalogServiceEdit,
} from '@/features/catalog/AddCatalogItemModal';
import { GuestCategoriesPanel } from '@/features/smart-link/GuestCategoriesPanel';
import type { GuestCategoryRow } from '@/features/smart-link/guestCategoryTypes';
import { guestParents, resolveGuestSlugPicks } from '@/features/smart-link/guestCategoryPickers';
import { serviceMatchesGuestMain } from '@/features/smart-link/serviceCategoryFilters';
import { Modal } from '@/components/ui/Modal';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { SearchField } from '@/components/ui/SearchField';
import { useTenant } from '@/context/TenantContext';
import { useFetch } from '@/hooks/useFetch';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { inr } from '@/lib/format';
import { Pencil, Plus, Scissors, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';

type ServiceRow = CatalogServiceEdit;

function guestCategoryLine(categories: GuestCategoryRow[], slug: string | undefined) {
  if (!slug?.trim()) return '';
  const { mainSlug, subSlug } = resolveGuestSlugPicks(categories, slug);
  const main = categories.find((c) => !c.parentSlug && c.slug === mainSlug);
  const sub = categories.find((c) => c.slug === subSlug && c.parentSlug);
  if (main && sub) return `${main.label} → ${sub.label}`;
  if (sub) return sub.label;
  if (main) return main.label;
  return slug;
}

export function GuestServicesPage() {
  const { ready } = useTenant();
  const location = useLocation();
  const [reloadKey, setReloadKey] = useState(0);
  const [guestCategories, setGuestCategories] = useState<GuestCategoryRow[]>([]);
  const [q, setQ] = useState('');
  const [filterMainSlug, setFilterMainSlug] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editService, setEditService] = useState<ServiceRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data, loading, error } = useFetch<{ services: ServiceRow[] }>(
    ready ? 'catalog/services' : '',
    [ready, reloadKey],
  );

  const mainFilterOptions = useMemo(() => guestParents(guestCategories), [guestCategories]);

  const services = useMemo(() => {
    if (!data?.services) return [];
    const needle = q.trim().toLowerCase();
    return data.services.filter((s) => {
      if (filterMainSlug && !serviceMatchesGuestMain(guestCategories, s, filterMainSlug)) return false;
      if (!needle) return true;
      return (
        s.name.toLowerCase().includes(needle) ||
        s.category.toLowerCase().includes(needle) ||
        (s.guestCategorySlug ?? '').toLowerCase().includes(needle) ||
        guestCategoryLine(guestCategories, s.guestCategorySlug).toLowerCase().includes(needle)
      );
    });
  }, [data, q, filterMainSlug, guestCategories]);

  useEffect(() => {
    if (location.hash !== '#guest-categories') return;
    const t = window.setTimeout(() => {
      document.getElementById('guest-categories')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => window.clearTimeout(t);
  }, [location.hash, reloadKey]);

  function refresh() {
    setReloadKey((k) => k + 1);
  }

  function openAdd() {
    setEditService(null);
    setAddOpen(true);
  }

  function openEdit(s: ServiceRow) {
    setEditService(s);
    setAddOpen(true);
  }

  function closeModal() {
    setAddOpen(false);
    setEditService(null);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await apiFetch(`/catalog/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setDeleteError(j?.error?.message ?? `HTTP ${res.status}`);
      return;
    }
    invalidateApiCache();
    setDeleteTarget(null);
    refresh();
  }

  if (loading) return <PageLoading label="Loading services…" />;
  if (error || !data) return <PageError>Could not load services.</PageError>;

  return (
    <div className="smart-link-page">
      <GuestCategoriesPanel reloadKey={reloadKey} onCategoriesChange={setGuestCategories} />

      <PageHeader
        title="Services"
        subtitle={`${data.services.length} services · pick main + subcategory from the list above`}
        actions={
          <button type="button" className="btn-primary !h-9 text-sm gap-1.5" onClick={openAdd}>
            <Plus size={16} />
            Add service
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="page-search-row page-search-row-wide max-w-md flex-1 min-w-[200px]">
          <SearchField
            value={q}
            onChange={setQ}
            placeholder="Search name, category…"
            aria-label="Search services"
          />
        </div>
        {mainFilterOptions.length > 0 ? (
          <div className="tabs flex-wrap" role="tablist" aria-label="Filter by category">
            <button
              type="button"
              role="tab"
              aria-selected={!filterMainSlug}
              className={!filterMainSlug ? 'on' : ''}
              onClick={() => setFilterMainSlug('')}
            >
              All
            </button>
            {mainFilterOptions.map((p) => (
              <button
                key={p.slug}
                type="button"
                role="tab"
                aria-selected={filterMainSlug === p.slug}
                className={filterMainSlug === p.slug ? 'on' : ''}
                onClick={() => setFilterMainSlug(p.slug)}
              >
                {p.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <Card padding={false} className="overflow-hidden">
        {services.length === 0 ? (
          <p className="text-[13px] text-muted py-12 text-center">
            {q.trim() || filterMainSlug
              ? 'No services match this filter.'
              : 'No services yet — add one for guest booking & POS.'}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {services.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                {s.imageUrl ? (
                  <img
                    src={s.imageUrl}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-lg border border-line object-cover"
                  />
                ) : (
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-bg-glass text-muted"
                    aria-hidden
                  >
                    <Scissors size={18} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-ink text-[14px]">{s.name}</div>
                  <div className="text-[12px] text-muted mt-0.5">
                    {s.category}
                    {s.guestCategorySlug
                      ? ` · guest: ${guestCategoryLine(guestCategories, s.guestCategorySlug)}`
                      : ''}
                    {' · '}
                    {s.durationMinutes} min · {inr(s.price)}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="icon-btn"
                    title="Edit"
                    onClick={() => openEdit(s)}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn text-hot"
                    title="Delete"
                    onClick={() => setDeleteTarget(s)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <AddCatalogItemModal
        open={addOpen}
        mode="service"
        editService={editService}
        guestCategories={guestCategories}
        onClose={closeModal}
        onCreated={refresh}
      />

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete service?"
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary !bg-hot" disabled={deleting} onClick={() => void confirmDelete()}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </>
        }
      >
        <p className="text-[13px] text-muted">
          Remove <strong className="text-ink">{deleteTarget?.name}</strong> from catalog, guest app, and POS?
        </p>
        {deleteError ? <p className="mt-2 text-[13px] text-hot">{deleteError}</p> : null}
      </Modal>
    </div>
  );
}