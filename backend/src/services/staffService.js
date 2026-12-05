import { getBranchPricingFactor } from '../lib/resolveBranch.js';
import * as crmModel from '../models/crmModel.js';
import * as staffAttendanceModel from '../models/staffAttendanceModel.js';

function monthRangeIso() {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  end.setDate(0);
  end.setHours(23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}

export async function getStaffPayroll(orgId, branchId) {
  const { factor } = await getBranchPricingFactor(orgId, branchId);
  const { from, to } = monthRangeIso();

  const todayDate = staffAttendanceModel.istDateString(0);
  const [staffRows, rollup, attMap] = await Promise.all([
    crmModel.listStaffForOrg(orgId),
    crmModel.staffAppointmentRollup(orgId, { from, to, branchId }),
    staffAttendanceModel.getAttendanceMapForDate(orgId, todayDate),
  ]);

  const staff = staffRows.map((s) => {
    const stats = s.stats ?? {};
    const period = rollup.get(s.id) ?? { revenue: 0, services: 0 };
    const revenue = Math.round(period.revenue * factor);
    const base = Number(stats.payroll_base ?? 0);
    const commissionRate = Number(s.commission_rate ?? stats.commission_rate ?? 0.3);
    const deduction = Number(stats.payroll_deduction ?? 0);
    const baseAdj = Math.round(base * factor);
    const commission = Math.round(revenue * commissionRate);
    const netPay = baseAdj + commission - deduction;
    const attRow = attMap.get(s.id);
    const liveAttendance = attRow
      ? attRow.status === 'PRESENT'
        ? 'Present'
        : attRow.status === 'LATE'
          ? 'Late'
          : attRow.status === 'CHECKED_OUT'
            ? 'Checked out'
            : attRow.status === 'LEAVE_REQUESTED'
              ? 'Leave requested'
              : attRow.status === 'LEAVE_APPROVED' || attRow.status === 'ABSENT'
                ? 'On leave'
                : stats.attendance ?? null
      : stats.attendance ?? null;

    return {
      id: s.id,
      name: s.profile?.full_name ?? 'Staff',
      email: s.profile?.email ?? '',
      staffCode: stats.staff_code ?? s.staff_code ?? null,
      memberRole: s.role,
      role: s.job_title ?? 'Stylist',
      color: s.display_color ?? '#D13095',
      rating: stats.rating ?? null,
      revenue,
      services: period.services,
      attendance: liveAttendance,
      shift: stats.shift ?? null,
      passwordResetRequestedAt: stats.passwordReset?.pending ? stats.passwordReset.requestedAt ?? null : null,
      passwordResetNote: stats.passwordReset?.pending ? stats.passwordReset.note ?? null : null,
      base: baseAdj,
      commission,
      netPay,
    };
  });

  return {
    staff,
    payrollTotal: staff.reduce((sum, s) => sum + s.netPay, 0),
  };
}