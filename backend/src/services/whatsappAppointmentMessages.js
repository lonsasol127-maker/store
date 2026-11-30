import { getOrgWhatsAppRuntime, isOrgWhatsAppConfigured } from '../config/whatsappOrg.js';
import { toWhatsAppE164 } from '../lib/phoneE164.js';
import { buildSalonGuestUrl } from '../lib/salonGuestUrl.js';
import * as crmModel from '../models/crmModel.js';
import { getOrganizationRow } from '../models/crmModel.js';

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

export async function resolveAppointmentPhone(orgId, appt, phoneHint) {
  const hinted = toWhatsAppE164(phoneHint);
  if (hinted) return hinted;
  const nested = appt?.customer?.phone ?? appt?.customer_phone;
  const fromRow = toWhatsAppE164(nested);
  if (fromRow) return fromRow;
  if (appt?.customer_id) {
    const customer = await crmModel.getCustomerById(orgId, appt.customer_id);
    return toWhatsAppE164(customer?.phone);
  }
  return null;
}

async function orgSalonNameAndSlug(orgId) {
  const org = await getOrganizationRow(orgId);
  return { salonName: org?.name ?? 'Your salon', orgSlug: org?.slug ?? '' };
}

/**
 * Utility template body: {{1}} name, {{2}} service, {{3}} when, {{4}} salon, {{5}} Smart Link
 */
export async function sendBookingConfirmationWhatsApp(orgId, appt, { phoneHint } = {}) {
  if (!appt?.id || appt.wa_confirmation_sent_at) {
    return { skipped: true, reason: 'already_sent_or_missing' };
  }
  if (!(await isOrgWhatsAppConfigured(orgId))) {
    return { skipped: true, reason: 'whatsapp_not_configured' };
  }
  if (!['CONFIRMED', 'PENDING'].includes(String(appt.status ?? ''))) {
    return { skipped: true, reason: 'status' };
  }

  const phone = await resolveAppointmentPhone(orgId, appt, phoneHint);
  if (!phone) return { skipped: true, reason: 'no_phone' };

  const runtime = await getOrgWhatsAppRuntime(orgId);
  const { salonName, orgSlug } = await orgSalonNameAndSlug(orgId);
  const guestUrl = buildSalonGuestUrl(orgSlug);
  const customerName = appt.customer_name || 'Guest';
  const when = formatIstAppointment(appt.starts_at);
  const templateName = runtime.templates.appointmentConfirmed;

  try {
    const { sendOneTemplate } = await import('./whatsappService.js');
    await sendOneTemplate(orgId, {
      to: phone,
      name: customerName,
      templateName,
      category: 'UTILITY',
      bodyParams: [customerName, appt.service_name, when, salonName, guestUrl],
      appointmentId: appt.id,
    });
    await crmModel.markAppointmentWaNotice(appt.id, 'confirmation');
    return { sent: true, dryRun: runtime.dryRun };
  } catch (e) {
    return { sent: false, error: e.message ?? 'send_failed' };
  }
}

/** Fire-and-forget — never block booking HTTP response. */
export function queueBookingConfirmationWhatsApp(orgId, appt, opts = {}) {
  void sendBookingConfirmationWhatsApp(orgId, appt, opts).catch(() => {});
}

export async function sendAppointmentReminderWhatsApp(orgId, appt, { kind = 'day' } = {}) {
  if (!(await isOrgWhatsAppConfigured(orgId))) {
    return { skipped: true, reason: 'whatsapp_not_configured' };
  }

  const sentCol = kind === 'hour' ? 'wa_reminder_1h_sent_at' : 'wa_reminder_day_sent_at';
  if (appt[sentCol]) return { skipped: true, reason: 'already_sent' };

  const phone = await resolveAppointmentPhone(orgId, appt);
  if (!phone) return { skipped: true, reason: 'no_phone' };

  const runtime = await getOrgWhatsAppRuntime(orgId);
  const { salonName, orgSlug } = await orgSalonNameAndSlug(orgId);
  const guestUrl = buildSalonGuestUrl(orgSlug);
  const customerName = appt.customer_name || 'Guest';
  const when = formatIstAppointment(appt.starts_at);
  const templateName = runtime.templates.appointmentReminder;

  try {
    const { sendOneTemplate } = await import('./whatsappService.js');
    await sendOneTemplate(orgId, {
      to: phone,
      name: customerName,
      templateName,
      category: 'UTILITY',
      bodyParams: [customerName, appt.service_name, when, salonName, guestUrl],
      appointmentId: appt.id,
    });
    await crmModel.markAppointmentWaNotice(
      appt.id,
      kind === 'hour' ? 'reminder_1h' : 'reminder_day',
    );
    return { sent: true, dryRun: runtime.dryRun };
  } catch (e) {
    return { sent: false, error: e.message ?? 'send_failed' };
  }
}