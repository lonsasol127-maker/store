import { Card } from '@/components/Card';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { ListTree, Pencil, Plus, Scissors, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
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
  reloadKey?: number;
  onCategoriesChange?: (rows: GuestCategoryRow[]) => void;
  readOnly?: boolean;
  apiScope?: 'owner' | 'platform';
  vertical?: string;
};

export function GuestCategoriesPanel({
  reloadKey = 0,
  onCategoriesChange,
  readOnly = false,
  apiScope = 'owner',
  vertical = 'SALON',
}: Props) {
  const canEdit = apiScope === 'platform' && !readOnly;
  const [rows, setRows] = useState<GuestCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editRow, setEditRow] = useState<GuestCategoryRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res =
      apiScope === 'platform'
        ? await apiFetch(`/admin/guest-categories?vertical=${encodeURIComponent(vertical)}`)
        : await apiFetch('/guest/settings');
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(
        apiScope === 'platform'
          ? 'Could not load platform categories. Run migrations 013–014 in Supabase.'
          : 'Run migrations 010–014 in Supabase, then refresh.',
      );
      setRows([]);
      onCategoriesChange?.([]);
      return;
    }
    const cats = (json.categories ?? []) as GuestCategoryRow[];
    const mains = cats
      .filter((c) => !c.parentSlug)
      .map((c) => ({
        id: c.id,
        slug: c.slug,
        label: c.label,
        fullLabel: c.fullLabel ?? c.label,
        parentSlug: null,
        sortOrder: c.sortOrder ?? 0,
        isVisible: c.isVisible !== false,
        showInGuestHeader: c.showInGuestHeader !== false,
        isPackagesBadge: Boolean(c.isPackagesBadge),
        imageUrl: c.imageUrl ?? '',
      }));
    setRows(mains);
    onCategoriesChange?.(mains);
  }, [onCategoriesChange, apiScope, vertical]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const sorted = useMemo(() => [...rows].sort((a, b) => a.sortOrder - b.sortOrder), [rows]);

  async function handleModalSave(row: GuestCategoryRow): Promise<boolean> {
    if (!canEdit) return false;
    setSaving(true);
    setMessage(null);
    setError(null);
    const body = {
      ...row,
      slug: row.slug || slugify(row.label),
      fullLabel: row.fullLabel || row.label,
      parentSlug: null,
      vertical,
    };
    const isEdit = Boolean(editRow?.id);
    const path = isEdit ? `/admin/guest-categories/${editRow!.id}` : '/admin/guest-categories';
    const res = await apiFetch(path, {
      method: isEdit ? 'PATCH' : 'POST',
      body: JSON.stringify(body),
    });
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
    if (!canEdit || !target.id) return;
    if (!window.confirm(`Delete main category “${target.label}”?`)) return;
    setSaving(true);
    const res = await apiFetch(`/admin/guest-categories/${target.id}`, { method: 'DELETE' });
    setSaving(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.error?.message ?? 'Could not delete');
      return;
    }
    invalidateApiCache();
    setMessage('Category deleted.');
    await load();
  }

  if (loading) {
    return <p className="text-sm text-muted mb-8">Loading guest categories…</p>;
  }

  return (
    <section className="mb-10">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[17px] font-semibold text-ink">Main categories (platform)</h2>
          <p className="text-[13px] text-muted mt-1 max-w-2xl leading-relaxed">
            Home-row circles for every salon. Under each main, define default services in{' '}
            <strong className="text-ink">Platform → Service lists</strong> (Menu builder “AI suggest” reads from there).
          </p>
        </div>
        {canEdit ? (
          <button type="button" className="btn-primary !h-9 text-sm gap-1.5 shrink-0" onClick={() => { setEditRow(null); setModalOpen(true); }}>
            <Plus size={16} />
            Add main category
          </button>
        ) : null}
      </div>

      {error ? <p className="text-sm text-hot mb-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mb-3">{message}</p> : null}

      <div className="space-y-3 max-w-3xl">
        {sorted.map((parent) => (
          <Card key={parent.id ?? parent.slug} className="p-4 flex flex-wrap items-center gap-3">
            {parent.imageUrl ? (
              <img src={parent.imageUrl} alt="" className="h-12 w-12 rounded-xl border border-line object-cover" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-bg-glass text-muted">
                <Scissors size={18} />
              </span>
            )}
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-ink">{parent.label}</div>
              <div className="text-[11px] text-muted font-mono">{parent.slug}</div>
            </div>
            {canEdit ? (
              <div className="flex flex-wrap items-center gap-1">
                <Link
                  to={`/platform/service-suggestions?main=${encodeURIComponent(parent.slug)}`}
                  className="btn-secondary !h-8 text-xs gap-1 shrink-0"
                  title="Edit default services for this main"
                >
                  <ListTree size={14} />
                  Service list
                </Link>
                <button type="button" className="icon-btn" title="Edit" onClick={() => { setEditRow(parent); setModalOpen(true); }}>
                  <Pencil size={16} />
                </button>
                <button type="button" className="icon-btn text-hot" title="Delete" disabled={saving} onClick={() => void removeCategory(parent)}>
                  <Trash2 size={16} />
                </button>
              </div>
            ) : null}
          </Card>
        ))}
      </div>

      <AddGuestCategoryModal
        open={modalOpen}
        mode={'main' satisfies CategoryModalMode}
        parentOptions={[]}
        initialParentSlug={null}
        editRow={editRow}
        onClose={() => setModalOpen(false)}
        onSave={handleModalSave}
        imageUploadTarget={apiScope === 'platform' ? 'platform' : 'tenant'}
        vertical={vertical}
      />
      {saving ? <p className="mt-3 text-sm text-muted">Saving…</p> : null}
    </section>
  );
}