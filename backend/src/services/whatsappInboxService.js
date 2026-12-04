import { getWhatsAppConfig } from '../config/whatsapp.js';
import { getOrgWhatsAppRuntime, isOrgWhatsAppConfigured } from '../config/whatsappOrg.js';
import { toWhatsAppE164 } from '../lib/phoneE164.js';
import * as whatsappCloudClient from '../lib/whatsappCloudClient.js';
import * as whatsappInboxModel from '../models/whatsappInboxModel.js';
import * as whatsappMessageModel from '../models/whatsappMessageModel.js';

export async function getInboxSummary(orgId) {
  const ready = await whatsappInboxModel.inboxTableReady();
  if (!ready) return { unreadTotal: 0, threadCount: 0, migrationRequired: true };
  const threads = (await whatsappInboxModel.listThreads(orgId)) ?? [];
  const unreadTotal = threads.reduce((s, t) => s + (t.unreadCount || 0), 0);
  return { unreadTotal, threadCount: threads.length, migrationRequired: false };
}

export async function getInboxSnapshot(orgId) {
  const ready = await whatsappInboxModel.inboxTableReady();
  const configured = await isOrgWhatsAppConfigured(orgId);
  const cfg = await getOrgWhatsAppRuntime(orgId);
  if (!ready) {
    return {
      mode: configured ? 'live' : 'setup',
      dryRun: cfg.dryRun,
      migrationRequired: true,
      threads: [],
      unreadTotal: 0,
    };
  }

  const threads = await whatsappInboxModel.listThreads(orgId);
  const withMessages = await Promise.all(
    (threads ?? []).map(async (t) => ({
      ...t,
      messages: (await whatsappInboxModel.listMessages(orgId, t.waId)) ?? [],
    })),
  );

  const providerIds = [];
  for (const t of withMessages) {
    for (const m of t.messages) {
      if (m.direction === 'outbound' && m.providerMessageId) {
        providerIds.push(m.providerMessageId);
      }
    }
  }
  const statusMap = await whatsappMessageModel.listStatusMapByProviderIds(orgId, providerIds);
  for (const t of withMessages) {
    t.messages = t.messages.map((m) => {
      const logMeta = m.providerMessageId ? statusMap.get(m.providerMessageId) : null;
      return {
        id: m.id,
        direction: m.direction,
        type: m.type,
        body: m.body,
        timestamp: m.timestamp,
        status: logMeta?.status || m.status,
        ...(logMeta?.errorMessage ? { errorMessage: logMeta.errorMessage } : {}),
      };
    });
  }

  const unreadTotal = withMessages.reduce((s, t) => s + (t.unreadCount || 0), 0);
  return {
    mode: configured ? 'live' : 'setup',
    dryRun: cfg.dryRun,
    migrationRequired: false,
    threads: withMessages,
    unreadTotal,
  };
}

export async function sendInboxReply(orgId, { waId, text, contactName, phoneDisplay }) {
  const e164 = toWhatsAppE164(waId);
  if (!e164 || !text?.trim()) {
    const err = new Error('waId and text required');
    err.status = 400;
    throw err;
  }

  const ready = await whatsappInboxModel.inboxTableReady();
  const now = Date.now();
  const cfg = await getOrgWhatsAppRuntime(orgId);
  let providerMessageId = null;

  if (cfg.dryRun) {
    providerMessageId = `dry_${now}`;
  } else {
    const res = await whatsappCloudClient.sendTextMessage(cfg, e164, text);
    providerMessageId = res.messageId;
  }

  if (ready) {
    const existing = await whatsappInboxModel.getThread(orgId, e164);
    await whatsappInboxModel.upsertThread(orgId, {
      waId: e164,
      contactName: contactName || existing?.contactName || `+${e164}`,
      phone: phoneDisplay || existing?.phone || `+${e164}`,
      lastMessage: text.trim(),
      lastMessageAt: now,
      lastInboundAt: existing?.lastInboundAt,
      unreadCount: 0,
      status: 'open',
    });
    const msg = await whatsappInboxModel.insertMessage(orgId, e164, {
      direction: 'outbound',
      type: 'text',
      body: text.trim(),
      status: 'sent',
      providerMessageId,
    });
    return { ok: true, dryRun: cfg.dryRun, message: msg };
  }

  return { ok: true, dryRun: cfg.dryRun, message: { body: text.trim() } };
}

