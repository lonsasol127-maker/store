import { apiFetch } from '@/lib/api';
import { resolveApiBase } from '@lon-crm/shared';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { loadWaOrgConfig, mergeWaOrgConfig, type WaOrgMetaConfig } from './waOrgConfig';

type ServerIntegration = {
  org: WaOrgMetaConfig;
  orgSlug: string;
  orgName: string;
  server: {
    configured: boolean;
    dryRun: boolean;
    globalPhoneNumberIdSet: boolean;
    globalVerifyTokenSet: boolean;
  };
  webhookPath: string;
};

type Props = {
  orgSlug: string;
  orgName: string;
  salonLabel: string;
  onClose: () => void;
  onSaved?: () => void;
};

export function WhatsAppMetaSetupModal({ orgSlug, orgName, salonLabel, onClose, onSaved }: Props) {
  const [cfg, setCfg] = useState<WaOrgMetaConfig>(() => loadWaOrgConfig(orgSlug));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [server, setServer] = useState<ServerIntegration['server'] | null>(null);

  const webhookUrl = useMemo(() => {
    const base = resolveApiBase({
      apiUrlFromEnv: import.meta.env.VITE_API_URL,
      isDev: import.meta.env.DEV,
      browserOrigin: typeof window !== 'undefined' ? window.location.origin : undefined,
    });
    return `${base.replace(/\/$/, '')}/api/v1/public/whatsapp/webhook`;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await apiFetch('/whatsapp/integration');
      if (!res.ok || cancelled) return;
      const json = (await res.json()) as ServerIntegration;
      setServer(json.server);
      const merged: WaOrgMetaConfig = {
        phoneNumberId: json.org.phoneNumberId || loadWaOrgConfig(orgSlug).phoneNumberId,
        wabaId: json.org.wabaId || loadWaOrgConfig(orgSlug).wabaId,
        verifyToken: json.org.verifyToken || loadWaOrgConfig(orgSlug).verifyToken,
        endpointUrl: json.org.endpointUrl || loadWaOrgConfig(orgSlug).endpointUrl,
      };
      setCfg(merged);
      mergeWaOrgConfig(orgSlug, merged);
    })();
    return () => {
      cancelled = true;
    };
  }, [orgSlug]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    mergeWaOrgConfig(orgSlug, cfg);
    const res = await apiFetch('/whatsapp/integration', {
      method: 'PATCH',
      body: JSON.stringify(cfg),
    });
    setBusy(false);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.error?.message ?? 'Could not save — check permissions and try again.');
      return;
    }
    onSaved?.();
    onClose();
  }

  const tokenHint =
    server?.configured && !server.dryRun
      ? 'Server token is configured — this salon can send on WhatsApp.'
      : server?.configured && server.dryRun
        ? 'Server is in dry run (logs only). Set WHATSAPP_DRY_RUN=false on the API host to deliver.'
        : 'Set WHATSAPP_CLOUD_TOKEN and WHATSAPP_PHONE_NUMBER_ID on the API server (.env).';

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm">
      <form onSubmit={(e) => void submit(e)} className="card w-full max-w-xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-[20px] font-extrabold text-ink">Meta WhatsApp Cloud API</h3>
            <p className="text-[12.5px] text-muted mt-0.5">
              Connect your Meta account · {salonLabel || orgName} ({orgSlug})
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <h4 className="mt-4 text-[13px] font-semibold text-emerald-700">
          Live Meta Cloud API
        </h4>

        <div className="grid grid-cols-2 gap-3.5 mt-4">
          <div>
            <label className="lbl">Phone Number ID</label>
            <input
              className="inp"
              placeholder="e.g. 1048291038471"
              value={cfg.phoneNumberId}
              onChange={(e) => setCfg((c) => ({ ...c, phoneNumberId: e.target.value }))}
            />
          </div>
          <div>
            <label className="lbl">WhatsApp Business Account ID</label>
            <input
              className="inp"
              placeholder="e.g. 2918374650192"
              value={cfg.wabaId}
              onChange={(e) => setCfg((c) => ({ ...c, wabaId: e.target.value }))}
            />
          </div>
          <div className="col-span-2">
            <label className="lbl">Webhook Verify Token</label>
            <input
              className="inp"
              value={cfg.verifyToken}
              onChange={(e) => setCfg((c) => ({ ...c, verifyToken: e.target.value }))}
            />
            <p className="text-[11px] text-muted mt-1">
              Use the same string in Meta → Webhook → Verify token. LonSa API env should match (
              <code className="text-[10px]">WHATSAPP_WEBHOOK_VERIFY_TOKEN</code>).
            </p>
          </div>
          <div className="col-span-2">
            <label className="lbl">Meta webhook callback URL</label>
            <input className="inp text-muted" readOnly value={webhookUrl} onFocus={(e) => e.target.select()} />
          </div>
          <div className="col-span-2">
            <label className="lbl">Optional custom send bridge (advanced)</label>
            <input
              className="inp"
              placeholder="Leave empty — LonSa API sends via Cloud API by default"
              value={cfg.endpointUrl}
              onChange={(e) => setCfg((c) => ({ ...c, endpointUrl: e.target.value }))}
            />
          </div>
        </div>

        <div className="ai-insight mt-4 text-[12px] text-secondary leading-relaxed">
          <b className="text-ink">You own the Meta Business account.</b> LonSa wires sending, inbox, and webhooks —
          access tokens never appear in the browser. {tokenHint} Inbox rows live in Supabase (
          <b className="text-ink">whatsapp_inbox_*</b>, tenant <b className="text-ink">{orgSlug}</b>).
        </div>

        {error ? <p className="text-[12px] text-red-600 mt-3">{error}</p> : null}

        <div className="flex justify-end gap-2 mt-5">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}