import { AnimatedNumber } from '@/components/AnimatedNumber';
import { Avatar } from '@/components/Avatar';
import { StatusChip } from '@/components/StatusChip';
import { useFetch } from '@/hooks/useFetch';
import { inr } from '@/lib/format';
import { CalendarPlus, MessageCircle, Pencil, Phone, Send, Sparkles, X } from 'lucide-react';
import { useEffect } from 'react';

export type CustomerSummaryRow = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  visits: number;
  spend: number;
  lastVisitDays: number | null;
  branch: string;
  tier?: string;
  favourite?: string;
};

type VisitHistoryRow = {
  id: string;
  service: string;
  price: number;
  startsAt: string;
  daysAgo: number | null;
  status: string;
  stylist: string;
  rating: number | null;
};

type CustomerHistoryPayload = {
  customer: CustomerSummaryRow;
  avgTicket: number;
  preferredStylist: string | null;
  avgCadenceDays: number | null;
  history: VisitHistoryRow[];
};

type Props = {
  customer: CustomerSummaryRow | null;
  canManage: boolean;
  onClose: () => void;
  onWhatsApp: (customer: CustomerSummaryRow) => void;
  onBook: () => void;
  onEdit: (customer: CustomerSummaryRow) => void;
};

function relativeDayLabel(daysAgo: number | null): string {
  if (daysAgo == null) return '—';
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  return `${daysAgo} days ago`;
}

