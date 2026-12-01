import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Avatar } from '@/components/Avatar';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { Modal } from '@/components/ui/Modal';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { SearchField } from '@/components/ui/SearchField';
import { useTenant } from '@/context/TenantContext';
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
  CalendarPlus,
  Download,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Sparkles,
  Trash2,
  UserRoundPlus,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';

type Customer = CustomerFormValues & {
  visits: number;
  spend: number;
  lastVisitDays: number | null;
  branch: string;
  tier?: string;
  favourite?: string;
};

type SegmentKey = 'all' | 'regulars' | 'new' | 'at_risk';
type SortKey = 'spend' | 'visits' | 'lastVisitDays';

const SEGMENTS: { key: SegmentKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'regulars', label: 'Regulars' },
  { key: 'new', label: 'New' },
  { key: 'at_risk', label: 'At risk' },
];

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
  const [profileTarget, setProfileTarget] = useState<Customer | null>(null);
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
      regulars: 0,
      new: 0,
      at_risk: 0,
    };
    for (const c of allCustomers) {
      if (c.lastVisitDays != null && c.lastVisitDays >= 60) counts.at_risk += 1;
      if (c.visits >= 3) counts.regulars += 1;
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
          : segment === 'regulars'
            ? allCustomers.filter((c) => c.visits >= 3)
            : allCustomers.filter((c) => c.visits < 3);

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
      const isWinBack = c.lastVisitDays != null && c.lastVisitDays >= 60;
      return {
        Name: c.name,
        Phone: c.phone,
        Email: c.email ?? '',
        Visits: c.visits,
        'Lifetime Value (INR)': c.spend,
        'Last Visit (Days Ago)': c.lastVisitDays ?? '',
        'Home Branch': c.branch,
        Favourite: c.favourite ?? '',
        Status: isWinBack ? 'Win-back' : c.visits >= 3 ? 'Regular' : 'New',
      };
    });

    const ws = XLSX.utils.json_to_sheet(dataRows);
    ws['!cols'] = [
      { wch: 22 },
      { wch: 16 },
      { wch: 26 },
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
    setDeleteTarget(null);
    refresh();
  }

  if (loading && !data) return <PageLoading label="Loading customers…" />;
  if (error) return <PageError>Could not load customers.</PageError>;

  const exportTarget = selectedCustomers.length > 0 ? selectedCustomers : filteredCustomers;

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
                  className="btn-primary !h-9 text-[12.5px] gap-1.5"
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
                  <th>Status</th>
                  {canManage ? <th className="tbl-th-actions">Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((c) => {
                  const checked = selectedIds.has(c.id);
                  const atRisk = c.lastVisitDays != null && c.lastVisitDays >= 60;
                  const regular = !atRisk && c.visits >= 3;
                  return (
                    <tr
                      key={c.id}
                      style={checked ? { background: 'rgba(var(--accent-rgb), 0.065)' } : undefined}
                    >
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${c.name}`}
                          className="h-4 w-4 rounded cursor-pointer accent-[var(--sky)]"
                          checked={checked}
                          onChange={() => toggleOne(c.id)}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85"
                          onClick={() => setProfileTarget(c)}
                        >
                          <Avatar name={c.name} size={34} />
                          <div className="min-w-0">
                            <div className="font-semibold text-ink truncate">{c.name}</div>
                            {c.email ? <div className="text-[11.5px] text-muted truncate">{c.email}</div> : null}
                          </div>
                        </button>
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
                        {atRisk ? (
                          <span
                            className="chip text-[11px] inline-flex items-center gap-1"
                            style={{ background: 'rgba(var(--accent-rgb), 0.14)', color: 'var(--sky)' }}
                          >
                            <Sparkles size={11} />
                            Win-back
                          </span>
                        ) : regular ? (
                          <span
                            className="chip text-[11px] inline-flex items-center gap-1"
                            style={{ background: 'rgba(var(--accent-2-rgb), 0.14)', color: 'var(--violet)' }}
                          >
                            Regular
                          </span>
                        ) : (
                          <span className="chip-status text-[10.5px]">New</span>
                        )}
                      </td>
                      {canManage ? (
                        <td className="tbl-td-actions">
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
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={!!profileTarget}
        onClose={() => setProfileTarget(null)}
        title="Customer profile"
        size="sm"
      >
        {profileTarget ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar name={profileTarget.name} size={46} />
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-[17px] text-ink truncate">
                  {profileTarget.name}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="chip-status text-[11px]">
                    {profileTarget.lastVisitDays != null && profileTarget.lastVisitDays >= 60
                      ? 'Win-back'
                      : profileTarget.visits >= 3
                        ? 'Regular'
                        : 'New'}
                  </span>
                  <span className="text-[12px] text-muted">{profileTarget.branch}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-line bg-bg-glass p-2.5">
                <div className="text-[15px] font-bold text-ink tabular-nums">
                  {profileTarget.visits}
                </div>
                <div className="text-[10.5px] text-muted">Visits</div>
              </div>
              <div className="rounded-xl border border-line bg-bg-glass p-2.5">
                <div className="text-[15px] font-bold text-ink tabular-nums">
                  {inr(profileTarget.spend)}
                </div>
                <div className="text-[10.5px] text-muted">Lifetime value</div>
              </div>
              <div className="rounded-xl border border-line bg-bg-glass p-2.5">
                <div className="text-[15px] font-bold text-ink tabular-nums">
                  {profileTarget.lastVisitDays != null ? `${profileTarget.lastVisitDays}d` : '—'}
                </div>
                <div className="text-[10.5px] text-muted">Last visit</div>
              </div>
            </div>

            <div className="space-y-1.5 text-[12.5px] text-secondary panel-inset">
              <div className="flex items-center gap-2">
                <Phone size={14} className="text-muted shrink-0" />
                <span className="font-mono text-ink">{profileTarget.phone}</span>
              </div>
              {profileTarget.email ? (
                <div className="flex items-center gap-2">
                  <Mail size={14} className="text-muted shrink-0" />
                  <span className="truncate">{profileTarget.email}</span>
                </div>
              ) : null}
              {profileTarget.favourite && profileTarget.favourite !== '—' ? (
                <div className="text-[12px] text-muted pt-1">
                  Favourite service: <span className="font-semibold text-ink">{profileTarget.favourite}</span>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                className="btn-primary flex-1 gap-1.5"
                onClick={() => {
                  const targetId = profileTarget.id;
                  setProfileTarget(null);
                  setSelectedIds(new Set([targetId]));
                  setShowWaModal(true);
                }}
              >
                <MessageCircle size={15} />
                WhatsApp
              </button>
              <button
                type="button"
                className="btn-ghost flex-1 gap-1.5"
                onClick={() => {
                  setProfileTarget(null);
                  navigate('/calendar?book=1');
                }}
              >
                <CalendarPlus size={15} />
                Book slot
              </button>
              {canManage ? (
                <button
                  type="button"
                  className="btn-ghost gap-1.5"
                  onClick={() => {
                    const c = profileTarget;
                    setProfileTarget(null);
                    setEditTarget(c);
                  }}
                >
                  <Pencil size={14} />
                  Edit
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Modal>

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
