import { Card } from '@/components/Card';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { downloadExcelTemplate, parseSpreadsheetFile } from '@/lib/excelImport';
import { FileSpreadsheet, ListTree, Pencil, Plus, Scissors, Trash2, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddGuestCategoryModal, type CategoryModalMode } from './AddGuestCategoryModal';
import type { CategoryAudience, GuestCategoryRow } from './guestCategoryTypes';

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
  const [audienceFilter, setAudienceFilter] = useState<CategoryAudience>('ALL');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
        audience: c.audience ?? 'ALL',
        imageUrl: c.imageUrl ?? '',
      }));
    setRows(mains);
    onCategoriesChange?.(mains);
  }, [onCategoriesChange, apiScope, vertical]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const sorted = useMemo(() => {
    const list = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
    if (audienceFilter === 'ALL') return list;
    return list.filter((c) => (c.audience ?? 'ALL') === audienceFilter || (c.audience ?? 'ALL') === 'ALL');
  }, [rows, audienceFilter]);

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

  async function downloadCategoryTemplate() {
    await downloadExcelTemplate('lonsa-categories-template.xlsx', 'Categories', [
      ['label', 'slug', 'fullLabel', 'audience', 'sortOrder', 'imageUrl', 'isVisible', 'showInGuestHeader'],
      ['Haircut & Styling', 'haircut-styling', 'Haircut & Styling', 'ALL', 10, '', true, true],
      ['Bridal Makeup', 'bridal-makeup', 'Bridal Makeup', 'WOMEN', 20, '', true, true],
      ['Beard Grooming', 'beard-grooming', 'Beard & Shave', 'MEN', 30, '', true, true],
    ]);
  }

  async function uploadCategorySpreadsheet(file: File) {
    if (!canEdit) return;
    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      const records = await parseSpreadsheetFile(file);
      const res = await apiFetch('/admin/guest-categories/bulk', {
        method: 'POST',
        body: JSON.stringify({ vertical, records }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error?.message ?? 'Excel import failed.');
        return;
      }
      invalidateApiCache();
      const errCount = (json.errors ?? []).length;
      setMessage(
        `Added ${json.createdCount ?? 0}, updated ${json.updatedCount ?? 0} categor${
          (json.createdCount ?? 0) + (json.updatedCount ?? 0) === 1 ? 'y' : 'ies'
        }${errCount ? ` · ${errCount} row(s) skipped` : ''}.`,
      );
      await load();
    } catch {
      setError('Could not read file — use .xlsx or .csv from the template.');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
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
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              className="btn-secondary !h-9 text-sm gap-1.5"
              onClick={() => void downloadCategoryTemplate()}
              title="Download Excel template for categories"
            >
              <FileSpreadsheet size={15} />
              Template
            </button>
            <button
              type="button"
              className="btn-secondary !h-9 text-sm gap-1.5"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              {importing ? 'Uploading…' : 'Upload Excel'}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadCategorySpreadsheet(file);
              }}
            />
            <button
              type="button"
              className="btn-primary !h-9 text-sm gap-1.5"
              onClick={() => {
                setEditRow(null);
                setModalOpen(true);
              }}
            >
              <Plus size={16} />
              Add main category
            </button>
          </div>
        ) : null}
      </div>

      {error ? <p className="text-sm text-hot mb-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mb-3">{message}</p> : null}

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {(
          [
            { value: 'ALL', label: 'All' },
            { value: 'WOMEN', label: 'Women' },
            { value: 'MEN', label: 'Men' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setAudienceFilter(tab.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              audienceFilter === tab.value
                ? 'border-sky2 bg-bg-glass text-ink'
                : 'border-line text-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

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
              <div className="flex items-center gap-2">
                <span className="font-semibold text-ink">{parent.label}</span>
                <span className="rounded-full border border-line bg-bg-glass px-2 py-0.5 text-[10px] font-semibold text-muted">
                  {parent.audience === 'WOMEN' ? 'Women' : parent.audience === 'MEN' ? 'Men' : 'Unisex'}
                </span>
              </div>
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