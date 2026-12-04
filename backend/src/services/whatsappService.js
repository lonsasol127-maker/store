import { resolvePublicWebhookCallbackUrl } from '@lon-crm/shared';
import { getEmbeddedSignupPublicConfig, getWhatsAppConfig } from '../config/whatsapp.js';
import { getOrgWhatsAppRuntime, isOrgWhatsAppConfigured } from '../config/whatsappOrg.js';
import { buildCoreSalonTemplates, extractTemplateVarIndices } from '../config/whatsappTemplates.js';
import { toWhatsAppE164 } from '../lib/phoneE164.js';
import { buildSalonGuestUrl } from '../lib/salonGuestUrl.js';
import { encryptSecret } from '../lib/secretBox.js';
import * as whatsappCloudClient from '../lib/whatsappCloudClient.js';
import * as whatsappMessageModel from '../models/whatsappMessageModel.js';
import * as crmModel from '../models/crmModel.js';
import { getOrganizationRow } from '../models/crmModel.js';

function mapDeliveryStatus(providerStatus) {
  const s = String(providerStatus ?? '').toLowerCase();
  if (s === 'sent') return 'SENT';
  if (s === 'delivered') return 'DELIVERED';
  if (s === 'read') return 'READ';
  if (s === 'failed') return 'FAILED';
  return 'SENT';
}

export async function getIntegrationStatus(orgId) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  return {
    configured: await isOrgWhatsAppConfigured(orgId),
    dryRun: cfg.dryRun,
    phoneNumberId: cfg.phoneNumberId ? `${cfg.phoneNumberId.slice(0, 4)}…` : null,
    defaultLanguage: cfg.defaultLanguage,
    templates: cfg.templates,
    requirementsDoc: 'docs/WHATSAPP_SETUP.md',
  };
}

export async function getOrgWhatsAppDashboard(orgId) {
  const status = await getIntegrationStatus(orgId);
  let logs = [];
  try {
    logs = await whatsappMessageModel.listRecentMessageLogs(orgId, 30);
  } catch {
    logs = [];
  }
  const campaigns = await crmModel.listCampaigns(orgId);
  const schemaReady = await whatsappMessageModel.isWhatsappLogTableReady();

  let salonMeta = {
    salonMetaConfigured: false,
    salonPhoneNumberId: null,
    salonWabaId: null,
    orgSlug: null,
  };
  try {
    const org = await getOrganizationRow(orgId);
    const s = org?.settings?.whatsapp;
    if (s && typeof s === 'object') {
      const pid = String(s.phoneNumberId ?? '').trim();
      const waba = String(s.wabaId ?? '').trim();
      const tokenSaved = Boolean(String(s.cloudToken ?? '').trim());
      salonMeta = {
        salonMetaConfigured: Boolean(pid && tokenSaved),
        salonPhoneNumberId: pid ? `${pid.slice(0, 4)}…${pid.slice(-4)}` : null,
        salonWabaId: waba ? `${waba.slice(0, 4)}…` : null,
        salonDisplayPhoneNumber: String(s.displayPhoneNumber ?? '').trim() || null,
        salonVerifiedName: String(s.verifiedName ?? '').trim() || null,
        salonQualityRating: String(s.qualityRating ?? '').trim() || null,
        salonConnectionMode: String(s.connectionMode ?? '').trim() || null,
        orgSlug: org?.slug ?? null,
        accessTokenSaved: tokenSaved,
      };
    }
  } catch {
    /* optional */
  }

  return {
    ...status,
    ...salonMeta,
    migrationHint: schemaReady ? undefined : '022',
    recentMessages: logs.map((r) => ({
      id: r.id,
      to: r.recipient_e164,
      name: r.recipient_name,
      template: r.template_name,
      category: r.category,
      status: r.status,
      error: r.error_message,
      at: r.created_at,
    })),
    campaigns: campaigns.filter((c) => c.channel === 'WhatsApp'),
  };
}

async function orgContextStrings(orgId) {
  const org = await getOrganizationRow(orgId);
  const salonName = org?.name ?? 'Your Salon';
  const guestUrl = buildSalonGuestUrl(org?.slug ?? '');
  return { salonName, guestUrl, org };
}

export async function listTemplates(orgId) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const { salonName, guestUrl } = await orgContextStrings(orgId);
  const res = await whatsappCloudClient.listMessageTemplates(cfg);
  return {
    templates: res.templates ?? [],
    assigned: cfg.templates,
    dryRun: res.dryRun ?? cfg.dryRun,
    wabaConfigured: Boolean(cfg.businessAccountId),
    hint: res.hint,
    coreDefinitions: buildCoreSalonTemplates({ salonName, guestUrl }),
  };
}

