import { Card } from '@/components/Card';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { Pencil, Plus, Scissors, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddGuestCategoryModal, type CategoryModalMode } from './AddGuestCategoryModal';
import type { GuestCategoryRow } from './guestCategoryTypes';

function slugify(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

type Props = {
  /** Bump when parent saves a service so category list can refresh if needed */
  reloadKey?: number;
  onCategoriesChange?: (rows: GuestCategoryRow[]) => void;
  compact?: boolean;
};

export function GuestCategoriesPanel({ reloadKey = 0, onCategoriesChange, compact }: Props) {
  const [rows, setRows] = useState<GuestCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<CategoryModalMode>('main');
  const [editRow, setEditRow] = useState<GuestCategoryRow | null>(null);
  const [subParentSlug, setSubParentSlug] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch('/guest/settings');
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError('Run migrations 010 and 012 in Supabase, then refresh.');
      setRows([]);
      onCategoriesChange?.([]);
      return;
    }
    const cats = (json.categories ?? []) as GuestCategoryRow[];
    const mapped = cats.length
      ? cats.map((c) => ({
          id: c.id,
          slug: c.slug,
          label: c.label,
          fullLabel: c.fullLabel ?? c.label,
          parentSlug: c.parentSlug ?? null,
          sortOrder: c.sortOrder ?? 0,
          isVisible: c.isVisible !== false,
          showInGuestHeader: c.showInGuestHeader !== false,
          isPackagesBadge: Boolean(c.isPackagesBadge),
          imageUrl: c.imageUrl ?? '',
        }))
      : [];
    setRows(mapped);
    onCategoriesChange?.(mapped);
  }, [onCategoriesChange]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const parents = useMemo(
    () => rows.filter((r) => !r.parentSlug).sort((a, b) => a.sortOrder - b.sortOrder),
    [rows],
  );

  const parentOptions = useMemo(
    () => parents.map((p) => ({ slug: p.slug, label: p.label })),
    [parents],
  );

  function categoryBody(row: GuestCategoryRow) {
    return {
      ...row,
      slug: row.slug || slugify(row.label),
      fullLabel: row.fullLabel || row.label,
    };
  }

  function openAddMain() {
    setEditRow(null);
    setSubParentSlug(null);
    setModalMode('main');
    setModalOpen(true);
  }

  function openAddSub(parentSlug: string) {
    if (!parents.length) return;
    setEditRow(null);
    setSubParentSlug(parentSlug);
    setModalMode('sub');
    setModalOpen(true);
  }

  function openEdit(row: GuestCategoryRow) {
    setEditRow(row);
    setSubParentSlug(row.parentSlug);
    setModalMode(row.parentSlug ? 'sub' : 'main');
    setModalOpen(true);
  }

  async function handleModalSave(row: GuestCategoryRow): Promise<boolean> {
    setSaving(true);
    setMessage(null);
    setError(null);
    const body = categoryBody(row);
    const isEdit = Boolean(editRow?.id);
    const res = await apiFetch(
      isEdit ? `/guest/categories/${editRow!.id}` : '/guest/categories',
      {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      },
    );
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(json?.error?.message ?? `Could not save (HTTP ${res.status}).`);
      return false;
    }
    invalidateApiCache();
    setMessage(isEdit ? 'Category updated.' : 'Category added.');
    await load();
    return true;
  }

  async function removeCategory(target: GuestCategoryRow) {
    if (!target.id) {
      setError('Missing category id — refresh the page and try again.');
      return;
    }
    const ok = window.confirm(
      target.parentSlug
        ? `Delete subcategory “${target.label}”?`
        : `Delete “${target.label}” and all its subcategories?`,
    );
    if (!ok) return;

    setSaving(true);
    setError(null);
    setMessage(null);
    const res = await apiFetch(`/guest/categories/${target.id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(json?.error?.message ?? `Could not delete (HTTP ${res.status}).`);
      return;
    }
    invalidateApiCache();
    setMessage('Category deleted.');
    await load();
  }

  if (loading) {
    return (
      <div id="guest-categories" className="mb-8">
        <p className="text-sm text-muted">Loading guest categories…</p>
      </div>
    );
  }

  return (
    <section id="guest-categories" className="mb-10">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[17px] font-semibold text-ink">Guest categories</h2>
          <p className="text-[13px] text-muted mt-1 max-w-2xl leading-relaxed">
            {compact
              ? 'Main categories appear on the guest home row; subcategories group services when customers book.'
              : 'Add main categories, then subcategories under each. When you add a service below, pick main + sub from this list.'}
          </p>
        </div>
        <button type="button" className="btn-primary !h-9 text-sm gap-1.5 shrink-0" onClick={openAddMain}>
          <Plus size={16} />
          Add category
        </button>
      </div>

      {error ? <p className="text-sm text-hot mb-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mb-3">{message}</p> : null}

      {parents.length === 0 ? (
        <Card className="p-6 max-w-xl">
          <p className="text-[14px] font-semibold text-ink">Add a main category first</p>
          <p className="text-sm text-muted mt-2 leading-relaxed">
            Example: Nails → Gel manicure, Facial → Cleanup. Services use the <strong className="text-ink">subcategory</strong>{' '}
            in the add-service form.
          </p>
          <button type="button" className="btn-secondary !h-9 mt-4 text-sm" onClick={openAddMain}>
            Add category
          </button>
        </Card>
      ) : (
        <div className="space-y-4 max-w-3xl">
          {parents.map((parent) => {
            const subs = rows
              .filter((r) => r.parentSlug === parent.slug)
              .sort((a, b) => a.sortOrder - b.sortOrder);

            return (
              <Card key={parent.id ?? parent.slug} className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  {parent.imageUrl ? (
                    <img
                      src={parent.imageUrl}
                      alt=""
                      className="h-14 w-14 rounded-xl border border-line object-cover shrink-0"
                    />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-xl border border-line bg-bg-glass text-muted shrink-0">
                      <Scissors size={20} />
                    </span>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-ink">{parent.label}</h3>
                      <span className="text-[11px] text-muted font-mono">{parent.slug}</span>
                      {!parent.isVisible ? <span className="text-[11px] text-hot">hidden</span> : null}
                    </div>
                    <p className="text-[12px] text-muted mt-0.5">
                      {subs.length} subcategor{subs.length === 1 ? 'y' : 'ies'}
                      {parent.showInGuestHeader ? ' · on home row' : ''}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <button
                        type="button"
                        className="btn-secondary !h-8 text-xs"
                        onClick={() => openAddSub(parent.slug)}
                      >
                        + Add subcategory
                      </button>
                      <button type="button" className="icon-btn" title="Edit" onClick={() => openEdit(parent)}>
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn text-hot"
                        title="Delete"
                        onClick={() => void removeCategory(parent)}
                        disabled={saving}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>

                {subs.length > 0 ? (
                  <ul className="mt-4 border-t border-line pt-3 space-y-2">
                    {subs.map((sub) => (
                      <li
                        key={sub.id ?? sub.slug}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2"
                      >
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-ink">{sub.label}</span>
                          <span className="text-[11px] text-muted ml-2 font-mono">{sub.slug}</span>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" className="icon-btn" title="Edit" onClick={() => openEdit(sub)}>
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn text-hot"
                            title="Delete"
                            onClick={() => void removeCategory(sub)}
                            disabled={saving}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-[12px] text-muted border-t border-line pt-3">
                    No subcategories yet — add one, then pick it when you add a service.
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <AddGuestCategoryModal
        open={modalOpen}
        mode={modalMode}
        parentOptions={parentOptions}
        initialParentSlug={subParentSlug}
        editRow={editRow}
        onClose={() => setModalOpen(false)}
        onSave={handleModalSave}
      />

      {saving ? <p className="mt-3 text-sm text-muted">Saving…</p> : null}
    </section>
  );
}