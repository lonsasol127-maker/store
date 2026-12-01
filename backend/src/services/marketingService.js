import { campaignStatusToApi } from '../lib/formatters.js';
import * as crmModel from '../models/crmModel.js';
import { getOrgWhatsAppRuntime, isOrgWhatsAppConfigured } from '../config/whatsappOrg.js';

export async function getMarketing(orgId) {
  const rows = await crmModel.listCampaigns(orgId);
  const whatsappRows = rows.filter((c) => c.channel === 'WhatsApp');
  const cfg = await getOrgWhatsAppRuntime(orgId);
  const whatsappReady = await isOrgWhatsAppConfigured(orgId);

  return {
    campaigns: rows.map((c) => ({
      id: c.id,
      channel: c.channel,
      audience: c.audience,
      status: campaignStatusToApi(c.status),
      reach: c.reach,
      sentAt: c.sent_label ?? '—',
      templateName: c.template_name ?? null,
    })),
    stats: {
      totalCampaigns: rows.length,
      whatsappCampaigns: whatsappRows.length,
      whatsappReady,
    },
    templates: {
      appointmentConfirmed: cfg.templates.appointmentConfirmed,
      appointmentReminder: cfg.templates.appointmentReminder,
      marketing: cfg.templates.marketing,
    },
    reviews: [],
  };
}