export async function createTemplate(orgId, payload) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const { salonName, guestUrl } = await orgContextStrings(orgId);

  if (payload?.preset === 'salon_bundle') {
    const core = buildCoreSalonTemplates({ salonName, guestUrl });
    const existingRes = await whatsappCloudClient.listMessageTemplates(cfg).catch(() => ({ templates: [] }));
    const existingNames = new Set((existingRes.templates ?? []).map((t) => String(t.name ?? '').toLowerCase()));
    const onlyNames = Array.isArray(payload?.names)
      ? new Set(payload.names.map((n) => String(n).toLowerCase()))
      : null;

    const created = [];
    const skipped = [];
    const errors = [];

    const templatePatch = {};
    for (const tpl of core) {
      if (onlyNames && !onlyNames.has(tpl.name)) continue;

      const existingMatch =
        [tpl.name, `${tpl.name}_v2`, `${tpl.name}_v3`, `${tpl.name}_salon`].find((n) =>
          existingNames.has(n),
        ) ?? null;

      if (!cfg.dryRun && existingMatch) {
        skipped.push(existingMatch);
        templatePatch[tpl.key] = existingMatch;
        continue;
      }

      const candidates = [tpl.name, `${tpl.name}_v2`, `${tpl.name}_v3`, `${tpl.name}_salon`];
      let createdOk = false;
      let lastErr = null;

      for (const candidateName of candidates) {
        if (!cfg.dryRun && existingNames.has(candidateName)) continue;
        try {
          const res = await whatsappCloudClient.createMessageTemplate(cfg, {
            name: candidateName,
            category: tpl.category,
            language: payload?.language || cfg.defaultLanguage || 'en',
            body: tpl.body,
            bodyExamples: tpl.bodyExamples,
          });
          created.push(res);
          templatePatch[tpl.key] = res.name || candidateName;
          createdOk = true;
          break;
        } catch (e) {
          lastErr = e;
          const msg = String(e?.message ?? '').toLowerCase();
          const isDeleteLock =
            msg.includes('being deleted') ||
            msg.includes('already exists') ||
            msg.includes('rejected');
          if (!isDeleteLock) break;
        }
      }

      if (!createdOk && lastErr) {
        errors.push({ name: tpl.name, message: lastErr.message ?? 'Create failed' });
      }
    }

    if (Object.keys(templatePatch).length > 0) {
      await crmModel.mergeOrgWhatsappSettings(orgId, { templates: templatePatch }).catch(() => {});
    }

    return {
      ok: errors.length === 0,
      dryRun: cfg.dryRun,
      created,
      skipped,
      errors,
    };
  }

  return whatsappCloudClient.createMessageTemplate(cfg, payload);
}

export async function deleteTemplate(orgId, { name, hsmId } = {}) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  return whatsappCloudClient.deleteMessageTemplate(cfg, { name, hsmId });
}

export async function saveTemplateAssignments(orgId, body) {
  const patch = {};
  for (const key of ['appointmentConfirmed', 'appointmentReminder', 'marketing']) {
    if (body?.[key] !== undefined) {
      patch[key] = String(body[key] ?? '').trim();
    }
  }
  await crmModel.mergeOrgWhatsappSettings(orgId, { templates: patch });
  const cfg = await getOrgWhatsAppRuntime(orgId);
  return { templates: cfg.templates };
}

function inspectTemplateComponents(tpl) {
  const comps = Array.isArray(tpl?.components) ? tpl.components : [];
  const header = comps.find((c) => String(c.type ?? '').toUpperCase() === 'HEADER');
  const body = comps.find((c) => String(c.type ?? '').toUpperCase() === 'BODY');
  const headerFormat = header ? String(header.format ?? 'TEXT').toUpperCase() : 'NONE';
  const varIndices = extractTemplateVarIndices(body?.text ?? '');
  const headerVarIndices =
    headerFormat === 'TEXT' ? extractTemplateVarIndices(header?.text ?? '') : [];
  return {
    bodyParamCount: varIndices.length,
    headerFormat,
    headerParamCount: headerVarIndices.length,
    language: tpl?.language || null,
    bodyText: body?.text ?? '',
    metaStatus: tpl?.status ? String(tpl.status).toUpperCase() : null,
    rejectedReason: tpl?.rejected_reason || null,
  };
}

async function resolveTemplateShape(cfg, templateName, category) {
  const fallback = buildCoreSalonTemplates().find((t) => t.name === templateName);
  if (!cfg.dryRun && cfg.businessAccountId && cfg.token) {
    try {
      const res = await whatsappCloudClient.listMessageTemplates(cfg);
      const match = (res.templates ?? []).find(
        (t) => String(t.name ?? '') === String(templateName) && t.status === 'APPROVED',
      ) ?? (res.templates ?? []).find((t) => String(t.name ?? '') === String(templateName));
      if (match) return inspectTemplateComponents(match);
    } catch {
      /* fallback below */
    }
  }
  if (fallback) {
    return {
      bodyParamCount: extractTemplateVarIndices(fallback.body).length,
      headerFormat: 'NONE',
      headerParamCount: 0,
      language: null,
      bodyText: fallback.body,
      metaStatus: null,
      rejectedReason: null,
    };
  }
  return {
    bodyParamCount: templateName === 'hello_world' ? 0 : category === 'MARKETING' ? 2 : 5,
    headerFormat: 'NONE',
    headerParamCount: 0,
    language: null,
    bodyText: '',
    metaStatus: null,
    rejectedReason: null,
  };
}

