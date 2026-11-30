import { Card } from '@/components/Card';
import { GuestImageField } from '@/components/GuestImageField';
import { PageHeader } from '@/components/PageHeader';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { inr } from '@/lib/format';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { useSearchParams } from 'react-router-dom';

type MainCat = { slug: string; label: string };
type SuggestionRow = {
  id?: string;
  name: string;
  durationMinutes: number;
  price: number;
  description: string;
  imageUrl?: string;
  sortOrder: number;
};

function emptyRow(): SuggestionRow {
  return { name: '', durationMinutes: 60, price: 0, description: '', imageUrl: '', sortOrder: 0 };
}

export function PlatformServiceSuggestionsPage() {
  const [searchParams] = useSearchParams();
  const mainFromUrl = searchParams.get('main')?.trim().toLowerCase() ?? '';

  const [mains, setMains] = useState<MainCat[]>([]);
  const [mainSlug, setMainSlug] = useState('');
  const [rows, setRows] = useState<SuggestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMains = useCallback(async () => {
    const res = await apiFetch('/admin/guest-categories?vertical=SALON');
    const json = await res.json();
    if (!res.ok) {
      setError('Could not load platform categories.');
      return;
    }
    const cats = (json.categories ?? []) as { slug: string; label: string; parentSlug?: string | null }[];
    const list = cats.filter((c) => !c.parentSlug).map((c) => ({ slug: c.slug, label: c.label }));
    setMains(list);
    if (list.length) {
      setMainSlug((prev) => {
        if (prev && list.some((m) => m.slug === prev)) return prev;
        if (mainFromUrl && list.some((m) => m.slug === mainFromUrl)) return mainFromUrl;
        return list[0].slug;
      });
    }
  }, [mainFromUrl]);

  const loadSuggestions = useCallback(async (slug: string) => {
    if (!slug) return;
    setLoading(true);
    const res = await apiFetch(
      `/admin/service-suggestions?vertical=SALON&mainSlug=${encodeURIComponent(slug)}`,
    );
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Run migration 017 in Supabase.');
      setRows([]);
      return;
    }
    setRows((json.suggestions ?? []) as SuggestionRow[]);
  }, []);

  useEffect(() => {
    void loadMains();
  }, [loadMains]);

  useEffect(() => {
    if (mainFromUrl && mains.some((m) => m.slug === mainFromUrl)) {
      setMainSlug(mainFromUrl);
    }
  }, [mainFromUrl, mains]);

  useEffect(() => {
    if (mainSlug) void loadSuggestions(mainSlug);
  }, [mainSlug, loadSuggestions]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!mainSlug) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    const payload = rows.filter((r) => r.name.trim()).map((r, i) => ({ ...r, sortOrder: i }));
    const res = await apiFetch('/admin/service-suggestions', {
      method: 'PUT',
      body: JSON.stringify({ vertical: 'SALON', mainSlug, suggestions: payload }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Save failed');
      return;
    }
    invalidateApiCache();
    setRows(json.suggestions ?? payload);
    setMessage('Saved — photos and names flow to Menu builder → AI suggest.');
  }

  async function importDefaults() {
    setImporting(true);
    setError(null);
    const res = await apiFetch('/admin/service-suggestions/import-defaults', {
      method: 'POST',
      body: JSON.stringify({ vertical: 'SALON' }),
    });
    const json = await res.json().catch(() => ({}));
    setImporting(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Import failed');
      return;
    }
    setMessage(`Imported ${json.importedRows ?? 0} rows into empty categories (skips mains that already have data).`);
    if (mainSlug) void loadSuggestions(mainSlug);
  }

  const mainLabel = mains.find((m) => m.slug === mainSlug)?.label ?? mainSlug;

  return (
    <div>
      <PageHeader
        title="Service lists (per main category)"
        subtitle="Service names + default photos for Menu builder → AI suggest. When a salon adds a ticked row, the image here is copied onto their catalog item (they can change it later)."
        actions={
          <button
            type="button"
            className="btn-secondary !h-9 text-sm gap-1.5"
            disabled={importing}
            onClick={() => void importDefaults()}
          >
            <Sparkles size={16} />
            {importing ? 'Importing…' : 'Import built-in catalog'}
          </button>
        }
      />
      {error ? <p className="text-sm text-hot mb-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mb-3">{message}</p> : null}

      <form onSubmit={(e) => void save(e)}>
        <div className="smart-link-triple">
          <aside className="smart-link-aside smart-link-aside--banners">
            <Card className="smart-link-aside-card p-3">
              <h2 className="smart-link-aside-title mb-3">Main categories</h2>
              <ul className="space-y-1">
                {mains.map((m) => (
                  <li key={m.slug}>
                    <button
                      type="button"
                      className={`w-full text-left rounded-lg px-3 py-2 text-[13px] border ${
                        m.slug === mainSlug
                          ? 'border-sky2 bg-bg-glass font-semibold text-ink'
                          : 'border-transparent text-muted hover:bg-bg-glass'
                      }`}
                      onClick={() => setMainSlug(m.slug)}
                    >
                      {m.label}
                      <span className="block text-[10px] font-mono text-muted">{m.slug}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>

          <div className="smart-link-triple-main min-w-0">
            <Card className="p-5">
              <h2 className="text-[15px] font-semibold text-ink mb-1">{mainLabel}</h2>
              <p className="text-[12px] text-muted mb-4">
                Suggested service names (what owners used to call “subcategories”) for{' '}
                <code className="text-ink">{mainSlug}</code>.
              </p>
              {loading ? (
                <p className="text-sm text-muted">Loading…</p>
              ) : (
                <div className="space-y-3 max-h-[min(65vh,520px)] overflow-y-auto pr-1">
                  {rows.length === 0 ? (
                    <p className="text-sm text-muted">No rows yet — Import built-in catalog or add below.</p>
                  ) : null}
                  {rows.map((row, i) => (
                    <div key={row.id ?? i} className="rounded-lg border border-line p-3 space-y-2">
                      <input
                        className="inp !h-9 text-sm"
                        placeholder="Service name (guest-facing)"
                        value={row.name}
                        onChange={(e) =>
                          setRows((prev) => prev.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))
                        }
                      />
                      <GuestImageField
                        label="Default service photo"
                        value={row.imageUrl ?? ''}
                        onChange={(url) =>
                          setRows((prev) => prev.map((r, j) => (j === i ? { ...r, imageUrl: url } : r)))
                        }
                        uploadTarget="platform"
                        uploadFolder="catalog"
                        vertical="SALON"
                        inputClassName="inp !h-9 text-sm"
                      />
                      <SuggestionRowFields i={i} row={row} setRows={setRows} />
                      <button
                        type="button"
                        className="text-xs text-hot flex items-center gap-1"
                        onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn-secondary !h-9 text-sm gap-1"
                    onClick={() => setRows((prev) => [...prev, emptyRow()])}
                  >
                    <Plus size={14} />
                    Add suggestion
                  </button>
                </div>
              )}
              <button type="submit" className="btn-primary !h-10 mt-4" disabled={saving || !mainSlug}>
                {saving ? 'Saving…' : 'Save suggestions'}
              </button>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}

function SuggestionRowFields({
  i,
  row,
  setRows,
}: {
  i: number;
  row: SuggestionRow;
  setRows: Dispatch<SetStateAction<SuggestionRow[]>>;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <input
        type="number"
        className="inp !h-9 text-sm"
        placeholder="Min"
        value={row.durationMinutes}
        onChange={(e) =>
          setRows((prev) =>
            prev.map((r, j) => (j === i ? { ...r, durationMinutes: Number(e.target.value) || 60 } : r)),
          )
        }
      />
      <input
        type="number"
        className="inp !h-9 text-sm"
        placeholder="₹ hint"
        value={row.price}
        onChange={(e) =>
          setRows((prev) => prev.map((r, j) => (j === i ? { ...r, price: Number(e.target.value) || 0 } : r)))
        }
      />
      <span className="text-[11px] text-muted self-center">{inr(row.price)}</span>
    </div>
  );
}