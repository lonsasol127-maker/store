import { istDayBounds, startsAtToSlot } from '../lib/formatters.js';
import { getSupabaseAdmin } from '../lib/supabase.js';
import * as crmModel from '../models/crmModel.js';
import * as staffAttendanceModel from '../models/staffAttendanceModel.js';
import { istDateString } from '../models/staffAttendanceModel.js';

function sb() {
  return getSupabaseAdmin();
}

function formatClockIst(iso) {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function monthBoundsIst() {
  const today = istDateString(0);
  const [yStr, mStr] = today.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const daysInMonth = new Date(y, m, 0).getDate();
  const fromDate = `${yStr}-${mStr}-01`;
  const toDate = `${yStr}-${mStr}-${String(daysInMonth).padStart(2, '0')}`;
  const fromIso = new Date(`${fromDate}T00:00:00+05:30`).toISOString();
  const toIso = new Date(`${toDate}T23:59:59.999+05:30`).toISOString();
  return { today, y, m, daysInMonth, fromDate, toDate, fromIso, toIso };
}

async function resolveMyStaffMember(ctx) {
  const staffRows = await crmModel.listStaffForOrg(ctx.orgId);
  if (ctx.memberId) {
    const byMember = staffRows.find((s) => s.id === ctx.memberId);
    if (byMember) return byMember;
  }
  const mine = staffRows.find((s) => s.profile_id === ctx.profileId || s.profile?.id === ctx.profileId);
  if (mine) return mine;
  return staffRows[0] ?? null;
}

async function mirrorAttendanceLabel(staffMember, label, attendanceRow = null) {
  if (!staffMember?.id) return;
  const stats = { ...(staffMember.stats ?? {}), attendance: label };
  if (attendanceRow) {
    stats.todayAttendance = {
      work_date: attendanceRow.work_date,
      status: attendanceRow.status,
      checked_in_at: attendanceRow.checked_in_at ?? null,
      checked_out_at: attendanceRow.checked_out_at ?? null,
      note: attendanceRow.note ?? null,
    };
  }
  await sb().from('org_member').update({ stats }).eq('id', staffMember.id);
}

export async function getSelfDashboard(ctx, branchId) {
  const staff = await resolveMyStaffMember(ctx);
  const branches = await crmModel.listBranches(ctx.orgId);
  const branch = branches.find((b) => b.id === branchId) ?? branches[0] ?? null;
  const { today, y, m, daysInMonth, fromDate, toDate, fromIso, toIso } = monthBoundsIst();

  const statsObj = staff?.stats ?? {};
  const commissionRate = Number(staff?.commission_rate ?? statsObj.commission_rate ?? 0.3);
  const monthlyGoal = Number(staff?.monthly_commission_goal ?? statsObj.monthly_commission_goal ?? 50000);

  // Appointments: today + last 7 days + month completed + upcoming 7 days
  const todayBounds = istDayBounds(0);
  const weekStartBounds = istDayBounds(-6);
  const upcomingEndBounds = istDayBounds(7);
  const queryFrom = new Date(Math.min(new Date(weekStartBounds.from).getTime(), new Date(fromIso).getTime())).toISOString();
  const queryTo = new Date(
    Math.max(
      new Date(todayBounds.to).getTime(),
      new Date(toIso).getTime(),
      new Date(upcomingEndBounds.to).getTime(),
    ),
  ).toISOString();

  const allAppts =
    (await crmModel.listAppointmentsForOrg(ctx.orgId, { from: queryFrom, to: queryTo })) ?? [];

  const myApptsAll = staff
    ? allAppts.filter(
        (a) =>
          a.staff_member_id === staff.id ||
          (!a.staff_member_id && (!branch || a.branch_id === branch.id)),
      )
    : branch
      ? allAppts.filter((a) => a.branch_id === branch.id)
      : allAppts;

  const todayStartMs = new Date(todayBounds.from).getTime();
  const todayEndMs = new Date(todayBounds.to).getTime();

  const todayAppts = myApptsAll
    .filter((a) => {
      const t = new Date(a.starts_at).getTime();
      return t >= todayStartMs && t < todayEndMs && a.status !== 'CANCELLED';
    })
    .map((a) => ({
      id: a.id,
      stylistId: a.staff_member_id ?? '',
      customer: a.customer_name || 'Guest',
      service: a.service_name || 'Service',
      start: startsAtToSlot(a.starts_at),
      duration: Number(a.duration_hours ?? 0.5),
      status: String(a.status ?? 'CONFIRMED').toLowerCase().replace('_', '-'),
      price: Math.round(Number(a.price ?? 0)),
    }))
    .sort((a, b) => a.start - b.start);

  const upcomingAppts = myApptsAll
    .filter((a) => {
      const t = new Date(a.starts_at).getTime();
      return t >= todayEndMs && a.status !== 'CANCELLED' && a.status !== 'COMPLETED';
    })
    .slice(0, 20)
    .map((a) => ({
      id: a.id,
      stylistId: a.staff_member_id ?? '',
      customer: a.customer_name || 'Guest',
      service: a.service_name || 'Service',
      start: startsAtToSlot(a.starts_at),
      duration: Number(a.duration_hours ?? 0.5),
      status: String(a.status ?? 'CONFIRMED').toLowerCase().replace('_', '-'),
      price: Math.round(Number(a.price ?? 0)),
      dateLabel: new Date(a.starts_at).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }),
    }));

  const completedToday = todayAppts.filter((a) => a.status === 'completed');
  const activeToday = todayAppts.filter((a) => a.status !== 'completed' && a.status !== 'no-show');
  const earnedToday = Math.round(completedToday.reduce((s, a) => s + a.price * commissionRate, 0));
  const stillToEarn = Math.round(activeToday.reduce((s, a) => s + a.price * commissionRate, 0));

  // Monthly commission from live completed appointments
  const monthStartMs = new Date(fromIso).getTime();
  const monthEndMs = new Date(toIso).getTime();
  const monthlyCommission = Math.round(
    myApptsAll
      .filter((a) => {
        const t = new Date(a.starts_at).getTime();
        return t >= monthStartMs && t <= monthEndMs && String(a.status).toUpperCase() === 'COMPLETED';
      })
      .reduce((s, a) => s + Number(a.price ?? 0) * commissionRate, 0),
  );

  // Real 7-day bars (last 7 days including today)
  const weeklyBars = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const b = istDayBounds(offset);
    const b0 = new Date(b.from).getTime();
    const b1 = new Date(b.to).getTime();
    const dayEarned = Math.round(
      myApptsAll
        .filter((a) => {
          const t = new Date(a.starts_at).getTime();
          return t >= b0 && t <= b1 && String(a.status).toUpperCase() === 'COMPLETED';
        })
        .reduce((s, a) => s + Number(a.price ?? 0) * commissionRate, 0),
    );
    const label = new Date(b0).toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'narrow',
    });
    weeklyBars.push({
      label,
      amount: dayEarned,
      isToday: offset === 0,
    });
  }

  // Real attendance for today + current month (with stats.todayAttendance fallback if table not migrated)
  const [todayAttDb, monthAttRows] = staff
    ? await Promise.all([
        staffAttendanceModel.getAttendanceForStaffDate(ctx.orgId, staff.id, today),
        staffAttendanceModel.listMonthAttendance(ctx.orgId, staff.id, fromDate, toDate),
      ])
    : [null, []];

  const todayAtt =
    todayAttDb ??
    (statsObj.todayAttendance?.work_date === today ? statsObj.todayAttendance : null);

  const attByDate = new Map(monthAttRows.map((r) => [String(r.work_date).slice(0, 10), r]));
  const todayDayNum = Number(today.split('-')[2]);
  const monthCalendar = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateKey = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const row = attByDate.get(dateKey);
    let cell = 'unmarked';
    if (d > todayDayNum) {
      cell = 'future';
    } else if (row) {
      const st = String(row.status ?? '').toUpperCase();
      if (st === 'LATE') cell = 'late';
      else if (st.startsWith('LEAVE') || st === 'ABSENT') cell = 'leave';
      else cell = 'present';
    }
    monthCalendar.push({ day: d, date: dateKey, status: cell });
  }

  const presentDays = monthCalendar.filter((c) => c.status === 'present' || c.status === 'late').length;

  const nextClient = activeToday[0] ?? null;
  const aiSuggestion = nextClient
    ? `Next guest ${nextClient.customer} is booked for ${nextClient.service}. Offer a quick conditioning or scalp add-on to boost today’s earnings.`
    : completedToday.length > 0
      ? `You have completed ${completedToday.length} service${completedToday.length === 1 ? '' : 's'} today (${earnedToday.toLocaleString('en-IN')} INR earned). Check Schedule for any walk-in slots.`
      : 'Check in to mark yourself available for today’s bookings and live chair assignments.';

  return {
    profile: {
      id: staff?.id ?? '',
      name: staff?.profile?.full_name || ctx.staffName || staff?.job_title || 'Team member',
      email: staff?.profile?.email ?? '',
      role: staff?.job_title ?? 'Stylist',
      branchName: branch?.name ?? 'Main',
      shift: statsObj.shift ?? '10:00 AM – 8:00 PM',
      commissionRate,
      monthlyGoal,
    },
    todayAttendance: todayAtt
      ? {
          workDate: today,
          status: todayAtt.status,
          checkedInAt: todayAtt.checked_in_at,
          checkedOutAt: todayAtt.checked_out_at,
          note: todayAtt.note ?? null,
        }
      : {
          workDate: today,
          status: null,
          checkedInAt: null,
          checkedOutAt: null,
          note: null,
        },
    appointments: todayAppts,
    upcomingAppointments: upcomingAppts,
    stats: {
      servicesDone: completedToday.length,
      servicesTotal: todayAppts.length,
      earnedToday,
      stillToEarn,
      monthlyCommission,
      monthlyGoal,
      presentDays,
      elapsedDays: todayDayNum,
    },
    weeklyBars,
    monthCalendar,
    aiSuggestion,
  };
}

