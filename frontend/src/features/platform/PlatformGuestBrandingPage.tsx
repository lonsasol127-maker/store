import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageLoading } from '@/components/ui/PageState';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { brandWordmarkFromSalonName, effectiveGuestAppSealUrl } from '@/features/customer-salon-app/customerSalonBranding';
import { CustomerSalonPlumHeader } from '@/features/customer-salon-app/CustomerSalonPlumHeader';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import '@/features/customer-salon-app/customer-salon-home.css';

type OrgPreview = { name: string; slug: string };

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function PlatformGuestBrandingPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoUrl, setLogoUrl] = useState('');
  const [salons, setSalons] = useState<OrgPreview[]>([]);
  const [previewName, setPreviewName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [brandRes, orgRes] = await Promise.all([
      apiFetch('/admin/guest-app-branding?vertical=SALON'),
      apiFetch('/admin/organizations'),
    ]);
    setLoading(false);
    if (!brandRes.ok) {
      setError('Run migration 019 in Supabase, then refresh.');
      return;
    }
    const brandJson = await brandRes.json();
    setLogoUrl(brandJson.branding?.logoUrl ?? '');

    if (orgRes.ok) {
      const orgJson = await orgRes.json();
      const list = (orgJson.organizations ?? []) as OrgPreview[];
      setSalons(list);
      setPreviewName(list[0]?.name ?? 'Your Salon');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onFile(file: File) {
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
      const res = await apiFetch('/admin/guest-app-branding/logo-upload', {
        method: 'POST',
        body: JSON.stringify({ vertical: 'SALON', dataUrl }),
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
    setSaving(true);
    setError(null);
    setMessage(null);
    const res = await apiFetch('/admin/guest-app-branding', {
      method: 'PATCH',
      body: JSON.stringify({ vertical: 'SALON', logoUrl: logoUrl.trim() || null }),
    });
    const j = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(j?.error?.message ?? 'Save failed');
      return;
    }
    invalidateApiCache();
    setMessage('Saved — every /s/slug guest app uses this logo; titles use each salon name.');
  }

  const wm = brandWordmarkFromSalonName(previewName);
  const previewSalon = salons.find((s) => s.name === previewName) ?? salons[0];

  return (
    <div className="smart-link-page max-w-4xl">
      <PageHeader
        title="Guest app logo"
        subtitle="One seal for all salons. The wordmark is automatic from each salon’s organization name (e.g. THE / VARUNWALA on /s/varunwala)."
        actions={
          previewSalon ? (
            <a
              href={`/s/${previewSalon.slug}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary !h-9 text-sm"
            >
              Open /s/{previewSalon.slug} ↗
            </a>
          ) : undefined
        }
      />

      {loading ? (
        <PageLoading />
      ) : (
        <Card className="p-5 space-y-4">
          <p className="text-[13px] text-muted leading-relaxed">
            Default seal for every salon: <code className="text-ink">/brand/guest-app-seal.png</code> (Hair Lounge wreath).
            Upload here only if you want to replace that default platform-wide. Titles still come from each salon name.
          </p>

          <div>
            <label className="lbl mb-2 block">Preview title (salon name)</label>
            <select className="inp max-w-md" value={previewName} onChange={(e) => setPreviewName(e.target.value)}>
              {salons.map((s) => (
                <option key={s.slug} value={s.name}>
                  {s.name} (/s/{s.slug})
                </option>
              ))}
            </select>
          </div>

          <div className="platform-guest-brand-preview csa-root">
            <CustomerSalonPlumHeader
              branchName="Main branch"
              salonName={previewName}
              logoUrl={effectiveGuestAppSealUrl(logoUrl)}
              wordmarkLine1={wm.line1}
              wordmarkLine2={wm.line2}
            />
          </div>

          <form onSubmit={(e) => void submit(e)} className="space-y-3">
            <GuestLogoBlock
              logoUrl={logoUrl}
              setLogoUrl={setLogoUrl}
              fileRef={fileRef}
              uploading={uploading}
              onFile={onFile}
            />
            {error ? <p className="text-[13px] text-hot">{error}</p> : null}
            {message ? <p className="text-[13px] font-semibold text-sky2">{message}</p> : null}
            <button type="submit" className="btn-primary !h-10" disabled={saving}>
              {saving ? 'Saving…' : 'Save logo for all salons'}
            </button>
          </form>

          {salons.length > 0 ? (
            <GuestSalonWordmarkList salons={salons} />
          ) : null}
        </Card>
      )}
    </div>
  );
}

function GuestLogoBlock({
  logoUrl,
  setLogoUrl,
  fileRef,
  uploading,
  onFile,
}: {
  logoUrl: string;
  setLogoUrl: (v: string) => void;
  fileRef: { current: HTMLInputElement | null };
  uploading: boolean;
  onFile: (f: File) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-bg-glass">
        <img
          src={effectiveGuestAppSealUrl(logoUrl)}
          alt=""
          className="h-full w-full object-contain"
          title={logoUrl.trim() ? 'Custom platform logo' : 'Default seal (upload to replace for all salons)'}
        />
      </div>
      <div className="flex-1 min-w-[200px] space-y-2">
        <label className="lbl">Logo URL</label>
        <input className="inp" value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://…" />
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
  );
}

function GuestSalonWordmarkList({ salons }: { salons: OrgPreview[] }) {
  return (
    <div className="border-t border-line pt-4">
      <p className="text-[12px] font-semibold text-ink mb-2">Automatic titles per salon</p>
      <ul className="text-[12px] text-muted space-y-1 max-h-40 overflow-y-auto">
        {salons.map((s) => {
          const w = brandWordmarkFromSalonName(s.name);
          return (
            <li key={s.slug}>
              <strong className="text-ink">{s.name}</strong> → {w.line1} / {w.line2}{' '}
              <span className="font-mono">/s/{s.slug}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}