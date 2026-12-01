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
