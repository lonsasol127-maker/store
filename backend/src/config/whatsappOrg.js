import { getOrganizationRow } from '../models/crmModel.js';
import { decryptSecret } from '../lib/secretBox.js';
import { getWhatsAppConfig } from './whatsapp.js';

/**
 * Resolved Meta Cloud API credentials for one salon (org).
 * Each org stores phoneNumberId, wabaId, and encrypted cloudToken in organization.settings.whatsapp.
 * Platform env supplies defaults for legacy single-tenant and shared webhook verify token.
 */
export async function getOrgWhatsAppRuntime(orgId) {
  const platform = getWhatsAppConfig();
  let wa = {};
  if (orgId) {
    const org = await getOrganizationRow(orgId);
    wa =
      org?.settings?.whatsapp && typeof org.settings.whatsapp === 'object' ? org.settings.whatsapp : {};
  }

  const orgToken = decryptSecret(wa.cloudToken);
  const orgPhone = String(wa.phoneNumberId ?? '').trim();
  const orgWaba = String(wa.wabaId ?? '').trim();

  const token = orgToken || platform.token;
  const phoneNumberId = orgPhone || platform.phoneNumberId;
  const businessAccountId = orgWaba || platform.businessAccountId;

  const platformDryRun = platform.dryRun;
  const missingCreds = !token || !phoneNumberId;
  const dryRun = platformDryRun || missingCreds;

  const orgTemplates =
    wa.templates && typeof wa.templates === 'object' ? wa.templates : {};
  const templates = {
    appointmentConfirmed:
      String(orgTemplates.appointmentConfirmed ?? '').trim() || platform.templates.appointmentConfirmed,
    appointmentReminder:
      String(orgTemplates.appointmentReminder ?? '').trim() || platform.templates.appointmentReminder,
    marketing: String(orgTemplates.marketing ?? '').trim() || platform.templates.marketing,
    utility: String(orgTemplates.utility ?? '').trim() || platform.templates.utility,
  };

  return {
    token,
    phoneNumberId,
    businessAccountId,
    apiVersion: platform.apiVersion,
    defaultLanguage: platform.defaultLanguage,
    verifyToken: platform.verifyToken,
    dryRun,
    templates,
    orgCredentials: {
      accessTokenSaved: Boolean(orgToken),
      phoneNumberIdSaved: Boolean(orgPhone),
      wabaIdSaved: Boolean(orgWaba),
    },
  };
}

export async function isOrgWhatsAppConfigured(orgId) {
  const cfg = await getOrgWhatsAppRuntime(orgId);
  return Boolean(cfg.token && cfg.phoneNumberId && !cfg.dryRun);
}