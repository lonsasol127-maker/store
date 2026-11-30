/** Meta WhatsApp Cloud API — see docs/WHATSAPP_SETUP.md */

export function getWhatsAppConfig() {
  const token = process.env.WHATSAPP_CLOUD_TOKEN?.trim() || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
  const explicitDryRun = process.env.WHATSAPP_DRY_RUN === 'true';

  return {
    token,
    phoneNumberId,
    businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim() || '',
    apiVersion: process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0',
    verifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() || '',
    defaultLanguage: process.env.WHATSAPP_DEFAULT_LANGUAGE?.trim() || 'en',
    dryRun: explicitDryRun,
    templates: {
      appointmentConfirmed:
        process.env.WHATSAPP_TEMPLATE_APPOINTMENT_CONFIRMED?.trim() || 'appointment_confirmed',
      appointmentReminder:
        process.env.WHATSAPP_TEMPLATE_APPOINTMENT_REMINDER?.trim() || 'appointment_reminder',
      marketing: process.env.WHATSAPP_TEMPLATE_MARKETING?.trim() || 'salon_marketing',
      utility: process.env.WHATSAPP_TEMPLATE_UTILITY?.trim() || 'salon_utility',
    },
  };
}

/** Legacy global check — prefer isOrgWhatsAppConfigured(orgId) for multi-tenant. */
export function isWhatsAppConfigured() {
  const { token, phoneNumberId, dryRun } = getWhatsAppConfig();
  return Boolean(token && phoneNumberId && !dryRun);
}