function fitBodyParams({ bodyParamCount, customerName, offerText, salonName, guestUrl }) {
  const name = String(customerName ?? '').trim() || 'Guest';
  const offer = String(offerText ?? '').trim() || `Book your next visit at ${salonName}: ${guestUrl}`;
  if (bodyParamCount <= 0) return [];
  if (bodyParamCount === 1) return [offerText ? offer : name];
  if (bodyParamCount === 2) return [name, offer];
  if (bodyParamCount === 3) return [name, salonName, offer];
  const sampleWhen = formatIstAppointment(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
  const base = [name, 'Salon Appointment', sampleWhen, salonName, guestUrl];
  if (bodyParamCount <= base.length) return base.slice(0, bodyParamCount);
  const padded = [...base];
  while (padded.length < bodyParamCount) padded.push(offer);
  return padded;
}

function renderTemplateInboxBody(templateName, bodyParams = [], templateText = '') {
  const params = Array.isArray(bodyParams) ? bodyParams : [];
  if (templateText) {
    return templateText.replace(/\{\{(\d+)\}\}/g, (_m, n) => {
      const val = params[Number(n) - 1];
      return val !== undefined && String(val).trim() ? String(val) : `{{${n}}}`;
    });
  }
  const core = buildCoreSalonTemplates().find((t) => t.name === templateName);
  if (core?.body) {
    return core.body.replace(/\{\{(\d+)\}\}/g, (_m, n) => {
      const val = params[Number(n) - 1];
      return val !== undefined && String(val).trim() ? String(val) : `{{${n}}}`;
    });
  }
  return params.length ? `[${templateName}] ${params.join(' · ')}` : `[Template: ${templateName}]`;
}

/**
 * @param {string} orgId
 * @param {{ to: string, name?: string, templateName: string, category: string, language?: string, bodyParams?: string[], headerParams?: string[], headerImageUrl?: string, renderedBody?: string, appointmentId?: string, campaignId?: string }} opts
 */
export async function sendOneTemplate(orgId, opts) {
  const e164 = toWhatsAppE164(opts.to);
  if (!e164) {
    const err = new Error(`Invalid phone: ${opts.to}`);
    err.status = 400;
    throw err;
  }

  const cfg = await getOrgWhatsAppRuntime(orgId);
  const language = opts.language || cfg.defaultLanguage;
  const category = opts.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';

  const logRow = await whatsappMessageModel.insertMessageLog({
    orgId,
    campaignId: opts.campaignId,
    appointmentId: opts.appointmentId,
    recipientE164: e164,
    recipientName: opts.name,
    templateName: opts.templateName,
    category,
    status: 'QUEUED',
    payload: {
      bodyParams: opts.bodyParams,
      headerParams: opts.headerParams,
      headerImageUrl: opts.headerImageUrl,
    },
  });

  try {
    const result = await whatsappCloudClient.sendTemplateMessage(cfg, e164, {
      name: opts.templateName,
      language,
      bodyParams: opts.bodyParams,
      headerParams: opts.headerParams,
      headerImageUrl: opts.headerImageUrl,
    });

    const { getSupabaseAdmin } = await import('../lib/supabase.js');
    await getSupabaseAdmin()
      .from('whatsapp_message_log')
      .update({
        provider_message_id: result.messageId,
        status: 'SENT',
        error_message: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', logRow.id);

    try {
      const { recordOutboundTemplateMessage } = await import('./whatsappInboxService.js');
      await recordOutboundTemplateMessage(orgId, {
        to: e164,
        name: opts.name,
        templateName: opts.templateName,
        renderedBody:
          opts.renderedBody || renderTemplateInboxBody(opts.templateName, opts.bodyParams),
        providerMessageId: result.messageId,
      });
    } catch {
      /* never fail a send if inbox mirroring fails */
    }

    return { ok: true, dryRun: result.dryRun, messageId: result.messageId, logId: logRow.id };
  } catch (e) {
    const { getSupabaseAdmin } = await import('../lib/supabase.js');
    await getSupabaseAdmin()
      .from('whatsapp_message_log')
      .update({
        status: 'FAILED',
        error_message: e.message ?? 'Send failed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', logRow.id);
    throw e;
  }
}

export function parseBroadcastItems(payload) {
  const items = [];

  if (Array.isArray(payload?.items)) {
    for (const row of payload.items) {
      const phone = row.phone ?? row.mobile ?? row.whatsapp;
      const e164 = toWhatsAppE164(phone);
      if (!e164) continue;
      items.push({
        phone: e164,
        name: String(row.name ?? row.fullName ?? '').trim(),
        offer: String(row.param2 ?? row.offer ?? '').trim(),
        bodyParams: Array.isArray(row.bodyParams) ? row.bodyParams.map((p) => String(p)) : null,
      });
    }
    return items;
  }

  const records = payload?.records;
  if (!Array.isArray(records) || records.length < 2) return items;

  const headers = records[0].map((h) => String(h ?? '').trim().toLowerCase());
  const phoneIdx = headers.findIndex((h) => ['phone', 'mobile', 'whatsapp', 'number'].includes(h));
  const nameIdx = headers.findIndex((h) => ['name', 'full_name', 'fullname', 'customer'].includes(h));
  const offerIdx = headers.findIndex((h) => ['offer', 'message', 'param2', 'body'].includes(h));

  if (phoneIdx < 0) {
    const err = new Error('Excel/CSV must include a phone or mobile column.');
    err.status = 400;
    throw err;
  }

  for (let i = 1; i < records.length; i++) {
    const row = records[i];
    if (!Array.isArray(row)) continue;
    const phone = row[phoneIdx];
    const e164 = toWhatsAppE164(phone);
    if (!e164) continue;
    const name = nameIdx >= 0 ? String(row[nameIdx] ?? '').trim() : '';
    const offer = offerIdx >= 0 ? String(row[offerIdx] ?? '').trim() : '';
    items.push({ phone: e164, name, offer, bodyParams: null });
  }

  return items;
}

function personaliseCustomText(rawText, name, salonName, guestUrl) {
  const first = String(name ?? '').trim().split(/\s+/)[0] || 'there';
  return String(rawText ?? '')
    .replace(/\{name\}/gi, first)
    .replace(/\{branch\}|\{salon\}/gi, salonName)
    .replace(/\{link\}|\{url\}/gi, guestUrl)
    .trim();
}

async function sendOneCustomInboxMessage(orgId, { to, name, message, headerImageUrl }) {
  const e164 = toWhatsAppE164(to);
  if (!e164) {
    const err = new Error(`Invalid phone: ${to}`);
    err.status = 400;
    throw err;
  }
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const text = String(message ?? '').trim();
  if (!text && !headerImageUrl) {
    const err = new Error('Message text or attached photo is required.');
    err.status = 400;
    throw err;
  }
  const result = headerImageUrl
    ? await whatsappCloudClient.sendImageMessage(cfg, e164, headerImageUrl, text)
    : await whatsappCloudClient.sendTextMessage(cfg, e164, text);

  try {
    const { recordOutboundTemplateMessage } = await import('./whatsappInboxService.js');
    await recordOutboundTemplateMessage(orgId, {
      to: e164,
      name,
      templateName: headerImageUrl ? 'custom_photo' : 'custom_message',
      renderedBody: headerImageUrl ? `📷 ${text || 'Salon photo'}` : text,
      providerMessageId: result.messageId,
    });
  } catch {
    /* optional inbox mirror */
  }
  return { ok: true, dryRun: result.dryRun, messageId: result.messageId };
}

export async function broadcastTemplate(orgId, payload) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const mode = payload?.mode === 'custom' ? 'custom' : 'template';
  const category = payload?.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
  const templateName =
    String(payload?.templateName ?? '').trim() ||
    (category === 'MARKETING' ? cfg.templates.marketing : cfg.templates.appointmentReminder);
  const audience = String(payload?.audience ?? 'custom').trim();
  const headerImageUrl = String(payload?.headerImageUrl ?? '').trim() || undefined;

  const { salonName, guestUrl } = await orgContextStrings(orgId);
  const shape =
    mode === 'template'
      ? await resolveTemplateShape(cfg, templateName, category)
      : { bodyParamCount: 0, headerFormat: 'NONE', headerParamCount: 0, language: null, bodyText: '', metaStatus: null, rejectedReason: null };
  const language = payload?.language || shape.language || cfg.defaultLanguage;

  if (mode === 'template' && !cfg.dryRun && shape.metaStatus && shape.metaStatus !== 'APPROVED') {
    const reason = shape.rejectedReason ? ` (${shape.rejectedReason})` : '';
    const err = new Error(
      `Template "${templateName}" is ${shape.metaStatus} on Meta${reason}. Select an APPROVED template to send.`,
    );
    err.status = 400;
    throw err;
  }

  if (mode === 'template' && shape.headerFormat === 'IMAGE' && !headerImageUrl) {
    const err = new Error(`Template "${templateName}" has an IMAGE header in Meta. Attach a photo or paste a banner image URL to send.`);
    err.status = 400;
    throw err;
  }

  let items = parseBroadcastItems(payload);

  if (audience === 'all_customers' || audience === 'customers' || audience === 'vip') {
    const customers = await crmModel.listCustomers(orgId, {});
    const filtered =
      audience === 'vip'
        ? customers.filter((c) => Number(c.visits ?? 0) >= 3 || Number(c.spend ?? 0) >= 5000)
        : customers;
    for (const c of filtered) {
      const e164 = toWhatsAppE164(c.phone);
      if (!e164) continue;
      items.push({
        phone: e164,
        name: c.full_name,
        offer: String(payload?.offerText ?? '').trim(),
        bodyParams: null,
      });
    }
  }

  if (audience === 'inbox') {
    const { listThreads } = await import('../models/whatsappInboxModel.js');
    const threads = (await listThreads(orgId).catch(() => [])) ?? [];
    for (const th of threads) {
      const e164 = toWhatsAppE164(th.waId || th.phone);
      if (!e164) continue;
      items.push({
        phone: e164,
        name: th.contactName || th.phone || 'Guest',
        offer: String(payload?.offerText ?? '').trim(),
        bodyParams: null,
      });
    }
  }

  if (audience === 'lapsed') {
    const lapsed = await crmModel.listLapsedCustomers(orgId, Number(payload?.lapsedDays) || 60);
    for (const c of lapsed) {
      const e164 = toWhatsAppE164(c.phone);
      if (!e164) continue;
      items.push({
        phone: e164,
        name: c.full_name,
        offer: String(payload?.offerText ?? '').trim() || `We miss you at ${salonName}! Book your slot: ${guestUrl}`,
        bodyParams: null,
      });
    }
  }

  // de-dupe phones
  const seen = new Set();
  items = items.filter((it) => {
    if (seen.has(it.phone)) return false;
    seen.add(it.phone);
    return true;
  });

  if (!items.length) {
    const err = new Error('No valid phone numbers in audience.');
    err.status = 400;
    throw err;
  }

  const campaign = await crmModel.insertCampaign({
    org_id: orgId,
    channel: 'WhatsApp',
    audience: audience === 'excel' ? 'Excel upload' : audience.replace(/_/g, ' '),
    status: 'SCHEDULED',
    reach: items.length,
    template_name: mode === 'custom' ? 'custom_24h_inbox' : templateName,
    message_category: category,
    meta: { language, salonName, mode },
  });

  const results = { sent: 0, failed: 0, dryRun: cfg.dryRun, errors: [] };

  for (const it of items) {
    try {
      if (mode === 'custom') {
        const msg = personaliseCustomText(it.offer || payload?.offerText, it.name, salonName, guestUrl);
        await sendOneCustomInboxMessage(orgId, {
          to: it.phone,
          name: it.name,
          message: msg,
          headerImageUrl,
        });
      } else {
        const rawOffer = it.offer || payload?.offerText;
        const cleanOffer = rawOffer
          ? personaliseCustomText(rawOffer, it.name || 'Guest', salonName, guestUrl)
          : '';
        const bodyParams = it.bodyParams?.length
          ? it.bodyParams
          : fitBodyParams({
              bodyParamCount: shape.bodyParamCount,
              customerName: it.name,
              offerText: cleanOffer,
              salonName,
              guestUrl,
            });
        const headerParams =
          shape.headerFormat === 'TEXT' && shape.headerParamCount > 0
            ? Array.from({ length: shape.headerParamCount }, (_, idx) => (idx === 0 ? salonName : it.name || 'Guest'))
            : undefined;
        await sendOneTemplate(orgId, {
          to: it.phone,
          name: it.name,
          templateName,
          category,
          language,
          bodyParams,
          headerParams,
          headerImageUrl,
          renderedBody: renderTemplateInboxBody(templateName, bodyParams, shape.bodyText),
          campaignId: campaign.id,
        });
      }
      results.sent += 1;
    } catch (e) {
      results.failed += 1;
      results.errors.push({ phone: it.phone, message: e.message ?? 'Failed' });
    }
  }

  await crmModel.updateCampaign(campaign.id, {
    status: results.failed === items.length ? 'CANCELLED' : 'SENT',
    sent_label: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    reach: results.sent,
    meta: { ...campaign.meta, failed: results.failed, errors: results.errors.slice(0, 20) },
  });

  return { campaignId: campaign.id, ...results, total: items.length };
}

export async function sendTestMessage(
  orgId,
  { phone, customerName, name: altName, mode = 'template', templateName, category, language, bodyParams, headerImageUrl, offerText } = {},
) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const { salonName, guestUrl } = await orgContextStrings(orgId);
  const rawContactName = String(customerName ?? altName ?? '').trim();
  const displayName = rawContactName || 'Test Guest';
  const logName = rawContactName || 'Test';

  if (mode === 'custom') {
    const msg = personaliseCustomText(offerText, displayName, salonName, guestUrl);
    return sendOneCustomInboxMessage(orgId, {
      to: phone,
      name: displayName,
      message: msg,
      headerImageUrl: String(headerImageUrl ?? '').trim() || undefined,
    });
  }

  const resolvedCategory = category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
  const name =
    String(templateName ?? '').trim() ||
    (resolvedCategory === 'MARKETING' ? cfg.templates.marketing : cfg.templates.appointmentConfirmed);

  const shape = await resolveTemplateShape(cfg, name, resolvedCategory);

  if (!cfg.dryRun && shape.metaStatus && shape.metaStatus !== 'APPROVED') {
    const reason = shape.rejectedReason ? ` (${shape.rejectedReason})` : '';
    const err = new Error(
      `Template "${name}" is ${shape.metaStatus} on Meta${reason}. Select an APPROVED template to send.`,
    );
    err.status = 400;
    throw err;
  }

  if (shape.headerFormat === 'IMAGE' && !String(headerImageUrl ?? '').trim()) {
    const err = new Error(`Template "${name}" has an IMAGE header in Meta. Attach a photo or paste a banner image URL to send.`);
    err.status = 400;
    throw err;
  }

  const cleanOffer = offerText
    ? personaliseCustomText(offerText, displayName, salonName, guestUrl)
    : '';
  const params = bodyParams?.length
    ? bodyParams
    : fitBodyParams({
        bodyParamCount: shape.bodyParamCount,
        customerName: displayName,
        offerText: cleanOffer,
        salonName,
        guestUrl,
      });
  const headerParams =
    shape.headerFormat === 'TEXT' && shape.headerParamCount > 0
      ? Array.from({ length: shape.headerParamCount }, (_, idx) => (idx === 0 ? salonName : displayName))
      : undefined;

  return sendOneTemplate(orgId, {
    to: phone,
    name: logName,
    templateName: name,
    category: resolvedCategory,
    language: language || shape.language || cfg.defaultLanguage,
    bodyParams: params,
    headerParams,
    headerImageUrl: String(headerImageUrl ?? '').trim() || undefined,
    renderedBody: renderTemplateInboxBody(name, params, shape.bodyText),
  });
}

function formatIstAppointment(iso) {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return String(iso);
  }
}

export async function sendAppointmentReminders(orgId, { kind = 'day', dayOffset = 1 } = {}) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const { sendAppointmentReminderWhatsApp } = await import('./whatsappAppointmentMessages.js');

  let appointments = [];
  if (kind === 'hour') {
    const now = Date.now();
    const from = new Date(now + 50 * 60 * 1000).toISOString();
    const to = new Date(now + 70 * 60 * 1000).toISOString();
    appointments = await crmModel.listAppointmentsForNotify(orgId, {
      from,
      to,
      onlyIfNotSent: 'reminder_1h',
    });
  } else {
    appointments = await crmModel.listAppointmentsForReminders(orgId, { dayOffset });
  }

  const results = {
    kind,
    sent: 0,
    failed: 0,
    skipped: 0,
    total: appointments.length,
    dryRun: cfg.dryRun,
  };

  for (const appt of appointments) {
    const out = await sendAppointmentReminderWhatsApp(orgId, appt, { kind: kind === 'hour' ? 'hour' : 'day' });
    if (out.skipped) results.skipped += 1;
    else if (out.sent) results.sent += 1;
    else results.failed += 1;
  }

  return results;
}

