import { Card } from '@/components/Card';
import type { GuestCategoryRow } from '@/features/smart-link/guestCategoryTypes';
import { guestParents } from '@/features/smart-link/guestCategoryPickers';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { inr } from '@/lib/format';
import { FileSpreadsheet, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';

type Suggestion = {
  name: string;
  durationMinutes: number;
  price: number;
  description?: string;
  imageUrl?: string;
  guestMainSlug: string;
  category: string;
};

type Props = {
  guestCategories: GuestCategoryRow[];
  onImported: () => void;
};

const TEMPLATE_HEADERS = [
  'name',
  'guestMainSlug',
  'price',
  'durationMinutes',
  'imageUrl',
  'description',
  'category',
];

export function GuestServiceMenuBuilder({ guestCategories, onImported }: Props) {
  const mains = useMemo(() => guestParents(guestCategories), [guestCategories]);
  const [mainSlug, setMainSlug] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadSuggestions() {
    if (!mainSlug) return;
    setLoadingSuggestions(true);
    setError(null);
    setMessage(null);
    const res = await apiFetch(`/ai/service-suggestions?mainSlug=${encodeURIComponent(mainSlug)}`);
    const json = await res.json();
    setLoadingSuggestions(false);
    if (!res.ok) {
      setSuggestions([]);
      setError(json?.error?.message ?? 'Could not load suggestions');
      return;
    }
    setSuggestions(json.suggestions ?? []);
    setSelected(new Set((json.suggestions ?? []).map((s: Suggestion) => s.name)));
  }

  async function addSelectedFromAi() {
    const picked = suggestions.filter((s) => selected.has(s.name));
    if (!picked.length) {
      setError('Select at least one suggested service.');
      return;
    }
    setImporting(true);
    setError(null);
    const res = await apiFetch('/catalog/services/bulk', {
      method: 'POST',
      body: JSON.stringify({
        items: picked.map((s) => ({
          name: s.name,
          guestMainSlug: s.guestMainSlug,
          price: s.price,
          durationMinutes: s.durationMinutes,
          description: s.description ?? '',
          imageUrl: s.imageUrl?.trim() || undefined,
          category: s.category,
        })),
      }),
    });
    const json = await res.json();
    setImporting(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Could not add services');
      return;
    }
    invalidateApiCache();
    setMessage(`Added ${json.createdCount ?? 0} service(s) from AI list.`);
    onImported();
  }

  async function downloadTemplate() {
    const XLSX = await import('xlsx');
    const sample = [
      TEMPLATE_HEADERS,
      ['Gel manicure', 'nails', 1200, 45, 'https://example.com/photo.jpg', 'Includes cuticle care', 'Nails'],
    ];
    const ws = XLSX.utils.aoa_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Services');
    XLSX.writeFile(wb, 'lonca-guest-services-template.xlsx');
  }

  async function uploadSpreadsheet(file: File) {
    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const records = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' }) as string[][];
      const res = await apiFetch('/catalog/services/bulk', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? 'Import failed');
        return;
      }
      invalidateApiCache();
      const errCount = (json.errors ?? []).length;
      setMessage(
        `Imported ${json.createdCount ?? 0} service(s)${errCount ? ` · ${errCount} row(s) skipped` : ''}.`,
      );
      onImported();
    } catch {
      setError('Could not read file — use .xlsx or .csv from the template.');
    } finally {
      setImporting(false);
    }
  }

  function toggle(name: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <Card className="p-5 mb-6 max-w-3xl">
      <h2 className="text-[15px] font-semibold text-ink flex items-center gap-2">
        <Sparkles size={18} className="text-sky2" />
        Menu builder
      </h2>
      <p className="text-[13px] text-muted mt-1 leading-relaxed">
        Pick a <strong className="text-ink">main category</strong> set by the platform. Suggested{' '}
        <strong className="text-ink">        service names</strong> (sub-items under that main) also come from Superadmin — tap{' '}
        <strong className="text-ink">AI suggest</strong>, tick what you offer — default photos apply when Superadmin set
        them. You can still change photos and prices on each service later. Platform list: Superadmin →{' '}
        <strong className="text-ink">Service lists</strong>.
      </p>

      {error ? <p className="text-sm text-hot mt-3">{error}</p> : null}
      {message ? <p className="text-sm text-sky2 font-semibold mt-3">{message}</p> : null}

      <div className="mt-4 flex flex-wrap gap-2 items-end">
        <div className="flex-1 min-w-[160px]">
          <label className="lbl">Main category</label>
          <select className="inp" value={mainSlug} onChange={(e) => setMainSlug(e.target.value)}>
            <option value="">Select…</option>
            {mains.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="btn-secondary !h-10"
          disabled={!mainSlug || loadingSuggestions}
          onClick={() => void loadSuggestions()}
        >
          {loadingSuggestions ? 'Loading…' : 'AI suggest'}
        </button>
      </div>

      {suggestions.length > 0 ? (
        <ul className="mt-4 space-y-2 border border-line rounded-xl p-3 max-h-56 overflow-y-auto">
          {suggestions.map((s) => (
            <li key={s.name} className="flex items-start gap-2 text-[13px]">
              <input
                type="checkbox"
                className="mt-1"
                checked={selected.has(s.name)}
                onChange={() => toggle(s.name)}
              />
              {s.imageUrl ? (
                <img
                  src={s.imageUrl}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-lg border border-line object-cover"
                />
              ) : (
                <span className="h-10 w-10 shrink-0 rounded-lg border border-dashed border-line bg-bg-glass" aria-hidden />
              )}
              <span className="flex-1">
                <span className="font-semibold text-ink">{s.name}</span>
                <span className="text-muted">
                  {' '}
                  · {s.durationMinutes} min · {inr(s.price)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {suggestions.length > 0 ? (
        <button
          type="button"
          className="btn-primary !h-9 mt-3 text-sm"
          disabled={importing}
          onClick={() => void addSelectedFromAi()}
        >
          Add selected to menu
        </button>
      ) : null}

      <div className="mt-6 pt-4 border-t border-line">
        <h3 className="text-[13px] font-semibold text-ink flex items-center gap-2">
          <FileSpreadsheet size={16} />
          Excel / CSV import
        </h3>
        <p className="text-[12px] text-muted mt-1">
          Columns: <code className="text-ink">name</code>, <code className="text-ink">guestMainSlug</code> (e.g. nails),{' '}
          <code className="text-ink">price</code>, <code className="text-ink">durationMinutes</code>,{' '}
          <code className="text-ink">imageUrl</code>, <code className="text-ink">description</code>
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          <button type="button" className="btn-secondary !h-9 text-sm" onClick={downloadTemplate}>
            Download template
          </button>
          <label className="btn-primary !h-9 text-sm cursor-pointer inline-flex items-center px-4">
            {importing ? 'Importing…' : 'Upload file'}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              disabled={importing}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void uploadSpreadsheet(f);
              }}
            />
          </label>
        </div>
      </div>
    </Card>
  );
}