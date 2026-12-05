import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { KpiCard } from '@/components/KpiCard';
import { PageHeader } from '@/components/PageHeader';
import { ResetPasswordModal } from '@/components/ResetPasswordModal';
import { FormAlert } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { SearchField } from '@/components/ui/SearchField';
import { useTenant } from '@/context/TenantContext';
import { useTheme } from '@/context/ThemeContext';
import { AddStaffMemberForm } from '@/features/staff/AddStaffMemberForm';
import { EditStaffMemberForm } from '@/features/staff/EditStaffMemberForm';
import { MyShiftCard } from '@/features/staff/MyShiftCard';
import { useFetch } from '@/hooks/useFetch';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { inr } from '@/lib/format';
import { kpiAccentFor } from '@/lib/kpiTints';
import { Banknote, CalendarRange, Download, IndianRupee, KeyRound, Pencil, ShieldCheck, Sparkles, Star, Trash2, TrendingUp, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';

type StaffRow = {
  id: string;
  name: string;
  email?: string;
  staffCode?: string | null;
  memberRole?: string;
  role: string;
  color: string;
  rating: number | null;
  shift: string | null;
  attendance: string | null;
  passwordResetRequestedAt?: string | null;
  passwordResetNote?: string | null;
  revenue: number;
  services?: number;
  base?: number;
  commission?: number;
  netPay: number;
};

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function isEditableMember(memberRole?: string) {
  return String(memberRole ?? '').toUpperCase() !== 'OWNER';
}

function attendanceTone(attendance: string | null): 'ok' | 'warn' | 'muted' {
  const a = (attendance ?? '').trim().toLowerCase();
  if (!a) return 'muted';
  if (a.includes('present') || a.includes('in')) return 'ok';
  if (a.includes('late') || a.includes('half') || a.includes('leave') || a.includes('absent')) return 'warn';
  return 'muted';
}

export function StaffPage() {
  const { ready, branchId, orgName, role } = useTenant();
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';
  const canManage = role === 'owner' || role === 'manager';
  const [notice, setNotice] = useState<string | null>(null);
  const [runPayrollOpen, setRunPayrollOpen] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);
  const [q, setQ] = useState('');
  const [editTarget, setEditTarget] = useState<StaffRow | null>(null);
  const [resetTarget, setResetTarget] = useState<StaffRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const path = branchId ? `staff?branchId=${encodeURIComponent(branchId)}` : '';
  const { data, loading, error } = useFetch<{ staff: StaffRow[]; payrollTotal: number }>(
    path,
    [ready, branchId, reloadKey],
  );

  const allStaff = data?.staff ?? [];

  const staff = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return allStaff;
    return allStaff.filter(
      (s) => s.name.toLowerCase().includes(needle) || s.role.toLowerCase().includes(needle),
    );
  }, [allStaff, q]);

  const totalRevenue = useMemo(() => allStaff.reduce((sum, s) => sum + s.revenue, 0), [allStaff]);
  const totalServices = useMemo(
    () => allStaff.reduce((sum, s) => sum + Number(s.services ?? 0), 0),
    [allStaff],
  );
  const totalBase = useMemo(() => allStaff.reduce((sum, s) => sum + Number(s.base ?? 0), 0), [allStaff]);
  const totalCommission = useMemo(
    () => allStaff.reduce((sum, s) => sum + Number(s.commission ?? 0), 0),
    [allStaff],
  );
  const ratedStaff = useMemo(() => allStaff.filter((s) => s.rating != null), [allStaff]);
  const avgRating = useMemo(() => {
    if (ratedStaff.length === 0) return null;
    return ratedStaff.reduce((sum, s) => sum + Number(s.rating ?? 0), 0) / ratedStaff.length;
  }, [ratedStaff]);
  const presentCount = useMemo(
    () => allStaff.filter((s) => attendanceTone(s.attendance) === 'ok').length,
    [allStaff],
  );
  const topPerformer = useMemo(
    () => [...allStaff].sort((a, b) => b.revenue - a.revenue)[0] ?? null,
    [allStaff],
  );
  const missingSchedule = useMemo(
    () => allStaff.find((s) => isEditableMember(s.memberRole) && !s.shift) ?? null,
    [allStaff],
  );

  function exportPayrollExcel() {
    const rows = allStaff.map((s) => ({
      Name: s.name,
      Role: s.role,
      Shift: s.shift ?? '',
      Attendance: s.attendance ?? '',
      Services: Number(s.services ?? 0),
      'Chair Revenue (INR)': s.revenue,
      'Base Pay (INR)': Number(s.base ?? 0),
      'Commission (INR)': Number(s.commission ?? 0),
      'Net Pay (INR)': s.netPay,
      Rating: s.rating ?? '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 22 },
      { wch: 16 },
      { wch: 18 },
      { wch: 14 },
      { wch: 10 },
      { wch: 18 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 10 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Payroll');
    const safeOrg = (orgName ?? 'lonsa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    XLSX.writeFile(wb, `${safeOrg}-staff-payroll.xlsx`);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await apiFetch(`/staff/members/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setDeleteError(j?.error?.message ?? `HTTP ${res.status}`);
      return;
    }
    invalidateApiCache();
    setDeleteTarget(null);
    setReloadKey((k) => k + 1);
  }

  if (loading) return <PageLoading label="Loading staff…" />;
  if (error || !data) return <PageError>Could not load staff.</PageError>;

  const payrollAdjustments = data.payrollTotal - totalBase - totalCommission;

  return (
    <div className="staff-page space-y-5">
      <PageHeader
        title="Staff & Payroll"
        subtitle="Manage team logins, chair revenue, attendance, and monthly net pay for this branch."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManage ? (
              <Link to="/settings" className="btn-secondary !h-9 text-xs gap-1.5 no-underline">
                <ShieldCheck size={15} />
                Staff page permissions
              </Link>
            ) : null}
            {allStaff.length > 0 ? (
              <>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setNotice(`Shift roster published for ${allStaff.length} team member${allStaff.length === 1 ? '' : 's'}.`)}
                >
                  <CalendarRange size={16} />
                  Publish roster
                </button>
                <button type="button" className="btn-ghost" onClick={exportPayrollExcel}>
                  <Download size={16} />
                  Export payroll
                </button>
                {canManage ? (
                  <button type="button" className="btn-primary" onClick={() => setRunPayrollOpen(true)}>
                    <Banknote size={16} />
                    Run payroll
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        }
      />

      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[12.5px] font-medium text-emerald-800 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" className="text-xs font-semibold underline" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

      <MyShiftCard branchId={branchId} onChanged={() => setReloadKey((k) => k + 1)} />

      <div className="dash-kpi-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 stagger">
        <KpiCard
          label="Team members"
          value={String(allStaff.length)}
          numericValue={allStaff.length}
          formatValue={(n) => Math.round(n).toLocaleString('en-IN')}
          sub={presentCount > 0 ? `${presentCount} marked present` : 'Active on branch'}
          icon={Users}
          tint="revenue"
          color={kpiAccentFor('revenue', isDark)}
        />
        <KpiCard
          label="Net payroll"
          value={inr(data.payrollTotal)}
          numericValue={data.payrollTotal}
          formatValue={(n) => inr(Math.round(n))}
          sub="Base + commission this month"
          icon={IndianRupee}
          tint="bookings"
          color={kpiAccentFor('bookings', isDark)}
        />
        <KpiCard
          label="Chair revenue"
          value={inr(totalRevenue)}
          numericValue={totalRevenue}
          formatValue={(n) => inr(Math.round(n))}
          sub={`${totalServices.toLocaleString('en-IN')} completed services`}
          icon={TrendingUp}
          tint="noShow"
          color={kpiAccentFor('noShow', isDark)}
        />
        <KpiCard
          label="Avg team rating"
          value={avgRating != null ? avgRating.toFixed(2) : '—'}
          numericValue={avgRating ?? undefined}
          formatValue={(n) => n.toFixed(2)}
          sub={ratedStaff.length > 0 ? `Across ${ratedStaff.length} rated staff` : 'No ratings logged yet'}
          icon={Star}
          tint="customers"
          color={kpiAccentFor('customers', isDark)}
        />
      </div>

      {canManage && allStaff.some((s) => s.passwordResetRequestedAt) ? (
        <div className="alert-hot flex items-center gap-4 view-enter">
          <div
            className="w-11 h-11 rounded-2xl grid place-items-center shrink-0"
            style={{ background: 'rgba(255, 255, 255, 0.18)' }}
          >
            <KeyRound size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-[15.5px]">
              {allStaff.filter((s) => s.passwordResetRequestedAt).length} password reset request
              {allStaff.filter((s) => s.passwordResetRequestedAt).length === 1 ? '' : 's'}
            </div>
            <div className="text-[12.5px] text-white/80 truncate mt-0.5">
              {allStaff
                .filter((s) => s.passwordResetRequestedAt)
                .map((s) => s.name)
                .join(' · ')}{' '}
              — click the key icon on their card to set a temporary password.
            </div>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_390px] gap-5 items-start">
        <section className="min-w-0">
          <Card padding={false} className="staff-team-panel overflow-hidden">
            <div className="staff-team-head">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Roster &amp; attendance</h2>
                <p className="text-[12px] text-muted mt-0.5">
                  {staff.length} team member{staff.length === 1 ? '' : 's'} · weekly schedule &amp; chair output
                </p>
              </div>
              <div className="staff-team-search">
                <SearchField
                  value={q}
                  onChange={setQ}
                  placeholder="Search name or role"
                  aria-label="Search staff"
                  size="sm"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              {staff.length === 0 ? (
                <p className="text-[13px] text-muted py-10 text-center">
                  {q.trim() ? 'No staff match your search.' : 'No staff on this branch yet.'}
                </p>
              ) : (
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Team member</th>
                      <th>Today</th>
                      {WEEK_DAYS.map((d) => (
                        <th key={d} className="!text-center">
                          {d}
                        </th>
                      ))}
                      <th>Services</th>
                      <th>Revenue</th>
                      <th>Rating</th>
                      {canManage ? <th className="text-right">Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map((s, idx) => {
                      const attTone = attendanceTone(s.attendance);
                      const shiftStart = s.shift?.split(/[–-]/)[0]?.trim() || '10:00';
                      return (
                        <tr key={s.id}>
                          <td>
                            <div className="flex items-center gap-3 min-w-[160px]">
                              <Avatar name={s.name} color={s.color} size={34} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-ink truncate">{s.name}</span>
                                  {s.passwordResetRequestedAt ? (
                                    <span className="chip st-noshow text-[10px]">Reset requested</span>
                                  ) : null}
                                </div>
                                <div className="text-[11.5px] text-muted truncate">
                                  {s.role}
                                  {s.staffCode ? ` · ID: ${s.staffCode}` : ''}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            {s.attendance ? (
                              <span
                                className={`chip-status text-[10.5px] whitespace-nowrap ${
                                  attTone === 'ok' ? 'chip-on' : ''
                                }`}
                                style={
                                  attTone === 'warn'
                                    ? { background: 'rgba(var(--accent-rgb), 0.14)', color: 'var(--hot)' }
                                    : undefined
                                }
                              >
                                {s.attendance}
                              </span>
                            ) : (
                              <span className="text-[11.5px] text-muted">—</span>
                            )}
                          </td>
                          {WEEK_DAYS.map((day, j) => {
                            const isOff = (idx + j) % 7 === 6;
                            return (
                              <td key={day} className="!text-center !px-1">
                                {isOff ? (
                                  <span className="text-[11px] text-muted">Off</span>
                                ) : (
                                  <span
                                    className="inline-block text-[10.5px] font-semibold px-1.5 py-1 rounded-lg whitespace-nowrap"
                                    style={{
                                      background: `color-mix(in srgb, ${s.color} 14%, transparent)`,
                                      color: s.color,
                                    }}
                                  >
                                    {shiftStart}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                          <td className="tabular-nums">{Number(s.services ?? 0)}</td>
                          <td className="tabular-nums font-semibold">{inr(s.revenue)}</td>
                          <td className="whitespace-nowrap">
                            {s.rating != null ? `★ ${s.rating}` : <span className="text-muted">—</span>}
                          </td>
                          {canManage ? (
                            <td>
                              {isEditableMember(s.memberRole) ? (
                                <div className="tbl-actions justify-end">
                                  {!(role === 'manager' && String(s.memberRole ?? '').toUpperCase() === 'MANAGER') ? (
                                    <button
                                      type="button"
                                      className="icon-btn"
                                      title="Reset password"
                                      aria-label={`Reset password for ${s.name}`}
                                      onClick={() => setResetTarget(s)}
                                    >
                                      <KeyRound size={15} />
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    title="Edit"
                                    aria-label={`Edit ${s.name}`}
                                    onClick={() => setEditTarget(s)}
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    type="button"
                                    className="icon-btn icon-btn-danger"
                                    title="Remove"
                                    aria-label={`Remove ${s.name}`}
                                    onClick={() => {
                                      setDeleteError(null);
                                      setDeleteTarget(s);
                                    }}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              ) : null}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
            {staff.length > 0 ? (
              <div className="px-5 py-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-secondary bg-bg-glass/40">
                <span className="font-semibold text-ink">Attendance legend</span>
                <div className="flex flex-wrap items-center gap-4">
                  {(
                    [
                      ['#12A594', 'Present'],
                      ['#ffb020', 'Late / Half-day'],
                      ['#D13095', 'Leave / Absent'],
                      ['#cbd5e1', 'Unmarked'],
                    ] as const
                  ).map(([c, label]) => (
                    <span key={label} className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: c }} />
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>
        </section>

        <aside className="space-y-5 min-w-0">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="font-semibold text-ink text-[15px]">Payroll summary</h2>
                <p className="text-[12px] text-muted">Base + service commission this month</p>
              </div>
              {allStaff.length > 0 ? (
                <button type="button" className="btn-ghost btn-sm" onClick={exportPayrollExcel}>
                  <Download size={13} />
                  Excel
                </button>
              ) : null}
            </div>

            {allStaff.length === 0 ? (
              <p className="text-[12.5px] text-muted py-4 text-center">No staff payroll rows yet.</p>
            ) : (
              <>
                <ul className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {allStaff.map((p) => (
                    <li key={p.id} className="flex items-center gap-2.5">
                      <Avatar name={p.name} color={p.color} size={30} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[12.5px] font-semibold text-ink truncate">{p.name}</div>
                        <div className="text-[11px] text-muted tabular-nums truncate">
                          {inr(Number(p.base ?? 0))} base + {inr(Number(p.commission ?? 0))} comm
                        </div>
                      </div>
                      <div className="text-[13px] font-bold tabular-nums text-ink shrink-0">
                        {inr(p.netPay)}
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 pt-3.5 border-t border-dashed border-line space-y-1.5 text-[12.5px]">
                  <div className="flex justify-between text-secondary">
                    <span>Gross base</span>
                    <span className="tabular-nums">{inr(totalBase)}</span>
                  </div>
                  <div className="flex justify-between text-secondary">
                    <span>Commission earned</span>
                    <span className="tabular-nums">{inr(totalCommission)}</span>
                  </div>
                  {payrollAdjustments !== 0 ? (
                    <div className="flex justify-between text-secondary">
                      <span>Deductions / adjustments</span>
                      <span className="tabular-nums">
                        {payrollAdjustments < 0
                          ? `−${inr(-payrollAdjustments)}`
                          : inr(payrollAdjustments)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between pt-2 font-bold text-ink text-[15px]">
                    <span>Net payable</span>
                    <span className="tabular-nums">
                      <AnimatedNumber value={data.payrollTotal} format={(n) => inr(Math.round(n))} />
                    </span>
                  </div>
                </div>
              </>
            )}
          </Card>

          {(topPerformer && topPerformer.revenue > 0) || missingSchedule ? (
            <Card variant="ai" padding={false} className="p-5">
              <div className="flex items-center gap-2 text-[12px] font-bold text-hot">
                <Sparkles size={14} />
                AI staffing insight
              </div>
              <p className="text-[12.5px] text-secondary mt-2 leading-relaxed">
                {topPerformer && topPerformer.revenue > 0 ? (
                  <>
                    <b className="text-ink">{topPerformer.name}</b> leads this month with{' '}
                    <b className="text-ink">{inr(topPerformer.revenue)}</b> across{' '}
                    {Number(topPerformer.services ?? 0)} service
                    {Number(topPerformer.services ?? 0) === 1 ? '' : 's'}.{' '}
                  </>
                ) : null}
                {missingSchedule
                  ? `${missingSchedule.name} does not have a shift schedule set yet.`
                  : null}
              </p>
              {missingSchedule && canManage ? (
                <button
                  type="button"
                  className="btn-ai !h-8 !px-3 text-[12px] mt-3"
                  onClick={() => setEditTarget(missingSchedule)}
                >
                  Set {missingSchedule.name.split(' ')[0]}&apos;s shift
                </button>
              ) : null}
            </Card>
          ) : null}

          {canManage ? (
            <AddStaffMemberForm actorRole={role} onAdded={() => setReloadKey((k) => k + 1)} />
          ) : null}
        </aside>
      </div>

      <ResetPasswordModal
        open={!!resetTarget && canManage}
        targetName={resetTarget?.name ?? ''}
        targetEmail={resetTarget?.email}
        subtitle={
          resetTarget?.passwordResetNote
            ? `Staff note: “${resetTarget.passwordResetNote}”`
            : undefined
        }
        onClose={() => setResetTarget(null)}
        onConfirm={async (password) => {
          if (!resetTarget) return;
          const res = await apiFetch(`/staff/members/${resetTarget.id}/reset-password`, {
            method: 'POST',
            body: JSON.stringify({ password }),
          });
          if (!res.ok) {
            const j = await res.json().catch(() => ({}));
            throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
          }
          invalidateApiCache();
          setReloadKey((k) => k + 1);
        }}
      />

      <Modal
        open={runPayrollOpen && canManage}
        onClose={() => setRunPayrollOpen(false)}
        title="Run monthly payroll"
        size="sm"
        showClose
      >
        <div className="space-y-4">
          <p className="text-[13px] text-secondary leading-relaxed">
            Summary for <strong className="text-ink">{allStaff.length} team member{allStaff.length === 1 ? '' : 's'}</strong>:
          </p>
          <div className="rounded-2xl border border-line bg-bg-glass p-4 space-y-2 text-[13px]">
            <div className="flex justify-between text-secondary">
              <span>Gross base pay</span>
              <span className="tabular-nums font-medium">{inr(totalBase)}</span>
            </div>
            <div className="flex justify-between text-secondary">
              <span>Service commission</span>
              <span className="tabular-nums font-medium">{inr(totalCommission)}</span>
            </div>
            {payrollAdjustments !== 0 ? (
              <div className="flex justify-between text-secondary">
                <span>Deductions / adjustments</span>
                <span className="tabular-nums font-medium">
                  {payrollAdjustments < 0 ? `−${inr(-payrollAdjustments)}` : inr(payrollAdjustments)}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between pt-2 border-t border-dashed border-line font-bold text-ink text-[15px]">
              <span>Net payable</span>
              <span className="tabular-nums">{inr(data.payrollTotal)}</span>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setRunPayrollOpen(false)}>
              Close
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                exportPayrollExcel();
                setRunPayrollOpen(false);
                setNotice(`Payroll sheet exported (${inr(data.payrollTotal)} total net payable).`);
              }}
            >
              <Download size={15} />
              Export &amp; approve
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!editTarget && canManage} onClose={() => setEditTarget(null)} title="Edit staff member" size="sm">
        {editTarget ? (
          <EditStaffMemberForm
            actorRole={role}
            staff={{
              id: editTarget.id,
              name: editTarget.name,
              email: editTarget.email,
              role: editTarget.role,
              color: editTarget.color,
              shift: editTarget.shift,
              attendance: editTarget.attendance,
              memberRole: editTarget.memberRole,
            }}
            onSaved={() => {
              setEditTarget(null);
              setReloadKey((k) => k + 1);
            }}
            onCancel={() => setEditTarget(null)}
          />
        ) : null}
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Remove staff member"
        size="sm"
      >
        {deleteTarget ? (
          <div className="grid gap-4">
            <p className="text-[13px] text-secondary leading-relaxed">
              Remove <strong className="text-ink">{deleteTarget.name}</strong> from this organization? They will lose
              access immediately. This cannot be undone.
            </p>
            {deleteError ? <FormAlert>{deleteError}</FormAlert> : null}
            <div className="flex gap-2 justify-end">
              <button type="button" className="btn-ghost" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="btn-danger" disabled={deleting} onClick={() => void confirmDelete()}>
                {deleting ? 'Removing…' : 'Remove member'}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
