import { getSupabaseAdmin } from '../lib/supabase.js';

function mapRow(data) {
  if (!data) return { vertical: 'SALON', logoUrl: null };
  return {
    vertical: data.vertical ?? 'SALON',
    logoUrl: data.logo_url?.trim() ? data.logo_url.trim() : null,
    updatedAt: data.updated_at,
  };
}

export async function getPlatformGuestAppLogo(vertical = 'SALON') {
  const v = String(vertical ?? 'SALON').toUpperCase();
  const { data, error } = await getSupabaseAdmin()
    .from('platform_guest_app_branding')
    .select('vertical, logo_url, updated_at')
    .eq('vertical', v)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01') return null;
    throw new Error(error.message);
  }
  return mapRow(data).logoUrl;
}

export async function getPlatformGuestAppBranding(vertical = 'SALON') {
  const v = String(vertical ?? 'SALON').toUpperCase();
  const { data, error } = await getSupabaseAdmin()
    .from('platform_guest_app_branding')
    .select('vertical, logo_url, updated_at, updated_by')
    .eq('vertical', v)
    .maybeSingle();

  if (error) {
    if (error.code === '42P01') {
      const e = new Error('Run migration 019_platform_guest_app_logo.sql in Supabase.');
      e.status = 503;
      throw e;
    }
    throw new Error(error.message);
  }
  return mapRow(data);
}

export async function upsertPlatformGuestAppLogo(vertical, logoUrl, updatedBy = null) {
  const v = String(vertical ?? 'SALON').toUpperCase();
  const url = logoUrl == null || logoUrl === '' ? null : String(logoUrl).trim();
  const payload = {
    vertical: v,
    logo_url: url,
    updated_at: new Date().toISOString(),
    updated_by: updatedBy,
  };
  const { data, error } = await getSupabaseAdmin()
    .from('platform_guest_app_branding')
    .upsert(payload, { onConflict: 'vertical' })
    .select('vertical, logo_url, updated_at')
    .single();

  if (error) {
    if (error.code === '42P01') {
      const e = new Error('Run migration 019_platform_guest_app_logo.sql in Supabase.');
      e.status = 503;
      throw e;
    }
    throw new Error(error.message);
  }
  return mapRow(data);
}