import { apiFetch } from '@/lib/api';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  KeyRound,
  Lock,
  PhoneCall,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { launchWhatsAppEmbeddedSignup } from './metaEmbeddedSignup';
import { EMPTY_WA_SALON_META, type WaSalonMetaIds } from './waOrgConfig';
import { WHATSAPP_WEBHOOK_CALLBACK_URL } from './waWebhookDisplayUrl';

type EmbeddedSignupPublicConfig = {
  enabled: boolean;
  appId: string;
  configId: string;
  apiVersion: string;
  missingEnv: string[];
};

type OnboardingSteps = {
  tokenExchanged?: boolean;
  wabaResolved?: boolean;
  phoneResolved?: boolean;
  systemUserAssigned?: { ok?: boolean; skipped?: boolean; error?: string };
  phoneRegistration?: { ok?: boolean; skipped?: boolean; alreadyRegistered?: boolean; error?: string };
  webhookSubscribed?: boolean;
};

type ServerIntegration = {
  org: WaSalonMetaIds & {
    businessId?: string;
    displayPhoneNumber?: string;
    verifiedName?: string;
    qualityRating?: string;
    codeVerificationStatus?: string;
    connectionMode?: string;
    connectedAt?: string;
    endpointUrl?: string;
    verifyToken?: string;
  };
  orgSlug: string;
  orgName: string;
  embeddedSignup?: EmbeddedSignupPublicConfig;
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
  steps?: OnboardingSteps;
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
  const [displayPhone, setDisplayPhone] = useState('');
  const [verifiedName, setVerifiedName] = useState('');
  const [codeVerificationStatus, setCodeVerificationStatus] = useState('');
  const [connectionMode, setConnectionMode] = useState('');
  const [embeddedCfg, setEmbeddedCfg] = useState<EmbeddedSignupPublicConfig | null>(null);

  const [busy, setBusy] = useState(false);
  const [regBusy, setRegBusy] = useState(false);
  const [regPin, setRegPin] = useState('');
  const [regNotice, setRegNotice] = useState<string | null>(null);
  const [esBusy, setEsBusy] = useState(false);
  const [esStatusText, setEsStatusText] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [stepsResult, setStepsResult] = useState<OnboardingSteps | null>(null);
  const [showManual, setShowManual] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [webhookVerify, setWebhookVerify] = useState('');
  const [accessTokenSaved, setAccessTokenSaved] = useState(false);
  const [cloudToken, setCloudToken] = useState('');
  const [salonReady, setSalonReady] = useState(false);
  const [wabaSubscribed, setWabaSubscribed] = useState(false);
  const [wabaSubError, setWabaSubError] = useState<string | null>(null);

  function applyServerState(json: ServerIntegration) {
    setCfg({
      phoneNumberId: json.org.phoneNumberId?.trim() ?? '',
      wabaId: json.org.wabaId?.trim() ?? '',
    });
    setDisplayPhone(json.org.displayPhoneNumber?.trim() ?? '');
    setVerifiedName(json.org.verifiedName?.trim() ?? '');
    setCodeVerificationStatus(json.org.codeVerificationStatus?.trim() ?? '');
    setConnectionMode(json.org.connectionMode?.trim() ?? '');
    setEmbeddedCfg(json.embeddedSignup ?? null);
    setWebhookVerify(json.server?.webhookVerifyToken?.trim() ?? '');
    setAccessTokenSaved(Boolean(json.server?.accessTokenSaved));
    setSalonReady(Boolean(json.server?.salonReady ?? json.server?.configured));
    setWabaSubscribed(Boolean(json.server?.wabaWebhookSubscribed));
    setWabaSubError(json.subscribeResult?.error ?? json.server?.wabaWebhookError ?? null);
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await apiFetch('/whatsapp/integration');
      if (!res.ok || cancelled) {
        setLoaded(true);
        return;
      }
      const json = (await res.json()) as ServerIntegration;
      applyServerState(json);
      setLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [orgSlug]);

  async function startEmbeddedSignup() {
    if (!embeddedCfg?.enabled) return;
    setError(null);
    setStepsResult(null);
    setEsBusy(true);
    setEsStatusText('Opening Meta Embedded Signup window…');

    try {
      const signup = await launchWhatsAppEmbeddedSignup({
        appId: embeddedCfg.appId,
        configId: embeddedCfg.configId,
        apiVersion: embeddedCfg.apiVersion || 'v21.0',
      });

      setEsStatusText('Connecting WABA, encrypting access token & subscribing webhooks…');
      const res = await apiFetch('/whatsapp/embedded-signup/complete', {
        method: 'POST',
        body: JSON.stringify({
          code: signup.code,
          wabaId: signup.wabaId,
          phoneNumberId: signup.phoneNumberId,
          businessId: signup.businessId,
          event: signup.event,
          pin: pin.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as ServerIntegration & {
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json?.error?.message ?? 'Could not complete Meta Embedded Signup.');
      }

      applyServerState(json);
      setStepsResult(json.steps ?? null);
      setEsStatusText('WhatsApp Business Account connected!');
      onSaved?.();
    } catch (e) {
      setEsStatusText(null);
      setError(e instanceof Error ? e.message : 'Meta Embedded Signup failed.');
    } finally {
      setEsBusy(false);
    }
  }

  async function disconnectWaba() {
    setBusy(true);
    setError(null);
    setStepsResult(null);
    setEsStatusText(null);
    try {
      const res = await apiFetch('/whatsapp/integration', { method: 'DELETE' });
      const json = (await res.json().catch(() => ({}))) as ServerIntegration & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json?.error?.message ?? 'Could not disconnect WhatsApp.');
        return;
      }
      setCloudToken('');
      applyServerState(json);
      onSaved?.();
    } finally {
      setBusy(false);
    }
  }

  async function registerNumberNow() {
    if (!/^\d{6}$/.test(regPin.trim())) {
      setError('Enter a 6-digit PIN (e.g. 123456) to register this Cloud API phone number.');
      return;
    }
    setRegBusy(true);
    setError(null);
    setRegNotice(null);
    try {
      const res = await apiFetch('/whatsapp/register-phone', {
        method: 'POST',
        body: JSON.stringify({ pin: regPin.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as ServerIntegration & {
        registration?: { alreadyRegistered?: boolean };
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(json?.error?.message ?? 'Could not register phone number with Meta.');
        return;
      }
      applyServerState(json);
      setRegPin('');
      setRegNotice(
        json.registration?.alreadyRegistered
          ? 'Phone number is already registered on Meta Cloud API.'
          : 'Phone number registered on Meta Cloud API — ready to send!',
      );
      onSaved?.();
    } finally {
      setRegBusy(false);
    }
  }

  async function submitManual(e: FormEvent) {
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
    applyServerState(json);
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
  const anyBusy = busy || esBusy || regBusy;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm">
      <div className="card w-full max-w-2xl p-6 shadow-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-[20px] font-extrabold text-ink">
              {salonReady ? 'WhatsApp Business Connected' : 'Connect WhatsApp'}
            </h3>
            <p className="text-[12.5px] text-muted mt-0.5">{salonTitle}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {salonReady ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/20 dark:border-emerald-900/50 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 size={18} className="text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-bold text-ink">
                      {displayPhone || 'WhatsApp Number Connected'}
                    </span>
                    {verifiedName ? (
                      <span className="chip-status !text-[11px] bg-white/80 dark:bg-white/10">
                        {verifiedName}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11.5px] text-muted mt-1">
                    Mode:{' '}
                    <span className="font-medium text-ink">
                      {connectionMode === 'embedded_signup' ? 'Meta Embedded Signup' : 'Cloud API Credentials'}
                    </span>{' '}
                    &middot; WABA: <span className="font-mono">{cfg.wabaId || 'Not set'}</span> &middot; Phone ID:{' '}
                    <span className="font-mono">{cfg.phoneNumberId || 'Not set'}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="btn-ghost !h-8 !px-2.5 text-xs text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30 gap-1.5"
                disabled={anyBusy}
                onClick={() => void disconnectWaba()}
              >
                <Unplug size={13} /> Disconnect
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-white/10 border border-line px-2.5 py-0.5 text-ink">
                <ShieldCheck size={12} className="text-emerald-600" />
                {wabaSubscribed ? 'WABA inbound webhook subscribed' : wabaSubError ? `Webhook: ${wabaSubError}` : 'Webhook pending'}
              </span>
              {codeVerificationStatus ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-white/10 border border-line px-2.5 py-0.5 text-ink">
                  OTP Status: {codeVerificationStatus}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 dark:bg-white/10 border border-line px-2.5 py-0.5 text-muted">
                <Lock size={11} /> Token encrypted (AES-256-GCM)
              </span>
            </div>

            <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-900/40 flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="text-[11.5px] text-secondary flex-1">
                New Cloud API number showing <strong className="text-ink">Not registered</strong>? Register it with a 6-digit PIN:
              </div>
              <div className="flex items-center gap-2">
                <input
                  className="inp !h-8 w-28 font-mono text-xs"
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="6-digit PIN"
                  value={regPin}
                  onChange={(e) => setRegPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
                <button
                  type="button"
                  className="btn-primary !h-8 !px-3 text-xs shrink-0"
                  disabled={anyBusy}
                  onClick={() => void registerNumberNow()}
                >
                  {regBusy ? 'Registering…' : 'Register number'}
                </button>
              </div>
            </div>
            {regNotice ? <p className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">{regNotice}</p> : null}
          </div>
        ) : null}

        <div className="mt-4 rounded-2xl border border-line bg-bg-glass p-4 sm:p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                <PhoneCall size={12} /> Meta Tech Provider &middot; Embedded Signup
              </div>
              <h4 className="mt-2 text-[15px] font-bold text-ink">
                {salonReady ? 'Reconnect or switch WhatsApp Business number' : 'Connect your own WhatsApp Business Account'}
              </h4>
              <p className="mt-1 text-[12.5px] text-secondary leading-relaxed">
                Authorize through Meta&apos;s official login popup. Lonsa never asks for or stores your Facebook
                password &mdash; your salon keeps its own WABA, phone number, and direct Meta billing.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11.5px]">
            <div className="rounded-xl border border-line bg-white/60 dark:bg-white/5 px-3 py-2">
              <div className="font-semibold text-ink">1. Continue with Facebook</div>
              <div className="text-muted mt-0.5">Select Meta Business &amp; WABA</div>
            </div>
            <div className="rounded-xl border border-line bg-white/60 dark:bg-white/5 px-3 py-2">
              <div className="font-semibold text-ink">2. Verify Salon Number</div>
              <div className="text-muted mt-0.5">SMS / Voice OTP inside Meta</div>
            </div>
            <div className="rounded-xl border border-line bg-white/60 dark:bg-white/5 px-3 py-2">
              <div className="font-semibold text-ink">3. Auto-Connect Lonsa</div>
              <div className="text-muted mt-0.5">Encrypted token + webhooks</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
            <div className="sm:w-48">
              <label className="lbl">6-digit PIN (optional)</label>
              <input
                className="inp font-mono text-[12.5px]"
                maxLength={6}
                inputMode="numeric"
                placeholder="For new Cloud numbers"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>

            <button
              type="button"
              disabled={!loaded || !embeddedCfg?.enabled || anyBusy}
              onClick={() => void startEmbeddedSignup()}
              className="btn-primary !h-10 px-5 gap-2.5 text-[13.5px] font-semibold flex-1 sm:flex-initial justify-center"
            >
              <FacebookMark />
              {esBusy
                ? 'Connecting…'
                : salonReady
                  ? 'Reconnect with Facebook'
                  : 'Continue with Facebook'}
            </button>
          </div>

          {loaded && embeddedCfg && !embeddedCfg.enabled ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 dark:bg-amber-950/20 dark:border-amber-900/50 px-3.5 py-2.5 text-[11.5px] text-amber-950 dark:text-amber-200 leading-relaxed">
              <strong>Server Embedded Signup configuration incomplete:</strong> Add{' '}
              <span className="font-mono">{embeddedCfg.missingEnv.join(', ')}</span> in your backend environment (from{' '}
              <em>Meta Developer Dashboard &rarr; Facebook Login for Business &rarr; Configurations</em>). You can use{' '}
              <strong>Manual setup (advanced)</strong> below in the meantime.
            </div>
          ) : null}

          {esStatusText ? (
            <p className="text-[12px] font-medium text-primary">{esStatusText}</p>
          ) : null}

          {stepsResult ? (
            <div className="rounded-xl border border-line bg-white/70 dark:bg-white/5 px-3.5 py-2.5 text-[11.5px] space-y-1 text-secondary">
              <div>
                <strong className="text-ink">Onboarding Summary:</strong>{' '}
                OAuth code exchanged &rarr; WABA resolved &rarr; Token encrypted &amp; saved &rarr; Webhook{' '}
                {stepsResult.webhookSubscribed ? 'subscribed' : 'pending'}.
              </div>
              {stepsResult.phoneRegistration && !stepsResult.phoneRegistration.skipped ? (
                <div>
                  Phone registration:{' '}
                  {stepsResult.phoneRegistration.ok
                    ? stepsResult.phoneRegistration.alreadyRegistered
                      ? 'Already registered'
                      : 'Registered cleanly'
                    : stepsResult.phoneRegistration.error ?? 'Skipped'}
                </div>
              ) : null}
            </div>
          ) : null}

          <p className="text-[11px] text-muted flex flex-wrap items-center gap-1.5">
            <Lock size={11} /> Credentials stay isolated per salon and encrypted via AES-256-GCM. See{' '}
            <Link to="/privacy-policy" className="underline underline-offset-2 text-primary" onClick={onClose}>
              LonSa Privacy Policy
            </Link>
            .
          </p>
        </div>

        <div className="mt-4 border border-line rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-left text-[12.5px] font-semibold text-ink bg-bg-glass hover:opacity-90"
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound size={14} className="text-muted" />
              Manual setup &amp; Meta App Webhook URL (Advanced / Testing)
            </span>
            {showManual ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showManual ? (
            <form onSubmit={(e) => void submitManual(e)} className="p-4 space-y-4 border-t border-line">
              <div className="space-y-3">
                <CopyField
                  label="Webhook callback URL (set once in your LonSa Meta App)"
                  value={WHATSAPP_WEBHOOK_CALLBACK_URL}
                  hint="Paste into Meta App → WhatsApp → Configuration → Callback URL."
                />
                {webhookVerify ? (
                  <CopyField
                    label="Webhook verify token"
                    value={webhookVerify}
                    hint="Paste into Meta App → WhatsApp → Configuration → Verify token."
                  />
                ) : loaded ? (
                  <p className="text-[11.5px] text-muted rounded-xl border border-line bg-bg-glass px-3 py-2">
                    Webhook verify token is managed by LonSa (<span className="font-mono">WHATSAPP_WEBHOOK_VERIFY_TOKEN</span>).
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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

              <div>
                <label className="lbl">Permanent / Test Access Token</label>
                <input
                  className="inp font-mono text-[12px]"
                  type="password"
                  autoComplete="off"
                  placeholder={
                    accessTokenSaved
                      ? 'Encrypted token saved — paste only to replace'
                      : 'From Meta Business Manager → System users'
                  }
                  value={cloudToken}
                  onChange={(e) => setCloudToken(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2">
                <button type="submit" className="btn-ghost" disabled={anyBusy || !loaded}>
                  {busy ? 'Saving…' : 'Save manual credentials'}
                </button>
              </div>
            </form>
          ) : null}
        </div>

        {error ? (
          <p className="text-[12px] text-red-600 mt-3 rounded-xl border border-red-200 bg-red-50/80 dark:bg-red-950/30 dark:border-red-900/50 px-3 py-2">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 mt-5">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={anyBusy}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function FacebookMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M22.675 0h-21.35C.595 0 0 .593 0 1.326v21.348C0 23.407.595 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.326V1.326C24 .593 23.405 0 22.675 0z" />
    </svg>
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