/** Mirror outbound template sends (Marketing broadcasts, tests, confirmations, reminders) into the Inbox. */
export async function recordOutboundTemplateMessage(
  orgId,
  { to, name, templateName, renderedBody, providerMessageId },
) {
  const e164 = toWhatsAppE164(to);
  if (!e164) return null;

  const ready = await whatsappInboxModel.inboxTableReady();
  if (!ready) return null;

  const now = Date.now();
  const existing = await whatsappInboxModel.getThread(orgId, e164);
  const body = String(renderedBody ?? '').trim() || `Template: ${templateName}`;
  const preview = body.split('\n')[0].slice(0, 120);

  await whatsappInboxModel.upsertThread(orgId, {
    waId: e164,
    contactName: (name && name !== 'Test' ? name : '') || existing?.contactName || `+${e164}`,
    phone: existing?.phone || `+${e164}`,
    lastMessage: preview,
    lastMessageAt: now,
    lastInboundAt: existing?.lastInboundAt,
    unreadCount: existing?.unreadCount ?? 0,
    status: existing?.status ?? 'open',
  });

  return whatsappInboxModel.insertMessage(orgId, e164, {
    direction: 'outbound',
    type: 'template',
    body,
    status: 'sent',
    providerMessageId: providerMessageId ?? null,
  });
}

export async function recordInboundMessage(orgId, { from, name, text, messageId }) {
  const e164 = toWhatsAppE164(from);
  if (!e164 || !text) return null;

  const ready = await whatsappInboxModel.inboxTableReady();
  if (!ready) return null;

  if (messageId && (await whatsappInboxModel.hasProviderMessage(orgId, messageId))) {
    return null;
  }

  const now = Date.now();
  const existing = await whatsappInboxModel.getThread(orgId, e164);
  const unread = (existing?.unreadCount ?? 0) + 1;

  await whatsappInboxModel.upsertThread(orgId, {
    waId: e164,
    contactName: name || existing?.contactName || `+${e164}`,
    phone: existing?.phone || `+${e164}`,
    lastMessage: text,
    lastMessageAt: now,
    lastInboundAt: now,
    status: 'open',
    unreadCount: unread,
  });

  return whatsappInboxModel.insertMessage(orgId, e164, {
    direction: 'inbound',
    type: 'text',
    body: text,
    status: 'received',
    providerMessageId: messageId,
  });
}

function inboundBodyFromMetaMessage(m) {
  if (m.text?.body) return String(m.text.body).trim();
  if (m.button?.text) return String(m.button.text).trim();
  if (m.interactive?.button_reply?.title) return String(m.interactive.button_reply.title).trim();
  if (m.interactive?.list_reply?.title) return String(m.interactive.list_reply.title).trim();
  if (m.type && m.type !== 'text') return `[${m.type}]`;
  return '';
}

function contactNameForWaId(value, waFrom) {
  const contacts = value?.contacts;
  if (!Array.isArray(contacts)) return undefined;
  const hit = contacts.find((c) => String(c.wa_id ?? '') === String(waFrom ?? ''));
  return hit?.profile?.name;
}

async function resolveOrgIdFromWebhook(value) {
  const phoneNumberId = value?.metadata?.phone_number_id;
  if (!phoneNumberId) return null;

  const pid = String(phoneNumberId);
  const { getSupabaseAdmin } = await import('../lib/supabase.js');
  const { data: orgs } = await getSupabaseAdmin().from('organization').select('id, settings').limit(500);
  if (!orgs?.length) return null;

  const match = orgs.find((o) => {
    const saved = o.settings?.whatsapp?.phoneNumberId;
    return saved && String(saved) === pid;
  });
  if (match) return match.id;

  const platform = getWhatsAppConfig();
  if (platform.phoneNumberId && String(platform.phoneNumberId) === pid) {
    const withWa = orgs.filter(
      (o) =>
        o.settings?.whatsapp &&
        (o.settings.whatsapp.phoneNumberId || o.settings.whatsapp.cloudToken),
    );
    if (withWa.length === 1) return withWa[0].id;
    if (orgs.length === 1) return orgs[0].id;
  }

  return null;
}

/** Map Meta webhook inbound to org via phone_number_id (settings.whatsapp) or single-org fallback. */
export async function handleInboundWebhook(body) {
  const entries = Array.isArray(body?.entry) ? body.entry : [];
  let stored = 0;

  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value;
      const messages = value?.messages;
      if (!Array.isArray(messages) || !messages.length) continue;

      const orgId = await resolveOrgIdFromWebhook(value);
      if (!orgId) {
        console.warn(
          '[whatsapp-webhook] inbound ignored — no salon matched phone_number_id',
          value?.metadata?.phone_number_id,
        );
        continue;
      }

      const ready = await whatsappInboxModel.inboxTableReady();
      if (!ready) {
        console.warn('[whatsapp-webhook] inbox tables missing — run supabase migration 023_whatsapp_inbox.sql');
        continue;
      }

      for (const m of messages) {
        const from = m.from;
        const text = inboundBodyFromMetaMessage(m);
        if (!text) continue;
        const saved = await recordInboundMessage(orgId, {
          from,
          name: contactNameForWaId(value, from),
          text,
          messageId: m.id,
        });
        if (saved) stored += 1;
      }
    }
  }

  return { stored };
}

export async function setThreadStatus(orgId, waId, { status, unreadCount }) {
  const e164 = toWhatsAppE164(waId);
  if (!e164) return;
  const ready = await whatsappInboxModel.inboxTableReady();
  if (!ready) return;
  await whatsappInboxModel.patchThread(orgId, e164, { status, unreadCount });
}
