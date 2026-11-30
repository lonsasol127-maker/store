import { getWhatsAppConfig, isWhatsAppConfigured } from '../config/whatsapp.js';
import { toWhatsAppE164 } from '../lib/phoneE164.js';
import * as whatsappCloudClient from '../lib/whatsappCloudClient.js';
import * as whatsappInboxModel from '../models/whatsappInboxModel.js';

export async function getInboxSummary(orgId) {
  const ready = await whatsappInboxModel.inboxTableReady();
  if (!ready) return { unreadTotal: 0, threadCount: 0, migrationRequired: true };
  const threads = (await whatsappInboxModel.listThreads(orgId)) ?? [];
  const unreadTotal = threads.reduce((s, t) => s + (t.unreadCount || 0), 0);
  return { unreadTotal, threadCount: threads.length, migrationRequired: false };
}

export async function getInboxSnapshot(orgId) {
  const ready = await whatsappInboxModel.inboxTableReady();
  const configured = isWhatsAppConfigured();
  if (!ready) {
    return {
      mode: configured ? 'live' : 'setup',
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

  const unreadTotal = withMessages.reduce((s, t) => s + (t.unreadCount || 0), 0);
  return {
    mode: configured ? 'live' : 'setup',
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
  const cfg = getWhatsAppConfig();
  let providerMessageId = null;

  if (cfg.dryRun) {
    providerMessageId = `dry_${now}`;
  } else {
    const res = await whatsappCloudClient.sendTextMessage(e164, text);
    providerMessageId = res.messageId;
  }

  if (ready) {
    const existing = (await whatsappInboxModel.listThreads(orgId))?.find((t) => t.waId === e164);
    await whatsappInboxModel.upsertThread(orgId, {
      waId: e164,
      contactName: contactName || existing?.contactName || e164,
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

export async function recordInboundMessage(orgId, { from, name, text, messageId }) {
  const e164 = toWhatsAppE164(from);
  if (!e164 || !text) return null;

  const ready = await whatsappInboxModel.inboxTableReady();
  if (!ready) return null;

  const now = Date.now();
  const existing = (await whatsappInboxModel.listThreads(orgId))?.find((t) => t.waId === e164);
  const unread = (existing?.unreadCount ?? 0) + 1;

  await whatsappInboxModel.upsertThread(orgId, {
    waId: e164,
    contactName: name || existing?.contactName || e164,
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

async function resolveOrgIdFromWebhook(value) {
  const phoneNumberId = value?.metadata?.phone_number_id;
  const { getWhatsAppConfig } = await import('../config/whatsapp.js');
  const cfg = getWhatsAppConfig();
  const { getSupabaseAdmin } = await import('../lib/supabase.js');
  const { data: orgs } = await getSupabaseAdmin().from('organization').select('id, settings').limit(100);
  if (!orgs?.length) return null;

  if (phoneNumberId) {
    const match = orgs.find((o) => {
      const pid = o.settings?.whatsapp?.phoneNumberId;
      return pid && String(pid) === String(phoneNumberId);
    });
    if (match) return match.id;
  }

  if (cfg.phoneNumberId && String(cfg.phoneNumberId) === String(phoneNumberId)) {
    if (orgs.length === 1) return orgs[0].id;
  }

  return orgs.length === 1 ? orgs[0].id : null;
}

/** Map Meta webhook inbound to org via phone_number_id (settings.whatsapp) or single-org fallback. */
export async function handleInboundWebhook(body) {
  const value = body?.entry?.[0]?.changes?.[0]?.value;
  const messages = value?.messages;
  if (!Array.isArray(messages) || !messages.length) return { stored: 0 };

  const orgId = await resolveOrgIdFromWebhook(value);
  if (!orgId) return { stored: 0 };

  let stored = 0;
  for (const m of messages) {
    const from = m.from;
    const text = m.text?.body ?? m.button?.text ?? '';
    if (!text) continue;
    await recordInboundMessage(orgId, {
      from,
      name: value?.contacts?.[0]?.profile?.name,
      text,
      messageId: m.id,
    });
    stored += 1;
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