export async function checkInSelf(ctx, branchId) {
  const staff = await resolveMyStaffMember(ctx);
  if (!staff) {
    const err = new Error('No staff profile linked to your account.');
    err.status = 404;
    throw err;
  }
  const today = istDateString(0);
  const nowIso = new Date().toISOString();
  const row = await staffAttendanceModel.upsertAttendanceRow({
    orgId: ctx.orgId,
    branchId: branchId ?? staff.branch_id ?? null,
    staffMemberId: staff.id,
    workDate: today,
    status: 'PRESENT',
    checkedInAt: nowIso,
    checkedOutAt: null,
  });
  await mirrorAttendanceLabel(staff, `Present · ${formatClockIst(nowIso)}`, row);
  return { ok: true, attendance: row };
}

export async function checkOutSelf(ctx, branchId) {
  const staff = await resolveMyStaffMember(ctx);
  if (!staff) {
    const err = new Error('No staff profile linked to your account.');
    err.status = 404;
    throw err;
  }
  const today = istDateString(0);
  const existing = await staffAttendanceModel.getAttendanceForStaffDate(ctx.orgId, staff.id, today);
  const nowIso = new Date().toISOString();
  const row = await staffAttendanceModel.upsertAttendanceRow({
    orgId: ctx.orgId,
    branchId: branchId ?? staff.branch_id ?? null,
    staffMemberId: staff.id,
    workDate: today,
    status: 'CHECKED_OUT',
    checkedInAt: existing?.checked_in_at ?? nowIso,
    checkedOutAt: nowIso,
  });
  await mirrorAttendanceLabel(staff, `Checked out · ${formatClockIst(nowIso)}`, row);
  return { ok: true, attendance: row };
}

export async function requestLeaveSelf(ctx, branchId, { workDate, note } = {}) {
  const staff = await resolveMyStaffMember(ctx);
  if (!staff) {
    const err = new Error('No staff profile linked to your account.');
    err.status = 404;
    throw err;
  }
  const targetDate = String(workDate ?? '').trim() || istDateString(0);
  const row = await staffAttendanceModel.upsertAttendanceRow({
    orgId: ctx.orgId,
    branchId: branchId ?? staff.branch_id ?? null,
    staffMemberId: staff.id,
    workDate: targetDate,
    status: 'LEAVE_REQUESTED',
    note: String(note ?? '').trim() || 'Leave requested from Staff app',
  });
  if (targetDate === istDateString(0)) {
    await mirrorAttendanceLabel(staff, 'Leave requested');
  }
  return { ok: true, attendance: row };
}
