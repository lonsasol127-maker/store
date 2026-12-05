import { getSupabaseAdmin } from '../lib/supabase.js';

function sb() {
  return getSupabaseAdmin();
}

function isMissingTable(err) {
  return (
    err?.code === '42P01' ||
    err?.code === 'PGRST205' ||
    /does not exist|schema cache/i.test(String(err?.message ?? ''))
  );
}

/** Return YYYY-MM-DD in Asia/Kolkata for today + dayOffset. */
export function istDateString(dayOffset = 0) {
  const target = new Date(Date.now() + dayOffset * 86400 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(target);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export async function getAttendanceMapForDate(orgId, workDate) {
  const { data, error } = await sb()
    .from('staff_attendance')
    .select('*')
    .eq('org_id', orgId)
    .eq('work_date', workDate);
  if (error) {
    if (isMissingTable(error)) return new Map();
    throw error;
  }
  const map = new Map();
  for (const row of data ?? []) {
    map.set(row.staff_member_id, row);
  }
  return map;
}

export async function listMonthAttendance(orgId, staffMemberId, fromDate, toDate) {
  const { data, error } = await sb()
    .from('staff_attendance')
    .select('*')
    .eq('org_id', orgId)
    .eq('staff_member_id', staffMemberId)
    .gte('work_date', fromDate)
    .lte('work_date', toDate)
    .order('work_date');
  if (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
  return data ?? [];
}

export async function getAttendanceForStaffDate(orgId, staffMemberId, workDate) {
  const { data, error } = await sb()
    .from('staff_attendance')
    .select('*')
    .eq('org_id', orgId)
    .eq('staff_member_id', staffMemberId)
    .eq('work_date', workDate)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return data ?? null;
}

export async function upsertAttendanceRow({
  orgId,
  branchId,
  staffMemberId,
  workDate,
  status,
  checkedInAt,
  checkedOutAt,
  note,
}) {
  const payload = {
    org_id: orgId,
    branch_id: branchId ?? null,
    staff_member_id: staffMemberId,
    work_date: workDate,
    status,
    updated_at: new Date().toISOString(),
  };
  if (checkedInAt !== undefined) payload.checked_in_at = checkedInAt;
  if (checkedOutAt !== undefined) payload.checked_out_at = checkedOutAt;
  if (note !== undefined) payload.note = note;

  const { data, error } = await sb()
    .from('staff_attendance')
    .upsert(payload, { onConflict: 'staff_member_id,work_date' })
    .select('*')
    .single();
  if (error) {
    if (isMissingTable(error)) {
      return {
        missingTable: true,
        work_date: workDate,
        status,
        checked_in_at: checkedInAt ?? null,
        checked_out_at: checkedOutAt ?? null,
        note: note ?? null,
      };
    }
    throw error;
  }
  return data;
}
