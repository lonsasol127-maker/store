import { buildCoreSalonTemplates, extractTemplateVarIndices } from '../config/whatsappTemplates.js';

function graphUrl(cfg, path) {
  return `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}${path}`;
}

function wabaUrl(cfg, path) {
  return `https://graph.facebook.com/${cfg.apiVersion}/${cfg.businessAccountId}${path}`;
}

function authHeaders(cfg) {
  return {
    Authorization: `Bearer ${cfg.token}`,
    'Content-Type': 'application/json',
  };
}

function metaError(json, fallback) {
  const msg =
    json?.error?.error_user_msg ||
    json?.error?.message ||
    fallback;
  const err = new Error(msg);
  err.details = json?.error;
  return err;
}

export async function sendTemplateMessage(cfg, toE164, template) {
  if (cfg.dryRun) {
    return {
      dryRun: true,
      messageId: `dry_${Date.now()}_${toE164}`,
      preview: {
        to: toE164,
        template: template.name,
        headerImageUrl: template.headerImageUrl || undefined,
        headerParams: template.headerParams,
        bodyParams: template.bodyParams,
      },
    };
  }

  const components = [];
  if (template.headerImageUrl) {
    components.push({
      type: 'header',
      parameters: [{ type: 'image', image: { link: String(template.headerImageUrl).trim() } }],
    });
  } else if (template.headerParams?.length) {
    components.push({
      type: 'header',
      parameters: template.headerParams.map((t) => ({ type: 'text', text: String(t).slice(0, 1024) })),
    });
  }
  if (template.bodyParams?.length) {
    components.push({
      type: 'body',
      parameters: template.bodyParams.map((t) => ({ type: 'text', text: String(t).slice(0, 1024) })),
    });
  }

  const body = {
    messaging_product: 'whatsapp',
    to: toE164,
    type: 'template',
    template: {
      name: template.name,
      language: { code: template.language || cfg.defaultLanguage },
      ...(components.length ? { components } : {}),
    },
  };

  const res = await fetch(graphUrl(cfg, '/messages'), {
    method: 'POST',
    headers: authHeaders(cfg),
    body: JSON.stringify(body),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `WhatsApp API ${res.status}`);
    err.status = res.status;
    throw err;
  }

  const messageId = json?.messages?.[0]?.id ?? null;
  return { dryRun: false, messageId, raw: json };
}

