function graphUrl(cfg, path) {
  return `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}${path}`;
}

function authHeaders(cfg) {
  return {
    Authorization: `Bearer ${cfg.token}`,
    'Content-Type': 'application/json',
  };
}

export async function sendTemplateMessage(cfg, toE164, template) {
  if (cfg.dryRun) {
    return {
      dryRun: true,
      messageId: `dry_${Date.now()}_${toE164}`,
      preview: { to: toE164, template: template.name, bodyParams: template.bodyParams },
    };
  }

  const components = [];
  if (template.headerParams?.length) {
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
    const msg =
      json?.error?.message ??
      json?.error?.error_user_msg ??
      `WhatsApp API ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.details = json?.error;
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
    const err = new Error(json?.error?.message ?? `WhatsApp API ${res.status}`);
    err.status = res.status;
    err.details = json?.error;
    throw err;
  }
  return { dryRun: false, messageId: json?.messages?.[0]?.id ?? null, raw: json };
}

export async function listMessageTemplates(cfg) {
  if (!cfg.businessAccountId) {
    return { templates: [], hint: 'Save WhatsApp Business Account ID in WhatsApp setup.' };
  }
  if (cfg.dryRun) {
    return {
      templates: [
        { name: cfg.templates.appointmentReminder, category: 'UTILITY', status: 'DRY_RUN' },
        { name: cfg.templates.marketing, category: 'MARKETING', status: 'DRY_RUN' },
      ],
      dryRun: true,
    };
  }

  const url = `https://graph.facebook.com/${cfg.apiVersion}/${cfg.businessAccountId}/message_templates?limit=100&fields=name,status,category,language`;
  const res = await fetch(url, { headers: authHeaders(cfg) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.error?.message ?? 'Could not load templates');
    err.status = res.status;
    throw err;
  }
  return { templates: json.data ?? [] };
}