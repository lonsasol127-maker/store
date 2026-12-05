import crypto from 'node:crypto';
import { getSupabaseAdmin } from '../lib/supabase.js';
import { hashPin } from '../lib/staffSessionToken.js';
import { assertCanAssignStaffRole } from '../lib/staffRolePolicy.js';
import { ensureAuthUserWithPassword } from './authUserService.js';
import { upsertProfile } from '../models/tenantModel.js';

export async function provisionStaffMember(ctx, body) {
  const email = body.email?.trim() || null;
  const fullName = body.fullName?.trim() ?? body.full_name?.trim();
  const password = body.password;
  const staffCodeRaw = body.staffCode?.trim() ?? body.staff_code?.trim();
  const pin = body.pin != null ? String(body.pin).trim() : '';
  const jobTitle = body.jobTitle?.trim() ?? body.job_title?.trim() ?? 'Stylist';

  if (!fullName) {
    const err = new Error('fullName is required');
    err.status = 400;
    throw err;
  }

  const orgRole = assertCanAssignStaffRole(ctx.role, body.role);
  const sb = getSupabaseAdmin();

  const branchIds = Array.isArray(body.branchIds)
    ? body.branchIds
    : ctx.branchId
      ? [ctx.branchId]
      : ctx.branchIds?.length
        ? [ctx.branchIds[0]]
        : [];

  // Staff ID + PIN path (default for stylists / receptionists; no email or password needed)
  if (!email) {
    const cleanCode = (
      staffCodeRaw ||
      `${fullName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'STF'}${Math.floor(100 + Math.random() * 900)}`
    ).toUpperCase();
    if (!/^\d{4,6}$/.test(pin)) {
      const err = new Error('PIN must be 4 to 6 digits');
      err.status = 400;
      throw err;
    }

    const { data: existingRows } = await sb
      .from('org_member')
      .select('id, stats')
      .eq('org_id', ctx.orgId);
    const codeTaken = (existingRows ?? []).some(
      (r) => String(r.stats?.staff_code ?? '').trim().toUpperCase() === cleanCode,
    );
    if (codeTaken) {
      const err = new Error(`Staff ID "${cleanCode}" is already in use`);
      err.status = 409;
      throw err;
    }

    const profileId = crypto.randomUUID();
    const { error: profErr } = await sb
      .from('profile')
      .insert({ id: profileId, full_name: fullName, email: null });
    if (profErr) throw profErr;

    const pinHash = hashPin(pin);
    const baseStats = { staff_code: cleanCode, pin_hash: pinHash };

    let { data: member, error: memErr } = await sb
      .from('org_member')
      .insert({
        org_id: ctx.orgId,
        profile_id: profileId,
        role: 'STAFF',
        job_title: jobTitle,
        staff_code: cleanCode,
        pin_hash: pinHash,
        stats: baseStats,
      })
      .select('id')
      .single();

    if (memErr && String(memErr.message ?? '').includes('staff_code')) {
      const fb = await sb
        .from('org_member')
        .insert({
          org_id: ctx.orgId,
          profile_id: profileId,
          role: orgRole,
          job_title: jobTitle,
          stats: baseStats,
        })
        .select('id')
        .single();
      member = fb.data;
      memErr = fb.error;
    }
    if (memErr) throw memErr;

    for (const branchId of branchIds) {
      if (!branchId) continue;
      await sb.from('org_member_branch').insert({ member_id: member.id, branch_id: branchId });
    }

    return {
      id: member.id,
      profileId,
      staffCode: cleanCode,
      fullName,
      role: orgRole,
      branchIds,
    };
  }

  // Email + Password path (for Managers or if email explicitly provided)
  if (!password || String(password).length < 6) {
    const err = new Error('password is required (min 6 characters)');
    err.status = 400;
    throw err;
  }

  const normalized = email.toLowerCase();

  const { data: prof } = await sb.from('profile').select('id').eq('email', normalized).maybeSingle();
  if (prof?.id) {
    const { data: existingMember } = await sb
      .from('org_member')
      .select('id')
      .eq('org_id', ctx.orgId)
      .eq('profile_id', prof.id)
      .maybeSingle();
    if (existingMember?.id) {
      const err = new Error('This email is already a member of this organization');
      err.status = 409;
      throw err;
    }
  }

  const userId = await ensureAuthUserWithPassword({ email: normalized, password, fullName });
  await upsertProfile({ id: userId, email: normalized, user_metadata: { full_name: fullName } });

  const { data: member, error: memErr } = await sb
    .from('org_member')
    .insert({
      org_id: ctx.orgId,
      profile_id: userId,
      role: orgRole,
      job_title: jobTitle,
    })
    .select('id')
    .single();
  if (memErr) throw memErr;

  for (const branchId of branchIds) {
    if (!branchId) continue;
    await sb.from('org_member_branch').insert({ member_id: member.id, branch_id: branchId });
  }

  await sb.from('staff_invite').upsert(
    {
      org_id: ctx.orgId,
      added_by_id: ctx.profileId,
      email: normalized,
      full_name: fullName,
      job_title: jobTitle,
      role: orgRole,
      branch_ids: branchIds,
      status: 'active',
    },
    { onConflict: 'org_id,email' },
  );

  return {
    id: member.id,
    profileId: userId,
    email: normalized,
    fullName,
    role: orgRole,
    branchIds,
  };
}