/** Salon self-serve Meta (multi-tenant — token stored per org, never returned). */
export async function getOrgWhatsAppIntegration(orgId, { checkWebhook = true } = {}) {
  const org = await getOrganizationRow(orgId);
  const wa = org?.settings?.whatsapp && typeof org.settings.whatsapp === 'object' ? org.settings.whatsapp : {};
  const platform = getWhatsAppConfig();
  const runtime = await getOrgWhatsAppRuntime(orgId);
  const salonReady = await isOrgWhatsAppConfigured(orgId);

  let webhookSubscription = null;
  let phoneProfile = null;
  if (checkWebhook && salonReady && runtime.token && !runtime.dryRun) {
    const [sub, prof] = await Promise.all([
      runtime.businessAccountId
        ? whatsappCloudClient.getWabaWebhookSubscriptions(runtime).catch((e) => ({
            subscribed: false,
            apps: [],
            error: e.message ?? 'Check failed',
          }))
        : Promise.resolve(null),
      runtime.phoneNumberId
        ? whatsappCloudClient
            .fetchPhoneNumberDetails({
              apiVersion: runtime.apiVersion,
              phoneNumberId: runtime.phoneNumberId,
              token: runtime.token,
            })
            .catch(() => null)
        : Promise.resolve(null),
    ]);
    webhookSubscription = sub;
    phoneProfile = prof;
  }

  return {
    org: {
      phoneNumberId: String(wa.phoneNumberId ?? ''),
      wabaId: String(wa.wabaId ?? ''),
      businessId: String(wa.businessId ?? ''),
      displayPhoneNumber: String(phoneProfile?.displayPhoneNumber || wa.displayPhoneNumber || ''),
      verifiedName: String(phoneProfile?.verifiedName || wa.verifiedName || ''),
      qualityRating: String(phoneProfile?.qualityRating || wa.qualityRating || ''),
      codeVerificationStatus: String(phoneProfile?.codeVerificationStatus ?? ''),
      connectionMode: String(wa.connectionMode ?? ''),
      connectedAt: String(wa.connectedAt ?? ''),
    },
    orgSlug: org?.slug ?? '',
    orgName: org?.name ?? '',
    templates: runtime.templates,
    embeddedSignup: getEmbeddedSignupPublicConfig(),
    server: {
      salonReady,
      configured: salonReady,
      dryRun: runtime.dryRun,
      accessTokenSaved: runtime.orgCredentials.accessTokenSaved,
      globalVerifyTokenSet: Boolean(platform.verifyToken),
      webhookVerifyToken: platform.verifyToken || '',
      wabaWebhookSubscribed: Boolean(webhookSubscription?.subscribed),
      wabaWebhookError: webhookSubscription?.error ?? null,
    },
    webhookPath: '/api/v1/public/whatsapp/webhook',
    webhookCallbackUrl: resolvePublicWebhookCallbackUrl(process.env),
    docs: 'docs/WHATSAPP_SETUP.md',
  };
}

