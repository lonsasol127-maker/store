import { apiFetch } from '@/lib/api';
import { useRef, useState } from 'react';

type Props = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  uploadFolder?: 'catalog' | 'banner';
  /** Salon owner uploads need an org; Superadmin uses platform bucket. */
  uploadTarget?: 'tenant' | 'platform';
  vertical?: string;
  placeholder?: string;
  inputClassName?: string;
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export function GuestImageField({
  label,
  value,
  onChange,
  uploadFolder = 'catalog',
  uploadTarget = 'tenant',
  vertical = 'SALON',
  placeholder = 'https://…',
  inputClassName = 'inp',
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function handleFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setUploadError('Choose an image file (JPEG, PNG, WebP, or GIF).');
      return;
    }
    if (file.size > 2_500_000) {
      setUploadError('Image must be 2.5 MB or smaller.');
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const uploadPath =
        uploadTarget === 'platform' ? '/admin/media/upload' : '/guest/media/upload';
      const body =
        uploadTarget === 'platform'
          ? { dataUrl, folder: uploadFolder, vertical }
          : { dataUrl, folder: uploadFolder };
      const res = await apiFetch(uploadPath, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          json?.error?.message ??
          (typeof json?.message === 'string' ? json.message : null) ??
          `Upload failed (${res.status})`;
        setUploadError(msg);
        return;
      }
      if (typeof json.publicUrl === 'string' && json.publicUrl) {
        onChange(json.publicUrl);
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      setUploadError(
        detail && /failed to fetch/i.test(detail)
          ? 'Could not reach the API — keep npm run dev running and VITE_API_URL=http://localhost:8080 in .env, then refresh.'
          : detail || 'Upload failed — try a smaller image (under 1 MB) or check Supabase Storage bucket org-guest.',
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <label className="lbl">{label}</label>
      <input
        className={inputClassName}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          className="btn-ghost !h-9 text-sm"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? 'Uploading…' : 'Upload image'}
        </button>
        {value ? (
          <img src={value} alt="" className="h-14 w-14 rounded-lg border border-line object-cover" />
        ) : null}
      </div>
      {uploadError ? <p className="mt-1 text-[13px] text-hot">{uploadError}</p> : null}
    </div>
  );
}