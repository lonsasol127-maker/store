import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageLoading } from '@/components/ui/PageState';
import { apiFetch } from '@/lib/api';
import { Check, ClipboardList, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

type PlatformRequest = {
  id: string;
  orgId: string;
  type: string;
  title: string;
  description?: string | null;
  payload: Record<string, unknown>;
  status: string;
  createdAt: string;
};

export function PlatformRequestsPage() {
  const [requests, setRequests] = useState<PlatformRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch('/admin/platform-requests?status=PENDING');
    if (!res.ok) {
      setError('Could not load platform requests.');
      setLoading(false);
      return;
    }
    const data = (await res.json()) as { requests: PlatformRequest[] };
    setRequests(data.requests ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, action: 'approve' | 'reject') {
    setBusyId(id);
    setError(null);
    const res = await apiFetch(`/admin/platform-requests/${id}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ reviewNote: note[id]?.trim() || undefined }),
    });
    setBusyId(null);
    if (!res.ok) {
      setError(`Could not ${action} request.`);
      return;
    }
    setRequests((rows) => rows.filter((r) => r.id !== id));
  }

  return (
    <div>
      <PageHeader
        title="Platform requests"
        subtitle="Changes salon managers asked for across organizations."
        actions={
          <button type="button" className="btn-secondary !h-9 text-sm gap-1.5" onClick={() => void load()}>
            <RefreshCw size={14} />
            Refresh
          </button>
        }
      />

      {error ? <p className="text-sm form-alert form-alert-error mb-4">{error}</p> : null}
      {loading ? <PageLoading /> : null}

      {!loading && requests.length === 0 ? (
        <Card className="p-8 text-center max-w-xl">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-bg-glass text-sky2">
            <ClipboardList size={22} />
          </span>
          <p className="font-semibold text-ink">No pending requests</p>
          <p className="text-sm text-muted mt-1">All manager platform requests have been reviewed.</p>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {requests.map((r) => (
          <Card key={r.id} className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{r.title}</p>
                  <p className="text-xs text-muted mt-1">
                    {r.type} · org <code className="text-ink">{r.orgId.slice(0, 8)}…</code> ·{' '}
                    {new Date(r.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="rounded-full border border-line bg-bg-glass px-2.5 py-0.5 text-[11px] font-semibold text-sky2">
                  {r.status}
                </span>
              </div>

              {r.description ? <p className="text-sm text-secondary mt-3">{r.description}</p> : null}
              {Object.keys(r.payload ?? {}).length > 0 ? (
                <pre className="mt-3 text-xs panel-inset overflow-x-auto text-secondary">
                  {JSON.stringify(r.payload, null, 2)}
                </pre>
              ) : null}

              <textarea
                className="mt-4 inp text-sm"
                placeholder="Review note (optional)"
                rows={2}
                value={note[r.id] ?? ''}
                onChange={(e) => setNote((prev) => ({ ...prev, [r.id]: e.target.value }))}
              />
            </div>

            <div className="mt-3 pt-3 border-t border-line flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyId === r.id}
                onClick={() => void decide(r.id, 'approve')}
                className="btn-primary !h-9 text-sm gap-1.5 disabled:opacity-60"
              >
                <Check size={15} />
                Approve
              </button>
              <button
                type="button"
                disabled={busyId === r.id}
                onClick={() => void decide(r.id, 'reject')}
                className="btn-secondary !h-9 text-sm gap-1.5 text-hot disabled:opacity-60"
              >
                <X size={15} />
                Reject
              </button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
