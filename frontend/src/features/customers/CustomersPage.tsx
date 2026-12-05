import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { KpiCard } from '@/components/KpiCard';
import { PageHeader } from '@/components/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { SearchField } from '@/components/ui/SearchField';
import { useTenant } from '@/context/TenantContext';
import { useTheme } from '@/context/ThemeContext';
import { kpiAccentFor } from '@/lib/kpiTints';
import {
  CustomerProfileDrawer,
  type CustomerSummaryRow,
} from '@/features/customers/CustomerProfileDrawer';
import { CustomerQuickForm, type CustomerFormValues } from '@/features/customers/CustomerQuickForm';
import { CustomerWhatsAppModal } from '@/features/customers/CustomerWhatsAppModal';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useFetch } from '@/hooks/useFetch';
import { apiFetch, invalidateApiCache } from '@/lib/api';
import { inr } from '@/lib/format';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  Crown,
  Download,
  IndianRupee,
  MessageCircle,
  Pencil,
  Sparkles,
  Trash2,
  UserRoundPlus,
  UserRoundX,
  UsersRound,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';

type Customer = CustomerFormValues & CustomerSummaryRow;

type SegmentKey = 'all' | 'platinum' | 'gold' | 'silver' | 'new' | 'at_risk';
type SortKey = 'spend' | 'visits' | 'lastVisitDays';

const SEGMENTS: { key: SegmentKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'platinum', label: 'Platinum' },
  { key: 'gold', label: 'Gold' },
  { key: 'silver', label: 'Silver' },
  { key: 'new', label: 'New' },
  { key: 'at_risk', label: 'At risk' },
];

function salonTier(c: Customer): 'Platinum' | 'Gold' | 'Silver' | 'New' {
  if (c.spend >= 15000 || c.visits >= 12 || c.tier === 'Platinum') return 'Platinum';
  if (c.spend >= 6000 || c.visits >= 6 || c.tier === 'Gold') return 'Gold';
  if (c.spend >= 2000 || c.visits >= 3 || c.tier === 'Silver') return 'Silver';
  return 'New';
}

function tierBadgeStyle(tier: 'Platinum' | 'Gold' | 'Silver' | 'New') {
  switch (tier) {
    case 'Platinum':
      return { background: 'rgba(var(--accent-2-rgb), 0.16)', color: 'var(--violet)' };
    case 'Gold':
      return { background: 'rgba(245, 158, 122, 0.22)', color: '#d97706' };
    case 'Silver':
      return { background: 'rgba(var(--accent-rgb), 0.14)', color: 'var(--sky)' };
    default:
      return undefined;
  }
}

