import { apiFetch } from '@/lib/api';
import { Copy } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { EMPTY_WA_SALON_META, type WaSalonMetaIds } from './waOrgConfig';
import { WHATSAPP_WEBHOOK_CALLBACK_URL } from './waWebhookDisplayUrl';

type ServerIntegration = {
  org: WaSalonMetaIds & { endpointUrl?: string; verifyToken?: string };
  orgSlug: string;
  orgName: string;
  server: {
    salonReady?: boolean;
    configured?: boolean;
    dryRun: boolean;
    accessTokenSaved?: boolean;
    globalVerifyTokenSet: boolean;
    webhookVerifyToken?: string;
    wabaWebhookSubscribed?: boolean;
    wabaWebhookError?: string | null;
  };
  subscribeResult?: {
    ok?: boolean;
    skipped?: boolean;
    error?: string;
  } | null;
};

type Props = {
  orgSlug: string;
  orgName: string;
  salonLabel: string;
  onClose: () => void;
  onSaved?: () => void;
};

function copyText(value: string) {
  if (!value) return;
  void navigator.clipboard?.writeText(value);
}

export function WhatsAppMetaSetupModal({ orgSlug, orgName, salonLabel, onClose, onSaved }: Props) {
  const [cfg, setCfg] = useState<WaSalonMetaIds>(EMPTY_WA_SALON_META);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [webhookVerify, setWebhookVerify] = useState('');
  const [accessTokenSaved, setAccessTokenSaved] = useState(false);
  const [cloudToken, setCloudToken] = useState('');
  const [salonReady, setSalonReady] = useState(false);
  const [wabaSubscribed, setWabaSubscribed] = useState(false);
  const [wabaSubError, setWabaSubError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await apiFetch('/whatsapp/integration');
      if (!res.ok || cancelled) {
        setLoaded(true);
        return;
      }
      const json = (await res.json()) as ServerIntegration;
      setCfg({
        phoneNumberId: json.org.phoneNumberId?.trim() ?? '',
        wabaId: json.org.wabaId?.trim() ?? '',
      });
      setWebhookVerify(json.server?.webhookVerifyToken?.trim() ?? '');
      setAccessTokenSaved(Boolean(json.server?.accessTokenSaved));
      setSalonReady(Boolean(json.server?.salonReady ?? json.server?.configured));
      setWabaSubscribed(Boolean(json.server?.wabaWebhookSubscribed));
      setWabaSubError(json.server?.wabaWebhookError ?? null);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [orgSlug]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const payload: Record<string, string> = { ...cfg };
    if (cloudToken.trim()) payload.cloudToken = cloudToken.trim();

    const res = await apiFetch('/whatsapp/integration', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as ServerIntegration & {
      error?: { message?: string };
    };
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? 'Could not save. Check your permissions and try again.');
      return;
    }
    setSalonReady(Boolean(json.server?.salonReady ?? json.server?.configured));
    setWabaSubscribed(Boolean(json.server?.wabaWebhookSubscribed));
    setWabaSubError(json.subscribeResult?.error ?? json.server?.wabaWebhookError ?? null);
    onSaved?.();
    if (json.subscribeResult && json.subscribeResult.ok === false && !json.subscribeResult.skipped) {
      setError(
        `Saved IDs, but Meta WABA webhook subscribe failed: ${json.subscribeResult.error ?? 'check Meta Webhook URL & permissions'}.`,
      );
      return;
    }
    onClose();
  }

  const salonTitle = salonLabel || orgName;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm">
      <form onSubmit={(e) => void submit(e)} className="card w-full max-w-xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-[20px] font-extrabold text-ink">WhatsApp connection</h3>
            <p className="text-[12.5px] text-muted mt-0.5">{salonTitle}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <p className="text-[12.5px] text-secondary mt-4 leading-relaxed">
          Your salon uses its own Meta number and billing. Paste the LonSa webhook into{' '}
          <span className="text-ink font-medium">Meta → WhatsApp → Configuration</span>, then save your IDs and access
          token below.
        </p>

        <div className="mt-4 space-y-3">
          <CopyField
            label="Webhook callback URL"
            value={WHATSAPP_WEBHOOK_CALLBACK_URL}
            hint="Paste as the Callback URL in Meta."
          />
          {webhookVerify ? (
            <CopyField
              label="Webhook verify token"
              value={webhookVerify}
              hint="Paste as the Verify token in Meta (must match exactly)."
            />
          ) : loaded ? (
            <p className="text-[11.5px] text-muted rounded-xl border border-line bg-bg-glass px-3 py-2.5">
              Webhook verify token is managed by LonSa. Contact support if Meta webhook verification fails.
            </p>
          ) : null}
        </div>

        <h4 className="mt-5 text-[13px] font-semibold text-ink">Your Meta IDs</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-3">
          <div>
            <label className="lbl">Phone Number ID</label>
            <input
              className="inp"
              placeholder="From Meta → WhatsApp → API Setup"
              value={cfg.phoneNumberId}
              onChange={(e) => setCfg((c) => ({ ...c, phoneNumberId: e.target.value }))}
            />
          </div>
          <div>
            <label className="lbl">WhatsApp Business Account ID</label>
            <input
              className="inp"
              placeholder="From Meta Business settings"
              value={cfg.wabaId}
              onChange={(e) => setCfg((c) => ({ ...c, wabaId: e.target.value }))}
            />
          </div>
        </div>

        <h4 className="mt-5 text-[13px] font-semibold text-ink">Meta access token</h4>
        <div className="mt-3">
          <label className="lbl">Permanent system user token</label>
          <input
            className="inp font-mono text-[12px]"
            type="password"
            autoComplete="off"
            placeholder={
              accessTokenSaved
                ? 'Token saved — paste only to replace'
                : 'From Meta Business Manager → System users'
            }
            value={cloudToken}
            onChange={(e) => setCloudToken(e.target.value)}
          />
          <p className="text-[11px] text-muted mt-1">
            Stays on LonSa servers for this salon only. Never shown again after save. Meta bills your business account,
            not LonSa.
          </p>
        </div>

        {salonReady ? (
          <p className="text-[11.5px] text-emerald-800 mt-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2">
            WhatsApp is connected for this salon.{' '}
            {wabaSubscribed
              ? 'WABA inbound webhook is subscribed.'
              : wabaSubError
                ? `WABA webhook check: ${wabaSubError}`
                : 'Click Save to subscribe WABA inbound webhooks.'}
          </p>
        ) : loaded ? (
          <p className="text-[11.5px] text-amber-900 mt-4 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
            Add Phone Number ID, WABA ID, and access token, then save.
          </p>
        ) : null}

        {error ? <p className="text-[12px] text-red-600 mt-3">{error}</p> : null}

        <div className="flex justify-end gap-2 mt-5">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy || !loaded}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}

function CopyField({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div>
      <label className="lbl">{label}</label>
      <div className="flex gap-2">
        <input className="inp flex-1 text-[12.5px]" readOnly value={value} onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="btn-ghost !h-10 !px-3 shrink-0"
          disabled={!value}
          onClick={() => copyText(value)}
          title="Copy"
        >
          <Copy size={16} />
        </button>
      </div>
      <p className="text-[11px] text-muted mt-1">{hint}</p>
    </div>
  );
}