export async function saveOrgWhatsAppIntegration(orgId, body) {
  const allowed = ['phoneNumberId', 'wabaId', 'cloudToken'];
  const patch = {};
  for (const key of allowed) {
    if (body?.[key] !== undefined) {
      const val = String(body[key] ?? '').trim();
      patch[key] = key === 'cloudToken' ? encryptSecret(val) : val;
    }
  }
  patch.connectionMode = 'manual';
  await crmModel.mergeOrgWhatsappSettings(orgId, patch);

  const runtime = await getOrgWhatsAppRuntime(orgId);
  if (runtime.phoneNumberId && runtime.token && !runtime.dryRun) {
    const profile = await whatsappCloudClient
      .fetchPhoneNumberDetails({
        apiVersion: runtime.apiVersion,
        phoneNumberId: runtime.phoneNumberId,
        token: runtime.token,
      })
      .catch(() => null);
    if (profile) {
      await crmModel.mergeOrgWhatsappSettings(orgId, {
        displayPhoneNumber: profile.displayPhoneNumber,
        verifiedName: profile.verifiedName,
        qualityRating: profile.qualityRating,
        connectedAt: new Date().toISOString(),
      });
    }
  }

  let subscribeResult = null;
  if (!runtime.dryRun && runtime.businessAccountId && runtime.token) {
    subscribeResult = await whatsappCloudClient.subscribeWabaWebhook(runtime).catch((e) => ({
      ok: false,
      error: e.message ?? 'Subscription failed',
    }));
  }

  const integration = await getOrgWhatsAppIntegration(orgId, { checkWebhook: true });
  return {
    ...integration,
    subscribeResult,
  };
}

