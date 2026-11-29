import crypto from 'node:crypto';
import { getSupabaseAdmin } from '../lib/supabase.js';

export const GUEST_MEDIA_BUCKET = process.env.SUPABASE_GUEST_MEDIA_BUCKET || 'org-guest';
const MAX_BYTES = 2_500_000;

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

function parseDataUrl(dataUrl) {
  const match = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const contentType = match[1].toLowerCase();
  if (!MIME_TO_EXT[contentType]) return null;
  const buffer = Buffer.from(match[2], 'base64');
  return { contentType, buffer, ext: MIME_TO_EXT[contentType] };
}

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

async function ensurePublicBucket(sb) {
  const { data: buckets, error: listErr } = await sb.storage.listBuckets();
  if (listErr) throw new Error(listErr.message);
  if (buckets?.some((b) => b.name === GUEST_MEDIA_BUCKET)) return;

  const { error } = await sb.storage.createBucket(GUEST_MEDIA_BUCKET, {
    public: true,
    fileSizeLimit: MAX_BYTES,
    allowedMimeTypes: Object.keys(MIME_TO_EXT),
  });
  if (error && !/already exists/i.test(error.message)) {
    throw new Error(
      `Could not create storage bucket "${GUEST_MEDIA_BUCKET}". Create it in Supabase Storage (public) or set SUPABASE_GUEST_MEDIA_BUCKET.`,
    );
  }
}

/**
 * @param {string} orgId
 * @param {{ dataUrl: string, folder?: 'catalog' | 'banner' | 'branding' }} opts
 */
export async function uploadOrgGuestImage(orgId, { dataUrl, folder = 'catalog' }) {
  if (!orgId) throw badRequest('Organization required');

  const parsed = parseDataUrl(dataUrl);
  if (!parsed) throw badRequest('Invalid image — use JPEG, PNG, WebP, or GIF (max 2.5 MB)');

  if (parsed.buffer.length > MAX_BYTES) {
    throw badRequest('Image too large (max 2.5 MB)');
  }

  const sb = getSupabaseAdmin();
  await ensurePublicBucket(sb);

  const safeFolder =
    folder === 'banner' ? 'banner' : folder === 'branding' ? 'branding' : 'catalog';
  const path = `org/${orgId}/${safeFolder}/${crypto.randomUUID()}.${parsed.ext}`;

  const { error } = await sb.storage.from(GUEST_MEDIA_BUCKET).upload(path, parsed.buffer, {
    contentType: parsed.contentType,
    upsert: false,
    cacheControl: '31536000',
  });
  if (error) throw new Error(error.message);

  const { data } = sb.storage.from(GUEST_MEDIA_BUCKET).getPublicUrl(path);
  return { publicUrl: data.publicUrl, path };
}

/**
 * Platform mains / shared merchandising — no org required (Superadmin).
 * @param {string} vertical
 * @param {{ dataUrl: string, folder?: 'catalog' | 'banner' | 'branding' }} opts
 */
export async function uploadPlatformGuestImage(vertical, { dataUrl, folder = 'catalog' }) {
  const v = String(vertical ?? 'SALON').trim().toUpperCase() || 'SALON';
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) throw badRequest('Invalid image — use JPEG, PNG, WebP, or GIF (max 2.5 MB)');

  if (parsed.buffer.length > MAX_BYTES) {
    throw badRequest('Image too large (max 2.5 MB)');
  }

  const sb = getSupabaseAdmin();
  await ensurePublicBucket(sb);

  const safeFolder =
    folder === 'banner' ? 'banner' : folder === 'branding' ? 'branding' : 'catalog';
  const path = `platform/${v}/${safeFolder}/${crypto.randomUUID()}.${parsed.ext}`;

  const { error } = await sb.storage.from(GUEST_MEDIA_BUCKET).upload(path, parsed.buffer, {
    contentType: parsed.contentType,
    upsert: false,
    cacheControl: '31536000',
  });
  if (error) throw new Error(error.message);

  const { data } = sb.storage.from(GUEST_MEDIA_BUCKET).getPublicUrl(path);
  return { publicUrl: data.publicUrl, path };
}