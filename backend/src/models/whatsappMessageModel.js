import { getSupabaseAdmin } from '../lib/supabase.js';

function sb() {
  return getSupabaseAdmin();
}

function isMissingTable(err) {
  return err?.code === '42P01' || err?.code === 'PGRST205' || /does not exist/i.test(String(err?.message ?? ''));
}

export async function insertMessageLog(row) {
  const payload = {
    org_id: row.orgId,
    campaign_id: row.campaignId ?? null,
    appointment_id: row.appointmentId ?? null,
    recipient_e164: row.recipientE164,
    recipient_name: row.recipientName ?? null,
    template_name: row.templateName,
    category: row.category,
    status: row.status ?? 'QUEUED',
    provider_message_id: row.providerMessageId ?? null,
    error_message: row.errorMessage ?? null,
    payload: row.payload ?? {},
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await sb().from('whatsapp_message_log').insert(payload).select('*').single();
  if (error) {
    if (isMissingTable(error)) {
      const e = new Error('Run migration 022_whatsapp_messaging.sql in Supabase.');
      e.status = 503;
      throw e;
    }
    throw error;
  }
  return data;
}

export async function updateMessageLogByProviderId(providerMessageId, patch) {
  if (!providerMessageId) return null;
  const { data, error } = await sb()
    .from('whatsapp_message_log')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('provider_message_id', providerMessageId)
    .select('*')
    .maybeSingle();
  if (error && !isMissingTable(error)) throw error;
  return data;
}

export async function isWhatsappLogTableReady() {
  const { error } = await sb().from('whatsapp_message_log').select('id').limit(1);
  if (error && isMissingTable(error)) return false;
  return !error;
}

export async function listRecentMessageLogs(orgId, limit = 50) {
  const { data, error } = await sb()
    .from('whatsapp_message_log')
    .select('*')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    if (isMissingTable(error)) return [];
    throw error;
  }
  return data ?? [];
}

/** Look up latest delivery status & Meta error reason by provider_message_id for inbox enrichment. */
export async function listStatusMapByProviderIds(orgId, providerIds) {
  const ids = [...new Set((providerIds ?? []).filter(Boolean))];
  if (!ids.length) return new Map();

  const { data, error } = await sb()
    .from('whatsapp_message_log')
    .select('provider_message_id, status, error_message')
    .eq('org_id', orgId)
    .in('provider_message_id', ids.slice(0, 200));

  if (error) {
    if (isMissingTable(error)) return new Map();
    return new Map();
  }

  const map = new Map();
  for (const row of data ?? []) {
    if (row.provider_message_id) {
      map.set(row.provider_message_id, {
        status: row.status ? String(row.status).toLowerCase() : null,
        errorMessage: row.error_message || null,
      });
    }
  }
  return map;
}