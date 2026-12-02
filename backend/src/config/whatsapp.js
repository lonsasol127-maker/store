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
    metaAppId: process.env.META_APP_ID?.trim() || '',
    metaAppSecret: process.env.META_APP_SECRET?.trim() || '',
    embeddedSignupConfigId: process.env.META_EMBEDDED_SIGNUP_CONFIG_ID?.trim() || '',
    systemUserId: process.env.META_SYSTEM_USER_ID?.trim() || '',
    defaultTwoStepPin: process.env.META_DEFAULT_2FA_PIN?.trim() || '',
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

/** Public-safe Embedded Signup settings returned to authenticated salon managers (never includes metaAppSecret). */
export function getEmbeddedSignupPublicConfig() {
  const cfg = getWhatsAppConfig();
  const missingEnv = [];
  if (!cfg.metaAppId) missingEnv.push('META_APP_ID');
  if (!cfg.metaAppSecret) missingEnv.push('META_APP_SECRET');
  if (!cfg.embeddedSignupConfigId) missingEnv.push('META_EMBEDDED_SIGNUP_CONFIG_ID');

  return {
    enabled: missingEnv.length === 0,
    appId: cfg.metaAppId,
    configId: cfg.embeddedSignupConfigId,
    apiVersion: cfg.apiVersion,
    missingEnv,
  };
}

/** Legacy global check — prefer isOrgWhatsAppConfigured(orgId) for multi-tenant. */
export function isWhatsAppConfigured() {
  const { token, phoneNumberId, dryRun } = getWhatsAppConfig();
  return Boolean(token && phoneNumberId && !dryRun);
}