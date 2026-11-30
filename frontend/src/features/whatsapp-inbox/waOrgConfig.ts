export type WaOrgMetaConfig = {
  phoneNumberId: string;
  wabaId: string;
  verifyToken: string;
  endpointUrl: string;
};

const DEFAULTS: WaOrgMetaConfig = {
  phoneNumberId: '',
  wabaId: '',
  verifyToken: 'lonsa_meta_verify_token',
  endpointUrl: '',
};

function cfgKey(orgSlug: string) {
  return `lonsa_wa_cfg_${orgSlug || 'default'}`;
}

export function loadWaOrgConfig(orgSlug: string): WaOrgMetaConfig {
  try {
    const raw = localStorage.getItem(cfgKey(orgSlug));
    if (raw) {
      const p = JSON.parse(raw) as Partial<WaOrgMetaConfig>;
      return { ...DEFAULTS, ...p };
    }
  } catch {
    /* ignore */
  }
  return { ...DEFAULTS };
}

export function saveWaOrgConfig(orgSlug: string, cfg: WaOrgMetaConfig) {
  localStorage.setItem(cfgKey(orgSlug), JSON.stringify(cfg));
}

export function mergeWaOrgConfig(orgSlug: string, patch: Partial<WaOrgMetaConfig>): WaOrgMetaConfig {
  const next = { ...loadWaOrgConfig(orgSlug), ...patch };
  saveWaOrgConfig(orgSlug, next);
  return next;
}