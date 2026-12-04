import { getSupabaseAdmin } from '../lib/supabase.js';

function sb() {
  return getSupabaseAdmin();
}

function isMissingTable(err) {
  return err?.code === '42P01' || err?.code === 'PGRST205' || /does not exist/i.test(String(err?.message ?? ''));
}

export async function inboxTableReady() {
  const { error } = await sb().from('whatsapp_inbox_thread').select('wa_id').limit(1);
  if (error && isMissingTable(error)) return false;
  return !error;
}

function mapThread(row) {
  return {
    id: row.wa_id,
    waId: row.wa_id,
    contactName: row.contact_name,
    phone: row.phone_display,
    tier: row.tier,
    fav: row.favourite_service,
    unreadCount: row.unread_count ?? 0,
    status: row.status === 'resolved' ? 'resolved' : 'open',
    lastInboundAt: row.last_inbound_at ? new Date(row.last_inbound_at).getTime() : undefined,
    lastMessageAt: row.last_message_at ? new Date(row.last_message_at).getTime() : undefined,
    lastMessage: row.last_message ?? '',
  };
}

function mapMessage(row) {
  return {
    id: row.id,
    direction: row.direction,
    type: row.msg_type === 'template' ? 'template' : 'text',
    body: row.body,
    timestamp: new Date(row.created_at).getTime(),
    status: row.delivery_status ?? (row.direction === 'inbound' ? 'received' : 'sent'),
    providerMessageId: row.provider_message_id ?? undefined,
  };
}

export async function listThreads(orgId) {
  const { data, error } = await sb()
    .from('whatsapp_inbox_thread')
    .select('*')
    .eq('org_id', orgId)
    .order('last_message_at', { ascending: false, nullsFirst: false });
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return (data ?? []).map(mapThread);
}

export async function getThread(orgId, waId) {
  const { data, error } = await sb()
    .from('whatsapp_inbox_thread')
    .select('*')
    .eq('org_id', orgId)
    .eq('wa_id', waId)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return data ? mapThread(data) : null;
}

export async function listMessages(orgId, waId) {
  const { data, error } = await sb()
    .from('whatsapp_inbox_message')
    .select('*')
    .eq('org_id', orgId)
    .eq('wa_id', waId)
    .order('created_at');
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return (data ?? []).map(mapMessage);
}

export async function hasProviderMessage(orgId, providerMessageId) {
  if (!providerMessageId) return false;
  const { data, error } = await sb()
    .from('whatsapp_inbox_message')
    .select('id')
    .eq('org_id', orgId)
    .eq('provider_message_id', providerMessageId)
    .limit(1)
    .maybeSingle();
  if (error) return false;
  return Boolean(data?.id);
}

export async function upsertThread(orgId, patch) {
  const row = {
    org_id: orgId,
    wa_id: patch.waId,
    contact_name: patch.contactName ?? '',
    phone_display: patch.phone ?? '',
    customer_id: patch.customerId ?? null,
    branch_id: patch.branchId ?? null,
    tier: patch.tier ?? null,
    favourite_service: patch.fav ?? null,
    status: patch.status ?? 'open',
    unread_count: patch.unreadCount ?? 0,
    last_message: patch.lastMessage ?? null,
    last_message_at: patch.lastMessageAt ? new Date(patch.lastMessageAt).toISOString() : null,
    updated_at: new Date().toISOString(),
  };
  if (patch.lastInboundAt != null) {
    row.last_inbound_at = new Date(patch.lastInboundAt).toISOString();
  }
  const { error } = await sb().from('whatsapp_inbox_thread').upsert(row, { onConflict: 'org_id,wa_id' });
  if (error) throw error;
}

export async function insertMessage(orgId, waId, msg) {
  const { data, error } = await sb()
    .from('whatsapp_inbox_message')
    .insert({
      org_id: orgId,
      wa_id: waId,
      direction: msg.direction,
      msg_type: msg.type ?? 'text',
      body: msg.body,
      delivery_status: msg.status ?? null,
      provider_message_id: msg.providerMessageId ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapMessage(data);
}

export async function updateMessageStatusByProviderId(providerMessageId, status) {
  if (!providerMessageId) return;
  const { error } = await sb()
    .from('whatsapp_inbox_message')
    .update({ delivery_status: status })
    .eq('provider_message_id', providerMessageId);
  if (error && !isMissingTable(error)) throw error;
}

export async function patchThread(orgId, waId, patch) {
  const row = { updated_at: new Date().toISOString() };
  if (patch.status != null) row.status = patch.status;
  if (patch.unreadCount != null) row.unread_count = patch.unreadCount;
  if (patch.lastMessage != null) row.last_message = patch.lastMessage;
  if (patch.lastMessageAt != null) row.last_message_at = new Date(patch.lastMessageAt).toISOString();
  if (patch.lastInboundAt != null) row.last_inbound_at = new Date(patch.lastInboundAt).toISOString();

  const { error } = await sb()
    .from('whatsapp_inbox_thread')
    .update(row)
    .eq('org_id', orgId)
    .eq('wa_id', waId);
  if (error) throw error;
}
