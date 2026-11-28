import { Modal } from '@/components/ui/Modal';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { brandWordmarkFromSalonName } from '@/features/customer-salon-app/customerSalonBranding';
import { FormEvent, useEffect, useRef, useState } from 'react';

type OrgSummary = {
  id: string;
  name: string;
  slug: string;
};

type Props = {
  org: OrgSummary | null;
  onClose: () => void;
  onSaved: () => void;
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function PlatformOrgBrandingModal({ org, onClose, onSaved }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoUrl, setLogoUrl] = useState('');
  const [wordmarkLine1, setWordmarkLine1] = useState('');
  const [wordmarkLine2, setWordmarkLine2] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (!org) return;
    setError(null);
    setFetching(true);
    void (async () => {
      const res = await apiFetch(`/admin/organizations/${org.id}`);
      setFetching(false);
      if (!res.ok) {
        setError('Could not load branding.');
        return;
      }
      const json = await res.json();
      const b = json.organization?.branding ?? {};
      setLogoUrl(b.logoUrl ?? '');
      setWordmarkLine1(b.wordmarkLine1 ?? '');
      setWordmarkLine2(b.wordmarkLine2 ?? '');
    })();
  }, [org]);

  async function onFile(file: File) {
    if (!org) return;
    if (!file.type.startsWith('image/')) {
      setError('Choose an image (JPEG, PNG, WebP, GIF).');
      return;
    }
    if (file.size > 2_500_000) {
      setError('Image must be 2.5 MB or smaller.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await apiFetch(`/admin/organizations/${org.id}/logo-upload`, {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      const j = await res.json().catch(() => ({}));
      setUploading(false);
      if (!res.ok) {
        setError(j?.error?.message ?? 'Upload failed');
        return;
      }
      setLogoUrl(j.publicUrl ?? '');
    } catch {
      setUploading(false);
      setError('Upload failed');
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!org) return;
    setLoading(true);
    setError(null);
    const res = await apiFetch(`/admin/organizations/${org.id}/branding`, {
      method: 'PATCH',
      body: JSON.stringify({
        logoUrl: logoUrl.trim() || null,
        wordmarkLine1: wordmarkLine1.trim() || null,
        wordmarkLine2: wordmarkLine2.trim() || null,
      }),
    });
    const j = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(j?.error?.message ?? `Save failed (HTTP ${res.status})`);
      return;
    }
    invalidateApiCache();
    onSaved();
    onClose();
  }

  const preview = org ? brandWordmarkFromSalonName(org.name) : { line1: '', line2: '' };

  return (
    <Modal
      open={!!org}
      onClose={onClose}
      title={org ? `Guest app branding · ${org.name}` : 'Guest app branding'}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="org-branding-form" className="btn-primary" disabled={loading || fetching}>
            {loading ? 'Saving…' : 'Save for guest app'}
          </button>
        </>
      }
    >
      {fetching ? <p className="text-sm text-muted">Loading…</p> : null}
      <form id="org-branding-form" onSubmit={(e) => void submit(e)} className="space-y-4">
        <p className="text-[13px] text-muted leading-relaxed">
          Logo and title in the customer Smart Link header for <strong className="text-ink">/s/{org?.slug}</strong>.
          Stored in Supabase on the organization record.
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-bg-glass"
            aria-hidden
          >
            {logoUrl ? (
              <img src={logoUrl} alt="" className="h-full w-full object-contain" />
            ) : (
              <span className="text-lg font-bold text-muted">?</span>
            )}
          </div>
          <div className="flex-1 min-w-[200px] space-y-2">
            <label className="lbl">Logo URL</label>
            <input
              className="inp"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://… or upload below"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn-secondary !h-9 text-sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? 'Uploading…' : 'Upload logo'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="lbl">Wordmark line 1 (optional)</label>
            <input
              className="inp"
              value={wordmarkLine1}
              onChange={(e) => setWordmarkLine1(e.target.value)}
              placeholder={preview.line1}
            />
          </div>
          <div>
            <label className="lbl">Wordmark line 2 (optional)</label>
            <input
              className="inp"
              value={wordmarkLine2}
              onChange={(e) => setWordmarkLine2(e.target.value)}
              placeholder={preview.line2}
            />
          </div>
        </div>
        <p className="text-[12px] text-muted">
          Leave wordmark blank to auto-split from org name ({preview.line1} / {preview.line2}).
        </p>

        {error ? <p className="text-[13px] text-hot">{error}</p> : null}
      </form>
    </Modal>
  );
}