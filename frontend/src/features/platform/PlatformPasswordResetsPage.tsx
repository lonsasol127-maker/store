import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { ResetPasswordModal } from '@/components/ResetPasswordModal';
import { PageLoading } from '@/components/ui/PageState';
import { apiFetch } from '@/lib/api';
import { KeyRound, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

type PasswordResetRequest = {
  id: string;
  orgId: string;
  orgName: string;
  targetUserId: string;
  email: string;
  fullName: string;
  role: string;
  note?: string | null;
  createdAt: string;
};

export function PlatformPasswordResetsPage() {
  const [requests, setRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [active, setActive] = useState<PasswordResetRequest | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiFetch('/admin/password-resets');
    if (!res.ok) {
      setError('Could not load password reset requests.');
      setLoading(false);
      return;
    }
    const data = (await res.json()) as { requests: PasswordResetRequest[] };
    setRequests(data.requests ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function dismiss(id: string) {
    setBusyId(id);
    setError(null);
    const res = await apiFetch(`/admin/password-resets/${id}/dismiss`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setBusyId(null);
    if (!res.ok) {
      setError('Could not dismiss request.');
      return;
    }
    setRequests((rows) => rows.filter((r) => r.id !== id));
  }

  return (
    <div>
      <PageHeader
        title="Password resets"
        subtitle="Owner and Manager password reset requests across organizations."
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
            <KeyRound size={22} />
          </span>
          <p className="font-semibold text-ink">No pending password resets</p>
          <p className="text-sm text-muted mt-1">
            Owner and Manager reset requests from the sign-in page will appear here.
          </p>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {requests.map((r) => (
          <Card key={r.id} className="p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-ink text-[15px] truncate">{r.fullName}</p>
                  <p className="text-xs text-muted truncate mt-0.5">{r.email}</p>
                </div>
                <span className="chip st-noshow text-[11px]">{r.role}</span>
              </div>
              <p className="text-xs text-secondary mt-2">
                Organization: <strong className="text-ink">{r.orgName}</strong> ·{' '}
                {new Date(r.createdAt).toLocaleString()}
              </p>
              {r.note ? (
                <p className="text-xs text-secondary mt-2 rounded-xl border border-line bg-bg-glass px-3 py-2">
                  Note: {r.note}
                </p>
              ) : null}
            </div>

            <div className="flex items-center gap-2 justify-end">
              <button
                type="button"
                className="btn-ghost btn-sm gap-1"
                disabled={busyId === r.id}
                onClick={() => void dismiss(r.id)}
              >
                <X size={14} />
                Dismiss
              </button>
              <button
                type="button"
                className="btn-primary btn-sm gap-1.5"
                disabled={busyId === r.id}
                onClick={() => setActive(r)}
              >
                <KeyRound size={14} />
                Set temporary password
              </button>
            </div>
          </Card>
        ))}
      </div>

      <ResetPasswordModal
        open={!!active}
        targetName={active?.fullName ?? ''}
        targetEmail={active?.email}
        subtitle={active ? `${active.role} · ${active.orgName}` : undefined}
        onClose={() => setActive(null)}
        onConfirm={async (password) => {
          if (!active) return;
          const res = await apiFetch(`/admin/password-resets/${active.id}/reset`, {
            method: 'POST',
            body: JSON.stringify({ password }),
          });
          if (!res.ok) {
            const j = await res.json().catch(() => ({}));
            throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
          }
          setRequests((rows) => rows.filter((x) => x.id !== active.id));
        }}
      />
    </div>
  );
}
