import { Card } from '@/components/Card';
import { GuestImageField } from '@/components/GuestImageField';
import { PageHeader } from '@/components/PageHeader';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { downloadExcelTemplate, parseSpreadsheetFile } from '@/lib/excelImport';
import { inr } from '@/lib/format';
import { FileSpreadsheet, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useSearchParams } from 'react-router-dom';

type Audience = 'ALL' | 'WOMEN' | 'MEN';
type MainCat = { slug: string; label: string; audience?: Audience };
type SuggestionRow = {
  id?: string;
  _clientKey?: string;
  name: string;
  durationMinutes: number;
  price: number;
  description: string;
  imageUrl?: string;
  audience?: Audience;
  sortOrder: number;
};

let nextClientKey = 1;
function emptyRow(audience: Audience = 'ALL'): SuggestionRow {
  return {
    _clientKey: `new-${nextClientKey++}`,
    name: '',
    durationMinutes: 60,
    price: 0,
    description: '',
    imageUrl: '',
    audience,
    sortOrder: 0,
  };
}

function audienceBadgeLabel(audience?: Audience) {
  if (audience === 'WOMEN') return 'Women';
  if (audience === 'MEN') return 'Men';
  return 'All';
}

export function PlatformServiceSuggestionsPage() {
  const [searchParams] = useSearchParams();
  const mainFromUrl = searchParams.get('main')?.trim().toLowerCase() ?? '';

  const [mains, setMains] = useState<MainCat[]>([]);
  const [mainSlug, setMainSlug] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<'ALL' | 'WOMEN' | 'MEN'>('ALL');
  const [rows, setRows] = useState<SuggestionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);

  const loadMains = useCallback(async () => {
    const res = await apiFetch('/admin/guest-categories?vertical=SALON');
    const json = await res.json();
    if (!res.ok) {
      setError('Could not load platform categories.');
      return;
    }
    const cats = (json.categories ?? []) as {
      slug: string;
      label: string;
      parentSlug?: string | null;
      audience?: Audience;
    }[];
    const list = cats
      .filter((c) => !c.parentSlug)
      .map((c) => ({ slug: c.slug, label: c.label, audience: c.audience ?? 'ALL' }));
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

  async function downloadServicesTemplate() {
    const sampleSlug = mainSlug || 'hair';
    await downloadExcelTemplate('lonsa-service-suggestions-template.xlsx', 'Services', [
      ['name', 'mainSlug', 'audience', 'durationMinutes', 'price', 'description', 'imageUrl'],
      ['Haircut — women', sampleSlug, 'WOMEN', 45, 600, 'Wash & style included', ''],
      ['Haircut — men', sampleSlug, 'MEN', 30, 350, '', ''],
    ]);
  }

  async function uploadServicesSpreadsheet(file: File) {
    setUploadingExcel(true);
    setError(null);
    setMessage(null);
    try {
      const records = await parseSpreadsheetFile(file);
      const res = await apiFetch('/admin/service-suggestions/bulk', {
        method: 'POST',
        body: JSON.stringify({ vertical: 'SALON', mainSlug, records }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error?.message ?? 'Excel import failed.');
        return;
      }
      invalidateApiCache();
      const errCount = (json.errors ?? []).length;
      setMessage(
        `Added ${json.createdCount ?? 0}, updated ${json.updatedCount ?? 0} service(s)${
          errCount ? ` · ${errCount} row(s) skipped` : ''
        }.`,
      );
      if (mainSlug) void loadSuggestions(mainSlug);
    } catch {
      setError('Could not read file — use .xlsx or .csv from the template.');
    } finally {
      setUploadingExcel(false);
      if (excelInputRef.current) excelInputRef.current.value = '';
    }
  }

  const mainCat = mains.find((m) => m.slug === mainSlug);
  const mainLabel = mainCat?.label ?? mainSlug;
  const visibleMains =
    audienceFilter === 'ALL'
      ? mains
      : mains.filter((m) => (m.audience ?? 'ALL') === audienceFilter || (m.audience ?? 'ALL') === 'ALL');

  function addNewServiceAtTop() {
    const defaultAud: Audience =
      audienceFilter !== 'ALL' ? audienceFilter : (mainCat?.audience ?? 'ALL');
    setRows((prev) => [emptyRow(defaultAud), ...prev]);
  }

  return (
    <div>
      <PageHeader
        title="Service lists (per main category)"
        subtitle="Service names + default photos for Menu builder → AI suggest. When a salon adds a ticked row, the image here is copied onto their catalog item (they can change it later)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-secondary !h-9 text-sm gap-1.5"
              onClick={() => void downloadServicesTemplate()}
              title="Download Excel template for services"
            >
              <FileSpreadsheet size={15} />
              Template
            </button>
            <button
              type="button"
              className="btn-secondary !h-9 text-sm gap-1.5"
              disabled={uploadingExcel}
              onClick={() => excelInputRef.current?.click()}
            >
              <Upload size={15} />
              {uploadingExcel ? 'Uploading…' : 'Upload Excel'}
            </button>
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void uploadServicesSpreadsheet(file);
              }}
            />
            <button
              type="button"
              className="btn-secondary !h-9 text-sm gap-1.5"
              disabled={importing}
              onClick={() => void importDefaults()}
            >
              <Sparkles size={16} />
              {importing ? 'Importing…' : 'Import built-in catalog'}
            </button>
          </div>
        }
      />
      {error ? <p className="text-sm text-hot mb-3">{error}</p> : null}
      {message ? <p className="text-sm font-semibold text-sky2 mb-3">{message}</p> : null}

      <form onSubmit={(e) => void save(e)}>
        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-4 items-start mt-2">
          <aside className="lg:sticky lg:top-3">
            <Card className="smart-link-aside-card p-3">
              <h2 className="smart-link-aside-title mb-2">Main categories</h2>
              <div className="flex gap-1 mb-3">
                {(['ALL', 'WOMEN', 'MEN'] as const).map((aud) => (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => setAudienceFilter(aud)}
                    className={`flex-1 rounded-md px-2 py-1 text-[11px] font-semibold border transition ${
                      audienceFilter === aud
                        ? 'border-sky2 bg-bg-glass text-ink'
                        : 'border-transparent text-muted hover:bg-bg-glass'
                    }`}
                  >
                    {aud === 'ALL' ? 'All' : aud === 'WOMEN' ? 'Women' : 'Men'}
                  </button>
                ))}
              </div>
              <ul className="space-y-1">
                {visibleMains.map((m) => (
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
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate">{m.label}</span>
                        {m.audience && m.audience !== 'ALL' ? (
                          <span className="shrink-0 rounded-full bg-bg-glass border border-line px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                            {audienceBadgeLabel(m.audience)}
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-[10px] font-mono text-muted">{m.slug}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>

          <div className="min-w-0">
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4 pb-3 border-b border-line">
                <div>
                  <h2 className="text-[15px] font-semibold text-ink mb-1">{mainLabel}</h2>
                  <p className="text-[12px] text-muted">
                    Suggested service names for <code className="text-ink">{mainSlug}</code>. New services appear at the top.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    className="btn-primary !h-9 text-sm gap-1.5"
                    disabled={loading || !mainSlug}
                    onClick={addNewServiceAtTop}
                  >
                    <Plus size={15} />
                    Add service
                  </button>
                  <button type="submit" className="btn-secondary !h-9 text-sm" disabled={saving || !mainSlug}>
                    {saving ? 'Saving…' : 'Save list'}
                  </button>
                </div>
              </div>
              {loading ? (
                <p className="text-sm text-muted">Loading…</p>
              ) : (
                <div className="space-y-3 max-h-[min(65vh,520px)] overflow-y-auto pr-1">
                  {rows.length === 0 ? (
                    <p className="text-sm text-muted">
                      No rows yet — click <strong className="text-ink">+ Add service</strong> above or Import built-in catalog.
                    </p>
                  ) : null}
                  {rows.map((row, i) => (
                    <div key={row.id ?? row._clientKey ?? i} className="rounded-lg border border-line p-3 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          className="inp !h-9 text-sm flex-1 min-w-[180px]"
                          placeholder="Service name (guest-facing)"
                          value={row.name}
                          onChange={(e) =>
                            setRows((prev) => prev.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))
                          }
                        />
                        <div className="flex items-center rounded-lg border border-line p-0.5 bg-bg-glass shrink-0">
                          {(['ALL', 'WOMEN', 'MEN'] as const).map((aud) => (
                            <button
                              key={aud}
                              type="button"
                              onClick={() =>
                                setRows((prev) =>
                                  prev.map((r, j) => (j === i ? { ...r, audience: aud } : r)),
                                )
                              }
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold transition ${
                                (row.audience ?? 'ALL') === aud
                                  ? 'bg-sky2 text-white'
                                  : 'text-muted hover:text-ink'
                              }`}
                            >
                              {aud === 'ALL' ? 'All' : aud === 'WOMEN' ? 'Women' : 'Men'}
                            </button>
                          ))}
                        </div>
                      </div>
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
                </div>
              )}
              {rows.length > 0 ? (
                <button type="submit" className="btn-primary !h-10 mt-4" disabled={saving || !mainSlug}>
                  {saving ? 'Saving…' : 'Save suggestions'}
                </button>
              ) : null}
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
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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