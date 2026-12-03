import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageLoading } from '@/components/ui/PageState';
import { apiFetch } from '@/lib/api';
import { Building2, Check, Inbox, Mail, RefreshCw, X } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type AccessRequest = {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  companyName?: string | null;
  status: string;
  createdAt: string;
};

export function PlatformAccessRequestsPage() {
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch('/admin/access-requests?status=PENDING');
    if (!res.ok) {
      setError('Could not load access requests.');
      setLoading(false);
      return;
    }
    const data = (await res.json()) as { requests: AccessRequest[] };
    setRequests(data.requests ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, action: 'approve' | 'reject') {
    setBusyId(id);
    setError(null);
    const res = await apiFetch(`/admin/access-requests/${id}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ reviewNote: note[id]?.trim() || undefined }),
    });
    setBusyId(null);
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      setError(body?.error?.message ?? `Could not ${action} request.`);
      return;
    }
    setRequests((rows) => rows.filter((r) => r.id !== id));
  }

  function onNote(e: FormEvent<HTMLTextAreaElement>, id: string) {
    setNote((prev) => ({ ...prev, [id]: e.currentTarget.value }));
  }

  return (
    <div>
      <PageHeader
        title="New organization requests"
        subtitle="Business owners requesting access — approve to create their salon and OWNER login."
        actions={
          <button type="button" className="btn-secondary !h-9 text-sm gap-1.5" onClick={() => void load()}>
            <RefreshCw size={14} />
            Refresh
          </button>
        }
      />

      {error ? (
        <p className="text-sm form-alert form-alert-error mb-4" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? <PageLoading /> : null}

      {!loading && requests.length === 0 ? (
        <Card className="p-8 text-center max-w-xl">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-bg-glass text-sky2">
            <Inbox size={22} />
          </span>
          <p className="font-semibold text-ink">All caught up</p>
          <p className="text-sm text-muted mt-1">No pending organization access requests right now.</p>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {requests.map((r) => (
          <Card key={r.id} className="p-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-bg-glass font-bold text-sky2">
                    {r.fullName.trim().charAt(0).toUpperCase() || 'O'}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink truncate">{r.fullName}</p>
                    <p className="text-xs text-muted flex items-center gap-1 mt-0.5 truncate">
                      <Mail size={12} className="shrink-0" />
                      {r.email}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-line bg-bg-glass px-2.5 py-0.5 text-[11px] font-semibold text-sky2">
                  {r.status}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                {r.companyName ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-line bg-bg-glass px-2.5 py-1 text-ink font-medium">
                    <Building2 size={12} />
                    {r.companyName}
                  </span>
                ) : null}
                <span className="rounded-lg border border-line px-2.5 py-1">Owner (new business)</span>
                <span>{new Date(r.createdAt).toLocaleDateString()}</span>
              </div>

              <textarea
                className="mt-4 inp text-sm"
                placeholder="Internal review note (optional)"
                rows={2}
                value={note[r.id] ?? ''}
                onChange={(e) => onNote(e, r.id)}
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
