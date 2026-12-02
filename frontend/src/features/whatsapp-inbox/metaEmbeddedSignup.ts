export type EmbeddedSignupResult = {
  code: string;
  wabaId?: string;
  phoneNumberId?: string;
  businessId?: string;
  event?: string;
};

type FbLoginResponse = {
  authResponse?: {
    code?: string;
  };
  status?: string;
};

type FbSdk = {
  init: (opts: { appId: string; autoLogAppEvents?: boolean; xfbml?: boolean; version: string }) => void;
  login: (cb: (res: FbLoginResponse) => void, opts: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    FB?: FbSdk;
    fbAsyncInit?: () => void;
  }
}

let sdkLoadPromise: Promise<FbSdk> | null = null;
let initializedAppKey = '';

export function loadFacebookSdk(appId: string, apiVersion = 'v21.0'): Promise<FbSdk> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Facebook SDK can only load in a browser.'));
  }

  const key = `${appId}:${apiVersion}`;
  if (window.FB) {
    if (initializedAppKey !== key) {
      window.FB.init({
        appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: apiVersion,
      });
      initializedAppKey = key;
    }
    return Promise.resolve(window.FB);
  }

  if (sdkLoadPromise) {
    return sdkLoadPromise.then((fb) => {
      if (initializedAppKey !== key) {
        fb.init({ appId, autoLogAppEvents: true, xfbml: true, version: apiVersion });
        initializedAppKey = key;
      }
      return fb;
    });
  }

  sdkLoadPromise = new Promise<FbSdk>((resolve, reject) => {
    const prevInit = window.fbAsyncInit;
    window.fbAsyncInit = () => {
      if (typeof prevInit === 'function') prevInit();
      if (!window.FB) {
        reject(new Error('Facebook SDK loaded without window.FB.'));
        return;
      }
      window.FB.init({
        appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: apiVersion,
      });
      initializedAppKey = key;
      resolve(window.FB);
    };

    const existing = document.getElementById('facebook-jssdk') as HTMLScriptElement | null;
    if (existing) return;

    const script = document.createElement('script');
    script.id = 'facebook-jssdk';
    script.src = 'https://connect.facebook.net/en_US/sdk.js';
    script.async = true;
    script.defer = true;
    script.crossOrigin = 'anonymous';
    script.onerror = () => {
      sdkLoadPromise = null;
      reject(new Error('Could not load Meta Facebook SDK (check ad-blockers or network).'));
    };
    document.head.appendChild(script);
  });

  return sdkLoadPromise;
}

function parseMetaPostMessage(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') return raw as Record<string, unknown>;
  return null;
}

/**
 * Launch Meta's official WhatsApp Embedded Signup popup (`FB.login` + `WA_EMBEDDED_SIGNUP` session info).
 */
export async function launchWhatsAppEmbeddedSignup(opts: {
  appId: string;
  configId: string;
  apiVersion?: string;
}): Promise<EmbeddedSignupResult> {
  const fb = await loadFacebookSdk(opts.appId, opts.apiVersion || 'v21.0');

  return new Promise<EmbeddedSignupResult>((resolve, reject) => {
    let settled = false;
    let authCode: string | null = null;
    let sessionInfo: Omit<EmbeddedSignupResult, 'code'> = {};
    let graceTimer: number | null = null;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      if (graceTimer !== null) {
        window.clearTimeout(graceTimer);
        graceTimer = null;
      }
    };

    const finishSuccess = () => {
      if (settled || !authCode) return;
      settled = true;
      cleanup();
      resolve({
        code: authCode,
        ...sessionInfo,
      });
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.facebook.com' &&
        event.origin !== 'https://web.facebook.com'
      ) {
        return;
      }
      const data = parseMetaPostMessage(event.data);
      if (!data || data.type !== 'WA_EMBEDDED_SIGNUP') return;

      const evName = String(data.event ?? '');
      const payload =
        data.data && typeof data.data === 'object'
          ? (data.data as Record<string, unknown>)
          : {};

      if (
        evName === 'FINISH' ||
        evName === 'FINISH_ONLY_WABA' ||
        evName === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING'
      ) {
        sessionInfo = {
          wabaId: payload.waba_id ? String(payload.waba_id) : undefined,
          phoneNumberId: payload.phone_number_id ? String(payload.phone_number_id) : undefined,
          businessId: payload.business_id ? String(payload.business_id) : undefined,
          event: evName,
        };
        if (authCode) {
          finishSuccess();
        }
      } else if (evName === 'CANCEL') {
        const step = payload.current_step ? ` at "${String(payload.current_step)}"` : '';
        fail(`WhatsApp setup was cancelled${step}.`);
      } else if (evName === 'ERROR') {
        const msg = payload.error_message
          ? String(payload.error_message)
          : 'Meta Embedded Signup reported an error.';
        fail(msg);
      }
    };

    window.addEventListener('message', onMessage);

    try {
      fb.login(
        (response: FbLoginResponse) => {
          const code = response?.authResponse?.code?.trim();
          if (!code) {
            fail('Facebook authorization was cancelled or did not grant WhatsApp permissions.');
            return;
          }
          authCode = code;
          if (sessionInfo.wabaId || sessionInfo.phoneNumberId) {
            finishSuccess();
            return;
          }
          // Wait briefly in case WA_EMBEDDED_SIGNUP postMessage arrives right after callback;
          // backend can still resolve WABA via /debug_token fallback if omitted.
          graceTimer = window.setTimeout(() => {
            finishSuccess();
          }, 900);
        },
        {
          config_id: opts.configId,
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            setup: {},
            sessionInfoVersion: '3',
          },
        },
      );
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Could not open Facebook Embedded Signup popup.');
    }
  });
}