/** Disconnect the salon's WhatsApp Business Account and erase its encrypted access token. */
export async function disconnectOrgWhatsAppIntegration(orgId) {
  await crmModel.clearOrgWhatsappIntegration(orgId);
  return getOrgWhatsAppIntegration(orgId, { checkWebhook: false });
}

/**
 * Complete Meta Embedded Signup (Tech Provider flow):
 * 1. Exchange authorization code for a Business Integration access token.
 * 2. Resolve WABA ID & Phone Number ID (+ display_phone_number / verified_name).
 * 3. Encrypt access token (AES-256-GCM) and save per-salon in organization.settings.whatsapp.
 * 4. Optionally assign Lonsa System User to WABA and register Cloud API phone number.
 * 5. Subscribe Lonsa webhook to the salon's WABA.
 */
export async function completeEmbeddedSignup(orgId, body) {
  const platform = getWhatsAppConfig();
  if (!platform.metaAppId || !platform.metaAppSecret) {
    const err = new Error(
      'Meta Embedded Signup is not configured on the server (set META_APP_ID and META_APP_SECRET).',
    );
    err.status = 400;
    throw err;
  }

  const code = String(body?.code ?? '').trim();
  if (!code) {
    const err = new Error('Missing Meta authorization code from Embedded Signup.');
    err.status = 400;
    throw err;
  }

  const tokenResult = await whatsappCloudClient.exchangeEmbeddedSignupCode({
    apiVersion: platform.apiVersion,
    appId: platform.metaAppId,
    appSecret: platform.metaAppSecret,
    code,
  });
  const accessToken = tokenResult.accessToken;

  let wabaId = String(body?.wabaId ?? body?.waba_id ?? '').trim();
  let phoneNumberId = String(body?.phoneNumberId ?? body?.phone_number_id ?? '').trim();
  const businessId = String(body?.businessId ?? body?.business_id ?? '').trim();
  const finishEvent = String(body?.event ?? '').trim();

  if (!wabaId) {
    const inspected = await whatsappCloudClient
      .inspectMetaAccessToken({
        apiVersion: platform.apiVersion,
        appId: platform.metaAppId,
        appSecret: platform.metaAppSecret,
        inputToken: accessToken,
      })
      .catch(() => ({ wabaIds: [] }));
    if (inspected.wabaIds?.length) {
      wabaId = inspected.wabaIds[0];
    }
  }

  if (!wabaId) {
    const err = new Error(
      'Connected Facebook account did not share a WhatsApp Business Account (WABA). Finish all steps in Meta Embedded Signup and try again.',
    );
    err.status = 400;
    throw err;
  }

  const wabaPhones = await whatsappCloudClient
    .listWabaPhoneNumbers({
      apiVersion: platform.apiVersion,
      wabaId,
      token: accessToken,
    })
    .catch(() => []);

  if (!phoneNumberId && wabaPhones.length) {
    phoneNumberId = String(wabaPhones[0]?.id ?? '').trim();
  }

  let matchedPhone =
    wabaPhones.find((p) => String(p?.id ?? '').trim() === phoneNumberId) ?? null;

  if (!matchedPhone && phoneNumberId) {
    matchedPhone = await whatsappCloudClient
      .fetchPhoneNumberDetails({
        apiVersion: platform.apiVersion,
        phoneNumberId,
        token: accessToken,
      })
      .catch(() => null);
  }

  const displayPhoneNumber = String(
    matchedPhone?.display_phone_number ?? matchedPhone?.displayPhoneNumber ?? '',
  ).trim();
  const verifiedName = String(
    matchedPhone?.verified_name ?? matchedPhone?.verifiedName ?? '',
  ).trim();
  const qualityRating = String(
    matchedPhone?.quality_rating ?? matchedPhone?.qualityRating ?? '',
  ).trim();

  await crmModel.mergeOrgWhatsappSettings(orgId, {
    wabaId,
    phoneNumberId,
    businessId,
    cloudToken: encryptSecret(accessToken),
    displayPhoneNumber,
    verifiedName,
    qualityRating,
    connectionMode: 'embedded_signup',
    connectedAt: new Date().toISOString(),
  });

  const systemUserAssigned = await whatsappCloudClient
    .assignSystemUserToWaba({
      apiVersion: platform.apiVersion,
      wabaId,
      token: accessToken,
      systemUserId: platform.systemUserId,
    })
    .catch((e) => ({ ok: false, error: e.message ?? 'Assignment failed' }));

  const pin = String(body?.pin ?? platform.defaultTwoStepPin ?? '').trim();
  const isCoexistence = finishEvent === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING';
  const phoneRegistration =
    !isCoexistence && phoneNumberId && /^\d{6}$/.test(pin)
      ? await whatsappCloudClient
          .registerPhoneNumber({
            apiVersion: platform.apiVersion,
            phoneNumberId,
            token: accessToken,
            pin,
          })
          .catch((e) => ({ ok: false, error: e.message ?? 'Registration failed' }))
      : {
          ok: false,
          skipped: true,
          reason: isCoexistence ? 'coexistence_number' : 'pin_not_provided',
        };

  const runtime = await getOrgWhatsAppRuntime(orgId);
  const subscribeResult = await whatsappCloudClient
    .subscribeWabaWebhook(runtime)
    .catch((e) => ({ ok: false, error: e.message ?? 'Subscription failed' }));

  const integration = await getOrgWhatsAppIntegration(orgId, { checkWebhook: true });
  return {
    ...integration,
    subscribeResult,
    steps: {
      tokenExchanged: true,
      wabaResolved: Boolean(wabaId),
      phoneResolved: Boolean(phoneNumberId),
      systemUserAssigned,
      phoneRegistration,
      webhookSubscribed: Boolean(subscribeResult?.ok),
    },
  };
}