export function CustomersPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const qDebounced = useDebouncedValue(q, 280);
  const [segment, setSegment] = useState<SegmentKey>('all');
  const [sortBy, setSortBy] = useState<SortKey>('spend');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [reloadKey, setReloadKey] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [drawerCustomer, setDrawerCustomer] = useState<Customer | null>(null);
  const [editTarget, setEditTarget] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showWaModal, setShowWaModal] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const { ready, branchId, orgName, role } = useTenant();
  const canManage = role === 'owner' || role === 'manager';

  const path = useMemo(() => `customers?q=${encodeURIComponent(qDebounced)}&tier=all`, [qDebounced]);
  const { data, loading, error } = useFetch<{ customers: Customer[]; total: number }>(
    ready ? path : '',
    [ready, path, reloadKey],
  );

  const allCustomers = data?.customers ?? [];

  const segmentCounts = useMemo(() => {
    const counts: Record<SegmentKey, number> = {
      all: allCustomers.length,
      platinum: 0,
      gold: 0,
      silver: 0,
      new: 0,
      at_risk: 0,
    };
    for (const c of allCustomers) {
      if (c.lastVisitDays != null && c.lastVisitDays >= 60) counts.at_risk += 1;
      const tier = salonTier(c);
      if (tier === 'Platinum') counts.platinum += 1;
      else if (tier === 'Gold') counts.gold += 1;
      else if (tier === 'Silver') counts.silver += 1;
      else counts.new += 1;
    }
    return counts;
  }, [allCustomers]);

  const filteredCustomers = useMemo(() => {
    const base =
      segment === 'all'
        ? allCustomers
        : segment === 'at_risk'
          ? allCustomers.filter((c) => c.lastVisitDays != null && c.lastVisitDays >= 60)
          : allCustomers.filter((c) => salonTier(c).toLowerCase() === segment);

    return [...base].sort((a, b) => {
      const av = sortBy === 'lastVisitDays' ? (a.lastVisitDays ?? -1) : a[sortBy];
      const bv = sortBy === 'lastVisitDays' ? (b.lastVisitDays ?? -1) : b[sortBy];
      return sortDir === 'asc' ? av - bv : bv - av;
    });
  }, [allCustomers, segment, sortBy, sortDir]);

  const selectedCustomers = useMemo(
    () => allCustomers.filter((c) => selectedIds.has(c.id)),
    [allCustomers, selectedIds],
  );

  const allVisibleSelected =
    filteredCustomers.length > 0 && filteredCustomers.every((c) => selectedIds.has(c.id));

  function refresh() {
    setReloadKey((k) => k + 1);
  }

  function toggleSort(col: SortKey) {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const c of filteredCustomers) next.delete(c.id);
      } else {
        for (const c of filteredCustomers) next.add(c.id);
      }
      return next;
    });
  }

  function exportExcel(rows: Customer[], fileTag: string) {
    const dataRows = rows.map((c) => {
      const tier = salonTier(c);
      const isWinBack = c.lastVisitDays != null && c.lastVisitDays >= 60;
      return {
        Name: c.name,
        Phone: c.phone,
        Email: c.email ?? '',
        Tier: tier,
        Visits: c.visits,
        'Lifetime Value (INR)': c.spend,
        'Last Visit (Days Ago)': c.lastVisitDays ?? '',
        'Home Branch': c.branch,
        Favourite: c.favourite ?? '',
        Status: isWinBack ? 'Win-back' : tier,
      };
    });

    const ws = XLSX.utils.json_to_sheet(dataRows);
    ws['!cols'] = [
      { wch: 22 },
      { wch: 16 },
      { wch: 26 },
      { wch: 12 },
      { wch: 8 },
      { wch: 20 },
      { wch: 20 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');
    const safeOrg = (orgName ?? 'lonsa').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    XLSX.writeFile(wb, `${safeOrg}-customers-${fileTag}.xlsx`);
    setBannerMsg(`Downloaded ${rows.length} customer row(s) to Excel.`);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await apiFetch(`/customers/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleting(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setDeleteError(j?.error?.message ?? `HTTP ${res.status}`);
      return;
    }
    invalidateApiCache();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(deleteTarget.id);
      return next;
    });
    if (drawerCustomer?.id === deleteTarget.id) setDrawerCustomer(null);
    setDeleteTarget(null);
    refresh();
  }

  if (loading && !data) return <PageLoading label="Loading customers…" />;
  if (error) return <PageError>Could not load customers.</PageError>;

  const exportTarget = selectedCustomers.length > 0 ? selectedCustomers : filteredCustomers;
  const { resolved } = useTheme();
  const isDark = resolved === 'dark';
  const totalCount = data?.total ?? allCustomers.length;
  const avgLtv = allCustomers.length
    ? Math.round(allCustomers.reduce((sum, c) => sum + Number(c.spend ?? 0), 0) / allCustomers.length)
    : 0;

  function SortIcon({ col }: { col: SortKey }) {
    if (sortBy !== col) return <ArrowUpDown size={12} className="inline ml-1 opacity-45" />;
    return sortDir === 'asc' ? (
      <ArrowUp size={12} className="inline ml-1 text-sky2" />
    ) : (
      <ArrowDown size={12} className="inline ml-1 text-sky2" />
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Customers"
        subtitle={
          <>
            <AnimatedNumber value={data?.total ?? 0} className="font-semibold text-ink tabular-nums" />{' '}
            profiles · showing{' '}
            <AnimatedNumber value={filteredCustomers.length} className="font-semibold text-ink tabular-nums" />
          </>
        }
        actions={
          canManage ? (
            <button type="button" className="btn-primary" onClick={() => setShowAdd(true)}>
              <UserRoundPlus size={16} />
              Add customer
            </button>
          ) : null
        }
      />

      {bannerMsg ? (
        <div className="rounded-xl border border-sky2/30 bg-bg-glass px-4 py-2.5 text-[12.5px] font-medium text-ink flex items-center justify-between gap-2">
          <span>{bannerMsg}</span>
          <button type="button" className="icon-btn" onClick={() => setBannerMsg(null)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ) : null}

      <div className="dash-kpi-grid grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 stagger">
        <KpiCard
          label="Active customers"
          value={totalCount.toLocaleString('en-IN')}
          numericValue={totalCount}
          formatValue={(n) => Math.round(n).toLocaleString('en-IN')}
          sub={`${allCustomers.length} loaded profiles`}
          icon={UsersRound}
          tint="revenue"
          color={kpiAccentFor('revenue', isDark)}
        />
        <KpiCard
          label="Platinum members"
          value={segmentCounts.platinum.toLocaleString('en-IN')}
          numericValue={segmentCounts.platinum}
          formatValue={(n) => Math.round(n).toLocaleString('en-IN')}
          sub="High-frequency regulars"
          icon={Crown}
          tint="bookings"
          color={kpiAccentFor('bookings', isDark)}
        />
        <KpiCard
          label="At risk (60+ days)"
          value={segmentCounts.at_risk.toLocaleString('en-IN')}
          numericValue={segmentCounts.at_risk}
          formatValue={(n) => Math.round(n).toLocaleString('en-IN')}
          sub="AI win-back ready"
          icon={UserRoundX}
          tint="noShow"
          color={kpiAccentFor('noShow', isDark)}
        />
        <KpiCard
          label="Avg lifetime value"
          value={inr(avgLtv)}
          numericValue={avgLtv}
          formatValue={(n) => inr(Math.round(n))}
          sub="Across customer profiles"
          icon={IndianRupee}
          tint="customers"
          color={kpiAccentFor('customers', isDark)}
        />
      </div>

      <Card padding={false} className="tbl-card overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-line flex flex-wrap items-center gap-2.5 justify-between">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <div className="w-full sm:w-64">
              <SearchField
                value={q}
                onChange={setQ}
                placeholder="Search name, phone, email…"
                aria-label="Search customers"
              />
            </div>

            <div className="tabs flex flex-wrap gap-1" role="tablist" aria-label="Customer segments">
              {SEGMENTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={segment === s.key}
                  className={segment === s.key ? 'on' : ''}
                  onClick={() => setSegment(s.key)}
                >
                  {s.label}
                  <span className="ml-1 text-[10px] opacity-70 tabular-nums">{segmentCounts[s.key]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedCustomers.length > 0 ? (
              <>
                <span
                  className="chip text-[11.5px] font-semibold tabular-nums"
                  style={{ background: 'rgba(var(--accent-rgb), 0.14)', color: 'var(--sky)' }}
                >
                  <AnimatedNumber value={selectedCustomers.length} /> selected
                </span>
                <button
                  type="button"
                  className="btn-ai !h-9 text-[12.5px] gap-1.5"
                  onClick={() => setShowWaModal(true)}
                >
                  <MessageCircle size={15} />
                  WhatsApp
                </button>
                <button
                  type="button"
                  className="btn-ghost !h-9 text-[12.5px] gap-1.5"
                  onClick={() => exportExcel(selectedCustomers, 'selected')}
                >
                  <Download size={15} />
                  Export ({selectedCustomers.length})
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Clear selection"
                  aria-label="Clear selection"
                  onClick={() => setSelectedIds(new Set())}
                >
                  <X size={16} />
                </button>
              </>
            ) : filteredCustomers.length > 0 ? (
              <button
                type="button"
                className="btn-ghost !h-9 text-[12.5px] gap-1.5"
                onClick={() => exportExcel(exportTarget, segment)}
              >
                <Download size={15} />
                Export Excel
              </button>
            ) : null}
          </div>
        </div>

        {filteredCustomers.length === 0 ? (
          <div className="tbl-empty">
            <p className="font-semibold text-ink">No matching customers</p>
            <p className="text-[13px] text-muted mt-1">
              {segment !== 'all' || q.trim()
                ? 'Try clearing your search or switching segments.'
                : 'Add profiles to track visits and spend.'}
            </p>
            {canManage && segment === 'all' && !q.trim() ? (
              <button type="button" className="btn-primary mt-4" onClick={() => setShowAdd(true)}>
                Add customer
              </button>
            ) : null}
          </div>
        ) : (
          <div className="tbl-scroll">
            <table className="tbl tbl-customers">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all customers"
                      className="h-4 w-4 rounded cursor-pointer accent-[var(--sky)]"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                    />
                  </th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th className="text-right">
                    <button
                      type="button"
                      className="font-inherit uppercase tracking-inherit text-inherit hover:text-ink"
                      onClick={() => toggleSort('visits')}
                    >
                      Visits
                      <SortIcon col="visits" />
                    </button>
                  </th>
                  <th className="text-right">
                    <button
                      type="button"
                      className="font-inherit uppercase tracking-inherit text-inherit hover:text-ink"
                      onClick={() => toggleSort('spend')}
                    >
                      Lifetime value
                      <SortIcon col="spend" />
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className="font-inherit uppercase tracking-inherit text-inherit hover:text-ink"
                      onClick={() => toggleSort('lastVisitDays')}
                    >
                      Last visit
                      <SortIcon col="lastVisitDays" />
                    </button>
                  </th>
                  <th>Branch</th>
                  <th>Tier</th>
                  <th className="tbl-th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => {
                  const checked = selectedIds.has(c.id);
                  const tier = salonTier(c);
                  const atRisk = c.lastVisitDays != null && c.lastVisitDays >= 60;
                  return (
                    <tr
                      key={c.id}
                      className="cursor-pointer"
                      style={checked ? { background: 'rgba(var(--accent-rgb), 0.065)' } : undefined}
                      onClick={() => setDrawerCustomer(c)}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${c.name}`}
                          className="h-4 w-4 rounded cursor-pointer accent-[var(--sky)]"
                          checked={checked}
                          onChange={() => toggleOne(c.id)}
                        />
                      </td>
                      <td>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={c.name} size={34} />
                          <div className="min-w-0">
                            <div className="font-semibold text-ink truncate">{c.name}</div>
                            {c.email ? <div className="text-[11.5px] text-muted truncate">{c.email}</div> : null}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="tbl-mono text-secondary">{c.phone}</span>
                      </td>
                      <td className="text-right tabular-nums font-medium">{c.visits}</td>
                      <td className="text-right tabular-nums font-semibold">{inr(c.spend)}</td>
                      <td className={atRisk ? 'text-hot font-semibold tabular-nums' : 'text-secondary tabular-nums'}>
                        {c.lastVisitDays != null ? `${c.lastVisitDays} days ago` : '—'}
                      </td>
                      <td className="text-secondary truncate max-w-[8rem]" title={c.branch}>
                        {c.branch}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="chip text-[11px] font-semibold" style={tierBadgeStyle(tier)}>
                            {tier}
                          </span>
                          {atRisk ? (
                            <span
                              className="chip text-[10.5px] inline-flex items-center gap-1"
                              style={{ background: 'rgba(var(--accent-rgb), 0.14)', color: 'var(--hot)' }}
                            >
                              <Sparkles size={10} />
                              Win-back
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="tbl-td-actions" onClick={(e) => e.stopPropagation()}>
                        <div className="tbl-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Send WhatsApp"
                            aria-label={`Message ${c.name}`}
                            onClick={() => {
                              setSelectedIds(new Set([c.id]));
                              setShowWaModal(true);
                            }}
                          >
                            <MessageCircle size={15} />
                          </button>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Edit"
                                aria-label={`Edit ${c.name}`}
                                onClick={() => setEditTarget(c)}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn icon-btn-danger"
                                title="Delete"
                                aria-label={`Delete ${c.name}`}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(c);
                                }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          ) : null}
                          <button
                            type="button"
                            className="icon-btn"
                            title="View history"
                            aria-label={`View ${c.name} history`}
                            onClick={() => setDrawerCustomer(c)}
                          >
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <CustomerProfileDrawer
        customer={drawerCustomer}
        canManage={canManage}
        onClose={() => setDrawerCustomer(null)}
        onWhatsApp={(target) => {
          setSelectedIds(new Set([target.id]));
          setShowWaModal(true);
        }}
        onBook={() => {
          setDrawerCustomer(null);
          navigate('/calendar?book=1');
        }}
        onEdit={(target) => {
          setDrawerCustomer(null);
          const match = allCustomers.find((c) => c.id === target.id);
          if (match) setEditTarget(match);
        }}
      />

      <CustomerWhatsAppModal
        open={showWaModal}
        recipients={selectedCustomers.map((c) => ({ id: c.id, name: c.name, phone: c.phone }))}
        onClose={() => setShowWaModal(false)}
        onSent={(msg) => setBannerMsg(msg)}
      />

      <Modal open={showAdd && canManage} onClose={() => setShowAdd(false)} title="Add customer" size="sm">
        <CustomerQuickForm
          branchId={branchId}
          onCreated={() => {
            refresh();
            setShowAdd(false);
          }}
          onCancel={() => setShowAdd(false)}
        />
      </Modal>

      <Modal
        open={!!editTarget && canManage}
        onClose={() => setEditTarget(null)}
        title="Edit customer"
        size="sm"
      >
        {editTarget ? (
          <CustomerQuickForm
            branchId={branchId}
            editCustomer={{
              id: editTarget.id,
              name: editTarget.name,
              phone: editTarget.phone,
              email: editTarget.email,
            }}
            onSaved={() => {
              refresh();
              setEditTarget(null);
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
        title="Delete customer"
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary !bg-hot" disabled={deleting} onClick={confirmDelete}>
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </>
        }
      >
        {deleteTarget ? (
          <>
            <p className="text-[13px] text-secondary">
              Remove <span className="font-semibold text-ink">{deleteTarget.name}</span> ({deleteTarget.phone})? Past
              appointments keep their notes; the profile link is cleared.
            </p>
            {deleteError ? <p className="text-[13px] text-hot mt-3">{deleteError}</p> : null}
          </>
        ) : null}
      </Modal>
    </div>
  );
}