export function CustomerProfileDrawer({
  customer,
  canManage,
  onClose,
  onWhatsApp,
  onBook,
  onEdit,
}: Props) {
  const { data, loading } = useFetch<CustomerHistoryPayload>(
    customer ? `customers/${encodeURIComponent(customer.id)}/history` : '',
    [customer?.id],
  );

  useEffect(() => {
    if (!customer) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [customer, onClose]);

  if (!customer) return null;

  const live = data?.customer ?? customer;
  const history = data?.history ?? [];
  const avgTicket =
    data?.avgTicket ?? (live.visits > 0 ? Math.round(live.spend / live.visits) : 0);
  const preferredStylist = data?.preferredStylist ?? null;
  const avgCadenceDays = data?.avgCadenceDays ?? null;
  const segment =
    live.tier === 'Platinum' || live.tier === 'Gold' || live.tier === 'Silver'
      ? live.tier
      : live.spend >= 15000 || live.visits >= 12
        ? 'Platinum'
        : live.spend >= 6000 || live.visits >= 6
          ? 'Gold'
          : live.spend >= 2000 || live.visits >= 3
            ? 'Silver'
            : 'New';
  const atRisk = live.lastVisitDays != null && live.lastVisitDays >= 60;
  const telHref = `tel:${live.phone.replace(/\s+/g, '')}`;

  const tierStyle =
    segment === 'Platinum'
      ? { background: 'rgba(var(--accent-2-rgb), 0.16)', color: 'var(--violet)' }
      : segment === 'Gold'
        ? { background: 'rgba(245, 158, 122, 0.22)', color: '#d97706' }
        : segment === 'Silver'
          ? { background: 'rgba(var(--accent-rgb), 0.14)', color: 'var(--sky)' }
          : undefined;

  return (
    <div className="fixed inset-0 z-[130] flex justify-end">
      <div
        className="fixed inset-0 bg-[var(--modal-backdrop)] backdrop-blur-xs"
        onClick={onClose}
        role="presentation"
      />
      <aside
        className="relative z-10 w-full max-w-[440px] h-full bg-surface border-l border-line shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label={`${live.name} details`}
      >
        <div
          className="p-6 pb-5 border-b border-line shrink-0"
          style={{
            background:
              'radial-gradient(280px 180px at 100% 0%, rgba(var(--accent-rgb), 0.16), transparent 72%), radial-gradient(260px 180px at 0% 0%, rgba(var(--accent-2-rgb), 0.14), transparent 72%)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="chip text-[11px] font-semibold" style={tierStyle}>
                {segment} member
              </span>
              {atRisk ? (
                <span
                  className="chip text-[11px] font-semibold"
                  style={{ background: 'rgba(var(--accent-rgb), 0.16)', color: 'var(--hot)' }}
                >
                  At risk ({live.lastVisitDays}d)
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              {canManage ? (
                <button
                  type="button"
                  className="icon-btn"
                  title="Edit customer"
                  aria-label="Edit customer"
                  onClick={() => onEdit(live)}
                >
                  <Pencil size={16} />
                </button>
              ) : null}
              <button
                type="button"
                className="icon-btn"
                title="Close"
                aria-label="Close panel"
                onClick={onClose}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3.5 mt-4">
            <Avatar name={live.name} size={56} />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[21px] font-extrabold text-ink leading-tight truncate">
                {live.name}
              </h2>
              <div className="text-[12.5px] text-secondary mt-0.5 truncate">
                <span className="font-mono">{live.phone}</span>
                {live.email ? ` · ${live.email}` : ''}
              </div>
              <div className="text-[11.5px] text-muted mt-0.5 truncate">
                {live.branch}
                {preferredStylist ? ` · prefers ${preferredStylist}` : ''}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-5">
            <button
              type="button"
              className="btn-primary !h-9 text-[12.5px] gap-1.5"
              onClick={() => onWhatsApp(live)}
            >
              <MessageCircle size={15} />
              WhatsApp
            </button>
            <a href={telHref} className="btn-ghost !h-9 text-[12.5px] gap-1.5 no-underline">
              <Phone size={15} />
              Call
            </a>
            <button
              type="button"
              className="btn-ghost !h-9 text-[12.5px] gap-1.5"
              onClick={onBook}
            >
              <CalendarPlus size={15} />
              Book
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-2xl border border-line bg-bg-glass p-3 text-center">
              <div className="text-[10.5px] text-muted">Visits</div>
              <div className="font-bold text-ink text-[15px] mt-0.5 tabular-nums">
                <AnimatedNumber value={live.visits} />
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-bg-glass p-3 text-center">
              <div className="text-[10.5px] text-muted">Total spend</div>
              <div className="font-bold text-ink text-[14px] mt-0.5 tabular-nums">
                <AnimatedNumber value={live.spend} format={(n) => inr(Math.round(n))} />
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-bg-glass p-3 text-center">
              <div className="text-[10.5px] text-muted">Avg bill</div>
              <div className="font-bold text-ink text-[14px] mt-0.5 tabular-nums">
                <AnimatedNumber value={avgTicket} format={(n) => inr(Math.round(n))} />
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-bg-glass p-3 text-center">
              <div className="text-[10.5px] text-muted">Last visit</div>
              <div
                className={`font-bold text-[13px] mt-1 tabular-nums ${atRisk ? 'text-hot' : 'text-ink'}`}
              >
                {live.lastVisitDays != null ? `${live.lastVisitDays}d` : '—'}
              </div>
            </div>
          </div>

          <div className="ai-insight">
            <div className="flex items-center gap-2 text-[12px] font-bold text-ink">
              <Sparkles size={14} className="text-sky2" />
              Salon insight
            </div>
            <p className="text-[12.5px] text-secondary mt-1.5 leading-relaxed">
              {atRisk ? (
                <>
                  Has not visited for <b className="text-hot">{live.lastVisitDays} days</b>
                  {avgCadenceDays ? ` (usually returns every ~${avgCadenceDays} days)` : ''}.
                  {live.favourite && live.favourite !== '—'
                    ? ` Send a personalised ${live.favourite} win-back invite.`
                    : ' Send a return offer on WhatsApp.'}
                </>
              ) : live.visits > 0 ? (
                <>
                  {live.visits} visit{live.visits === 1 ? '' : 's'} logged
                  {avgCadenceDays ? ` · visits every ~${avgCadenceDays} days` : ''}.
                  {live.favourite && live.favourite !== '—'
                    ? ` Most frequent service: ${live.favourite}.`
                    : ''}
                </>
              ) : (
                'New profile — book their first visit or send a welcome WhatsApp message.'
              )}
            </p>
            <button
              type="button"
              className="btn-primary !h-8 !px-3 text-[12px] mt-3 gap-1.5"
              onClick={() => onWhatsApp(live)}
            >
              <Send size={13} />
              {atRisk ? 'Send win-back message' : 'Send WhatsApp'}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-semibold text-ink text-[14px]">Visit history</h3>
              <span className="text-[11.5px] text-muted tabular-nums">
                {loading && !data ? 'Loading…' : `${history.length} record${history.length === 1 ? '' : 's'}`}
              </span>
            </div>

            {loading && !data ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-xl border border-line bg-bg-glass animate-pulse"
                  />
                ))}
              </div>
            ) : history.length === 0 ? (
              <div className="panel-inset text-center py-8 text-[12.5px] text-muted">
                No appointments or bills recorded yet.
              </div>
            ) : (
              <div className="relative pl-5 space-y-4 before:absolute before:left-[5px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-[var(--line)]">
                {history.map((h) => {
                  const dateTxt = h.startsAt
                    ? new Date(h.startsAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '';
                  return (
                    <div key={h.id} className="relative">
                      <span
                        className="absolute -left-5 top-1.5 w-[11px] h-[11px] rounded-full border-2 border-[var(--surface)]"
                        style={{
                          background: 'var(--sky)',
                          boxShadow: '0 0 8px rgba(var(--accent-rgb), 0.55)',
                        }}
                      />
                      <div className="flex items-start justify-between gap-2 text-[13px]">
                        <span className="font-semibold text-ink leading-snug">{h.service}</span>
                        <span className="font-semibold tabular-nums text-ink shrink-0">
                          {inr(h.price)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted mt-1">
                        <span>{relativeDayLabel(h.daysAgo)}</span>
                        {dateTxt ? <span>· {dateTxt}</span> : null}
                        <span>· {h.stylist}</span>
                        {h.rating ? (
                          <span className="text-sky2 font-semibold">· {'★'.repeat(h.rating)}</span>
                        ) : null}
                      </div>
                      <div className="mt-1.5">
                        <StatusChip status={h.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