/** Register an already-connected Cloud API phone number using a 6-digit two-step verification PIN. */
export async function registerOrgWhatsAppPhone(orgId, body) {
  const pin = String(body?.pin ?? '').trim();
  if (!/^\d{6}$/.test(pin)) {
    const err = new Error('Enter a 6-digit numeric PIN (for example: 123456).');
    err.status = 400;
    throw err;
  }

  const runtime = await getOrgWhatsAppRuntime(orgId);
  if (!runtime.phoneNumberId || !runtime.token || runtime.dryRun) {
    const err = new Error('Connect a WhatsApp Business phone number first before registering.');
    err.status = 400;
    throw err;
  }

  const registration = await whatsappCloudClient.registerPhoneNumber({
    apiVersion: runtime.apiVersion,
    phoneNumberId: runtime.phoneNumberId,
    token: runtime.token,
    pin,
  });

  if (!registration.ok) {
    const err = new Error(registration.error || 'Meta phone registration failed.');
    err.status = 400;
    throw err;
  }

  const integration = await getOrgWhatsAppIntegration(orgId, { checkWebhook: true });
  return {
    ...integration,
    registration,
  };
}

function formatWebhookError(st) {
  const errs = Array.isArray(st?.errors) ? st.errors : [];
  if (!errs.length) return null;
  const first = errs[0];
  const code = first?.code ? `Meta #${first.code}` : '';
  const title = first?.title || first?.message || '';
  const details = first?.error_data?.details || '';
  const head = [code, title].filter(Boolean).join(': ');
  if (details && details !== title) return head ? `${head} — ${details}` : details;
  return head || 'Meta delivery failed';
}

