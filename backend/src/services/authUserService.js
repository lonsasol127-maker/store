import { getSupabaseAdmin } from '../lib/supabase.js';

/** Create or update Supabase Auth user with password (email confirmed, no invite email). */
export async function ensureAuthUserWithPassword({ email, password, fullName, phone }) {
  const sb = getSupabaseAdmin();
  const normalized = String(email).trim().toLowerCase();

  if (!password || String(password).length < 6) {
    const err = new Error('Password must be at least 6 characters');
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const userMetadata = { full_name: fullName };
  if (phone) {
    userMetadata.phone = phone;
  }

  const { data: created, error: createErr } = await sb.auth.admin.createUser({
    email: normalized,
    password,
    email_confirm: true,
    user_metadata: userMetadata,
  });

  if (!createErr && created?.user?.id) {
    return created.user.id;
  }

  const msg = createErr?.message?.toLowerCase() ?? '';
  if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
    const userId = await findAuthUserIdByEmail(normalized);
    if (!userId) {
      const err = new Error(createErr?.message ?? 'Could not create user');
      err.status = 400;
      throw err;
    }
    const { error: updateErr } = await sb.auth.admin.updateUserById(userId, {
      password,
      user_metadata: userMetadata,
    });
    if (updateErr) throw updateErr;
    return userId;
  }

  const err = new Error(createErr?.message ?? 'Could not create user');
  err.status = 400;
  err.code = 'AUTH_CREATE_FAILED';
  throw err;
}

/** E.164 for India from free-form input. */
export function phoneToE164(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  return `+91${last10}`;
}

async function findAuthUserIdByPhone(e164) {
  if (!e164) return null;
  const sb = getSupabaseAdmin();
  const tail = e164.replace(/\D/g, '').slice(-10);

  const { data: profRows } = await sb
    .from('profile')
    .select('id, phone')
    .ilike('phone', `%${tail}%`)
    .limit(20);
  const prof = (profRows ?? []).find((p) => {
    const d = String(p.phone ?? '').replace(/\D/g, '');
    return d.endsWith(tail);
  });
  if (prof?.id) return prof.id;

  let page = 1;
  const perPage = 200;
  for (let i = 0; i < 10; i += 1) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users?.find((u) => {
      const p = String(u.phone ?? '').replace(/\D/g, '');
      return p.endsWith(tail);
    });
    if (match?.id) return match.id;
    if ((data.users?.length ?? 0) < perPage) break;
    page += 1;
  }
  return null;
}

/**
 * Create or reuse Supabase Auth user for salon guest (phone). Demo OTP is verified before this runs.
 * Requires Phone provider enabled in Supabase for production SMS; admin create still works for confirmed phone users.
 */
export async function ensureGuestAuthUser({ phone, fullName }) {
  const e164 = phoneToE164(phone);
  if (!e164) {
    const err = new Error('Invalid phone for auth user');
    err.status = 400;
    return null;
  }

  const sb = getSupabaseAdmin();
  const userMetadata = {
    full_name: fullName,
    role: 'salon_customer',
  };

  const { data: created, error: createErr } = await sb.auth.admin.createUser({
    phone: e164,
    phone_confirm: true,
    user_metadata: userMetadata,
  });

  if (!createErr && created?.user?.id) {
    return created.user.id;
  }

  const msg = createErr?.message?.toLowerCase() ?? '';
  if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
    const existingId = await findAuthUserIdByPhone(e164);
    if (existingId) {
      await sb.auth.admin.updateUserById(existingId, { user_metadata: userMetadata });
      return existingId;
    }
  }

  if (createErr) {
    console.warn('[guest-auth] Supabase auth user not created:', createErr.message);
    const fallbackId = await findAuthUserIdByPhone(e164);
    return fallbackId;
  }

  return null;
}

export async function findAuthUserIdByEmail(email) {
  const sb = getSupabaseAdmin();
  const normalized = String(email).trim().toLowerCase();
  const { data: prof } = await sb.from('profile').select('id').eq('email', normalized).maybeSingle();
  if (prof?.id) return prof.id;

  let page = 1;
  const perPage = 200;
  for (let i = 0; i < 10; i += 1) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users?.find((u) => u.email?.toLowerCase() === normalized);
    if (match?.id) return match.id;
    if ((data.users?.length ?? 0) < perPage) break;
    page += 1;
  }
  return null;
}

/** Directly sets a Supabase Auth user's password using Admin API (for approved resets). */
export async function setAuthUserPasswordById(userId, password) {
  const cleanPassword = String(password ?? '');
  if (cleanPassword.length < 6) {
    const err = new Error('Password must be at least 6 characters');
    err.status = 400;
    throw err;
  }
  const sb = getSupabaseAdmin();
  const { error } = await sb.auth.admin.updateUserById(userId, {
    password: cleanPassword,
    email_confirm: true,
  });
  if (error) throw error;
}