/** Free-form reply inside customer 24h window (session message). */
export async function sendTextMessage(cfg, toE164, body) {
  const text = String(body ?? '').trim().slice(0, 4096);
  if (!text) {
    const err = new Error('Empty message');
    err.status = 400;
    throw err;
  }

  if (cfg.dryRun) {
    return { dryRun: true, messageId: `dry_txt_${Date.now()}`, preview: { to: toE164, body: text } };
  }

  const res = await fetch(graphUrl(cfg, '/messages'), {
    method: 'POST',
    headers: authHeaders(cfg),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: toE164,
      type: 'text',
      text: { body: text },
    }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `WhatsApp API ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return { dryRun: false, messageId: json?.messages?.[0]?.id ?? null, raw: json };
}

/** Free-form image (+ optional caption) inside customer 24h window. */
export async function sendImageMessage(cfg, toE164, imageUrl, caption = '') {
  const link = String(imageUrl ?? '').trim();
  const cap = String(caption ?? '').trim().slice(0, 1024);
  if (!link) {
    return sendTextMessage(cfg, toE164, cap);
  }
  if (cfg.dryRun) {
    return { dryRun: true, messageId: `dry_img_${Date.now()}`, preview: { to: toE164, imageUrl: link, caption: cap } };
  }

  const res = await fetch(graphUrl(cfg, '/messages'), {
    method: 'POST',
    headers: authHeaders(cfg),
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: toE164,
      type: 'image',
      image: { link, ...(cap ? { caption: cap } : {}) },
    }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `WhatsApp API ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return { dryRun: false, messageId: json?.messages?.[0]?.id ?? null, raw: json };
}

export async function listMessageTemplates(cfg) {
  if (cfg.dryRun && !cfg.businessAccountId) {
    return {
      templates: buildCoreSalonTemplates().map((t) => ({
        id: `dry_${t.name}`,
        name: t.name,
        category: t.category,
        language: cfg.defaultLanguage || 'en',
        status: 'DRY_RUN',
        components: [{ type: 'BODY', text: t.body }],
      })),
      dryRun: true,
      hint: 'Save WhatsApp Business Account ID & token in WhatsApp setup to sync live Meta templates.',
    };
  }
  if (!cfg.businessAccountId) {
    return { templates: [], dryRun: cfg.dryRun, hint: 'Save WhatsApp Business Account ID in WhatsApp setup.' };
  }
  if (cfg.dryRun) {
    return {
      templates: buildCoreSalonTemplates().map((t) => ({
        id: `dry_${t.name}`,
        name: t.name,
        category: t.category,
        language: cfg.defaultLanguage || 'en',
        status: 'DRY_RUN',
        components: [{ type: 'BODY', text: t.body }],
      })),
      dryRun: true,
    };
  }

  const url = wabaUrl(
    cfg,
    '/message_templates?limit=100&fields=id,name,status,category,language,components,rejected_reason',
  );
  const res = await fetch(url, { headers: authHeaders(cfg) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, 'Could not load templates from Meta');
    err.status = res.status;
    throw err;
  }
  return { templates: json.data ?? [], dryRun: false };
}

function defaultExampleForIndex(idx) {
  const samples = [
    'Priya',
    '20% off salon services this week',
    'Tue, 2 Dec, 4:00 PM',
    'Glow Salon',
    'https://www.lonsa.in/s/your-salon',
  ];
  return samples[idx - 1] ?? `Sample ${idx}`;
}

/**
 * Create a WhatsApp message template on the salon's WABA via Meta Graph API.
 * Validates sequential {{1}}..{{N}} variables and provides Meta-required example values.
 */
export async function createMessageTemplate(cfg, payload) {
  const rawName = String(payload?.name ?? '').trim().toLowerCase();
  if (!/^[a-z0-9_]{1,512}$/.test(rawName)) {
    const err = new Error('Template name must use only lowercase letters, numbers, and underscores (e.g. salon_marketing).');
    err.status = 400;
    throw err;
  }

  const category = String(payload?.category ?? 'MARKETING').toUpperCase();
  if (!['MARKETING', 'UTILITY'].includes(category)) {
    const err = new Error('Template category must be MARKETING or UTILITY.');
    err.status = 400;
    throw err;
  }

  const language = String(payload?.language ?? cfg.defaultLanguage ?? 'en').trim() || 'en';
  const bodyText = String(payload?.body ?? '').trim();
  if (!bodyText) {
    const err = new Error('Template body text is required.');
    err.status = 400;
    throw err;
  }

  const indices = extractTemplateVarIndices(bodyText);
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] !== i + 1) {
      const err = new Error('Body variables must be numbered sequentially starting from {{1}} (e.g. {{1}}, {{2}}).');
      err.status = 400;
      throw err;
    }
  }

  const headerText = String(payload?.headerText ?? '').trim();
  const footerText = String(payload?.footerText ?? '').trim();
  const buttonText = String(payload?.buttonText ?? '').trim();
  const buttonUrl = String(payload?.buttonUrl ?? '').trim();

  const components = [];
  if (headerText) {
    const hIndices = extractTemplateVarIndices(headerText);
    const headerComp = { type: 'HEADER', format: 'TEXT', text: headerText.slice(0, 60) };
    if (hIndices.length) {
      headerComp.example = { header_text: [String(payload?.headerExample || 'Salon Offer')] };
    }
    components.push(headerComp);
  }

  const bodyComp = { type: 'BODY', text: bodyText.slice(0, 1024) };
  if (indices.length) {
    const providedExamples = Array.isArray(payload?.bodyExamples) ? payload.bodyExamples : [];
    const examples = indices.map((idx, pos) => {
      const val = String(providedExamples[pos] ?? '').trim();
      return val || defaultExampleForIndex(idx);
    });
    bodyComp.example = { body_text: [examples] };
  }
  components.push(bodyComp);

  if (footerText) {
    components.push({ type: 'FOOTER', text: footerText.slice(0, 60) });
  }

  if (buttonText && buttonUrl) {
    components.push({
      type: 'BUTTONS',
      buttons: [{ type: 'URL', text: buttonText.slice(0, 25), url: buttonUrl }],
    });
  }

  if (cfg.dryRun || !cfg.businessAccountId || !cfg.token) {
    return {
      ok: true,
      dryRun: true,
      id: `dry_${rawName}_${Date.now()}`,
      name: rawName,
      category,
      language,
      status: 'DRY_RUN',
      components,
    };
  }

  const res = await fetch(wabaUrl(cfg, '/message_templates'), {
    method: 'POST',
    headers: authHeaders(cfg),
    body: JSON.stringify({
      name: rawName,
      language,
      category,
      components,
    }),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `Could not create template (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return {
    ok: true,
    dryRun: false,
    id: json.id ?? null,
    name: rawName,
    category: json.category ?? category,
    language,
    status: json.status ?? 'PENDING',
    components,
  };
}

/** Delete a WhatsApp message template from the salon's WABA by name (and optional hsm_id). */
export async function deleteMessageTemplate(cfg, { name, hsmId } = {}) {
  const rawName = String(name ?? '').trim();
  if (!rawName) {
    const err = new Error('Template name is required to delete.');
    err.status = 400;
    throw err;
  }

  if (cfg.dryRun || !cfg.businessAccountId || !cfg.token) {
    return { ok: true, dryRun: true, name: rawName };
  }

  const params = new URLSearchParams({ name: rawName });
  if (hsmId) params.set('hsm_id', String(hsmId).trim());

  const res = await fetch(wabaUrl(cfg, `/message_templates?${params.toString()}`), {
    method: 'DELETE',
    headers: authHeaders(cfg),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `Could not delete template (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return { ok: true, dryRun: false, name: rawName, success: Boolean(json?.success ?? true) };
}

/** Subscribe the Meta App's webhook to a salon's WABA so inbound messages arrive. */
export async function subscribeWabaWebhook(cfg) {
  if (!cfg.businessAccountId || !cfg.token || cfg.dryRun) {
    return { ok: false, skipped: true, reason: 'missing_waba_or_dry_run' };
  }
  const res = await fetch(wabaUrl(cfg, '/subscribed_apps'), {
    method: 'POST',
    headers: authHeaders(cfg),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `Could not subscribe WABA (${res.status})`);
    return { ok: false, error: err.message };
  }
  return { ok: true, success: Boolean(json?.success ?? true) };
}

export async function getWabaWebhookSubscriptions(cfg) {
  if (!cfg.businessAccountId || !cfg.token || cfg.dryRun) {
    return { subscribed: false, apps: [], skipped: true };
  }
  const res = await fetch(wabaUrl(cfg, '/subscribed_apps'), {
    headers: authHeaders(cfg),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `Could not check WABA subscriptions (${res.status})`);
    return { subscribed: false, apps: [], error: err.message };
  }
  const apps = Array.isArray(json?.data) ? json.data : [];
  return { subscribed: apps.length > 0, apps };
}

function versionBase(apiVersion) {
  const ver = String(apiVersion || 'v21.0').trim() || 'v21.0';
  return `https://graph.facebook.com/${ver}`;
}

/** Exchange Meta Embedded Signup authorization code for a Business Integration access token. */
export async function exchangeEmbeddedSignupCode({ apiVersion, appId, appSecret, code }) {
  const params = new URLSearchParams({
    client_id: String(appId),
    client_secret: String(appSecret),
    code: String(code),
  });
  const res = await fetch(`${versionBase(apiVersion)}/oauth/access_token?${params.toString()}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.access_token) {
    const err = metaError(json, `Meta OAuth code exchange failed (${res.status})`);
    err.status = res.status >= 400 ? res.status : 502;
    throw err;
  }
  return {
    accessToken: String(json.access_token).trim(),
    tokenType: json.token_type ?? 'bearer',
  };
}

/** Fallback token inspection when WABA ID was not captured via postMessage. */
export async function inspectMetaAccessToken({ apiVersion, appId, appSecret, inputToken }) {
  const params = new URLSearchParams({
    input_token: String(inputToken),
    access_token: `${appId}|${appSecret}`,
  });
  const res = await fetch(`${versionBase(apiVersion)}/debug_token?${params.toString()}`);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { wabaIds: [], scopes: [] };
  }
  const granular = Array.isArray(json?.data?.granular_scopes) ? json.data.granular_scopes : [];
  const wabaIds = [];
  for (const g of granular) {
    if (
      (g.scope === 'whatsapp_business_management' || g.scope === 'whatsapp_business_messaging') &&
      Array.isArray(g.target_ids)
    ) {
      for (const tid of g.target_ids) {
        if (tid && !wabaIds.includes(String(tid))) wabaIds.push(String(tid));
      }
    }
  }
  return { wabaIds, scopes: json?.data?.scopes ?? [] };
}

/** List phone numbers under a WABA so LonSa displays the verified business phone number. */
export async function listWabaPhoneNumbers({ apiVersion, wabaId, token }) {
  if (!wabaId || !token) return [];
  const res = await fetch(
    `${versionBase(apiVersion)}/${encodeURIComponent(wabaId)}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,status`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return [];
  return Array.isArray(json?.data) ? json.data : [];
}

/** Fetch verified display phone number & business name for a connected Phone Number ID. */
export async function fetchPhoneNumberDetails({ apiVersion, phoneNumberId, token }) {
  if (!phoneNumberId || !token) return null;
  const res = await fetch(
    `${versionBase(apiVersion)}/${encodeURIComponent(phoneNumberId)}?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return null;
  return {
    id: json.id ? String(json.id) : String(phoneNumberId),
    displayPhoneNumber: json.display_phone_number ? String(json.display_phone_number) : '',
    verifiedName: json.verified_name ? String(json.verified_name) : '',
    qualityRating: json.quality_rating ? String(json.quality_rating) : '',
    codeVerificationStatus: json.code_verification_status ? String(json.code_verification_status) : '',
  };
}

/** Register a Cloud API phone number after Embedded Signup with its 6-digit two-step verification PIN. */
export async function registerPhoneNumber({ apiVersion, phoneNumberId, token, pin }) {
  if (!phoneNumberId || !token || !pin) {
    return { ok: false, skipped: true, reason: 'missing_pin_or_id' };
  }
  const res = await fetch(`${versionBase(apiVersion)}/${encodeURIComponent(phoneNumberId)}/register`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      pin: String(pin).trim(),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `Phone registration returned ${res.status}`);
    const lower = String(err.message ?? '').toLowerCase();
    const alreadyRegistered =
      lower.includes('already registered') || Number(json?.error?.code) === 133005;
    return { ok: alreadyRegistered, alreadyRegistered, error: err.message };
  }
  return { ok: true, success: Boolean(json?.success ?? true) };
}

/** Optionally assign Lonsa's Tech Provider system user to the onboarded salon WABA. */
export async function assignSystemUserToWaba({ apiVersion, wabaId, token, systemUserId }) {
  if (!wabaId || !token || !systemUserId) {
    return { ok: false, skipped: true, reason: 'no_system_user_configured' };
  }
  const params = new URLSearchParams({
    user: String(systemUserId).trim(),
    tasks: JSON.stringify(['MANAGE', 'DEVELOP']),
  });
  const res = await fetch(`${versionBase(apiVersion)}/${encodeURIComponent(wabaId)}/assigned_users?${params.toString()}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = metaError(json, `System user assignment failed (${res.status})`);
    return { ok: false, error: err.message };
  }
  return { ok: true, success: Boolean(json?.success ?? true) };
}