export async function handleWebhookStatusUpdate(body) {
  const { handleInboundWebhook } = await import('./whatsappInboxService.js');
  const { updateMessageStatusByProviderId } = await import('../models/whatsappInboxModel.js');
  await handleInboundWebhook(body);

  const entries = Array.isArray(body?.entry) ? body.entry : [];
  let updated = 0;

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const statuses = change?.value?.statuses;
      if (!Array.isArray(statuses)) continue;

      for (const st of statuses) {
        const id = st.id;
        const status = mapDeliveryStatus(st.status);
        const webhookErr = formatWebhookError(st);
        if (status === 'FAILED') {
          console.warn('[whatsapp-webhook] outbound delivery failed:', id, webhookErr ?? st.errors);
        }
        const patch = {
          status,
          payload: { webhook: st },
          ...(status === 'FAILED'
            ? { error_message: webhookErr || 'Meta delivery failed (check payment method, phone registration, or recipient WhatsApp)' }
            : status !== 'QUEUED'
              ? { error_message: null }
              : {}),
        };
        const row = await whatsappMessageModel.updateMessageLogByProviderId(id, patch);
        await updateMessageStatusByProviderId(id, status.toLowerCase()).catch(() => {});
        if (row) updated += 1;
      }
    }
  }
  return { updated };
}
