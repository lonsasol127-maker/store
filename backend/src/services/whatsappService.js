import { resolvePublicWebhookCallbackUrl } from '@lon-crm/shared';
import { getWhatsAppConfig } from '../config/whatsapp.js';
import { getOrgWhatsAppRuntime, isOrgWhatsAppConfigured } from '../config/whatsappOrg.js';
import { toWhatsAppE164 } from '../lib/phoneE164.js';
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

export async function listTemplates(orgId) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  return whatsappCloudClient.listMessageTemplates(cfg);
}

/**
 * @param {string} orgId
 * @param {{ to: string, name?: string, templateName: string, category: string, language?: string, bodyParams?: string[], headerParams?: string[], appointmentId?: string, campaignId?: string }} opts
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
    payload: { bodyParams: opts.bodyParams, headerParams: opts.headerParams },
  });

  try {
    const result = await whatsappCloudClient.sendTemplateMessage(cfg, e164, {
      name: opts.templateName,
      language,
      bodyParams: opts.bodyParams,
      headerParams: opts.headerParams,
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
        bodyParams: Array.isArray(row.bodyParams)
          ? row.bodyParams.map((p) => String(p))
          : [
              String(row.name ?? 'Guest').trim() || 'Guest',
              String(row.param2 ?? row.offer ?? '').trim(),
            ].filter(Boolean),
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
    const bodyParams = offer ? [name || 'Guest', offer] : name ? [name] : ['Guest'];
    items.push({ phone: e164, name, bodyParams });
  }

  return items;
}

export async function broadcastTemplate(orgId, payload) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const templateName =
    String(payload?.templateName ?? '').trim() ||
    (payload?.category === 'MARKETING' ? cfg.templates.marketing : cfg.templates.utility);
  const category = payload?.category === 'MARKETING' ? 'MARKETING' : 'UTILITY';
  const audience = String(payload?.audience ?? 'custom').trim();
  const language = payload?.language || cfg.defaultLanguage;

  let items = parseBroadcastItems(payload);

  if (audience === 'all_customers' || audience === 'customers') {
    const customers = await crmModel.listCustomers(orgId, {});
    for (const c of customers) {
      const e164 = toWhatsAppE164(c.phone);
      if (!e164) continue;
      items.push({
        phone: e164,
        name: c.full_name,
        bodyParams: [c.full_name || 'Guest', String(payload?.offerText ?? 'Visit us soon!')],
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
        bodyParams: [c.full_name || 'Guest', String(payload?.offerText ?? 'We miss you — book this week!')],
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

  const org = await getOrganizationRow(orgId);
  const salonName = org?.name ?? 'Salon';

  const campaign = await crmModel.insertCampaign({
    org_id: orgId,
    channel: 'WhatsApp',
    audience: audience === 'excel' ? 'Excel upload' : audience.replace(/_/g, ' '),
    status: 'SCHEDULED',
    reach: items.length,
    template_name: templateName,
    message_category: category,
    meta: { language, salonName },
  });

  const results = { sent: 0, failed: 0, dryRun: cfg.dryRun, errors: [] };

  for (const it of items) {
    const bodyParams = it.bodyParams?.length ? it.bodyParams : [it.name || 'Guest', salonName];
    try {
      await sendOneTemplate(orgId, {
        to: it.phone,
        name: it.name,
        templateName,
        category,
        language,
        bodyParams,
        campaignId: campaign.id,
      });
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

export async function sendTestMessage(orgId, { phone, templateName, category, bodyParams }) {
  const org = await getOrganizationRow(orgId);
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const name = templateName || cfg.templates.utility;
  const params = bodyParams?.length
    ? bodyParams
    : ['Test Guest', org?.name ?? 'Your Salon', 'This is a test from LonSa CRM.'];

  return sendOneTemplate(orgId, {
    to: phone,
    name: 'Test',
    templateName: name,
    category: category === 'MARKETING' ? 'MARKETING' : 'UTILITY',
    bodyParams: params,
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
export async function getOrgWhatsAppIntegration(orgId) {
  const org = await getOrganizationRow(orgId);
  const wa = org?.settings?.whatsapp && typeof org.settings.whatsapp === 'object' ? org.settings.whatsapp : {};
  const platform = getWhatsAppConfig();
  const runtime = await getOrgWhatsAppRuntime(orgId);
  const salonReady = await isOrgWhatsAppConfigured(orgId);

  return {
    org: {
      phoneNumberId: String(wa.phoneNumberId ?? ''),
      wabaId: String(wa.wabaId ?? ''),
    },
    orgSlug: org?.slug ?? '',
    orgName: org?.name ?? '',
    server: {
      salonReady,
      configured: salonReady,
      dryRun: runtime.dryRun,
      accessTokenSaved: runtime.orgCredentials.accessTokenSaved,
      globalVerifyTokenSet: Boolean(platform.verifyToken),
      webhookVerifyToken: platform.verifyToken || '',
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
      patch[key] = String(body[key] ?? '').trim();
    }
  }
  await crmModel.mergeOrgWhatsappSettings(orgId, patch);
  return getOrgWhatsAppIntegration(orgId);
}

export async function handleWebhookStatusUpdate(body) {
  const { handleInboundWebhook } = await import('./whatsappInboxService.js');
  await handleInboundWebhook(body);

  const entry = body?.entry?.[0];
  const change = entry?.changes?.[0];
  const value = change?.value;
  const statuses = value?.statuses;
  if (!Array.isArray(statuses)) return { updated: 0 };

  let updated = 0;
  for (const st of statuses) {
    const id = st.id;
    const status = mapDeliveryStatus(st.status);
    const row = await whatsappMessageModel.updateMessageLogByProviderId(id, {
      status,
      payload: { webhook: st },
    });
    if (row) updated += 1;
  }
  return { updated };
}