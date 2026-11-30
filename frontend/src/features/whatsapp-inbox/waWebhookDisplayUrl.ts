import { WHATSAPP_WEBHOOK_CALLBACK_URL } from '@lon-crm/shared';

/** Customer-facing Meta callback — always the LonSa production URL. */
export function resolveWhatsAppWebhookDisplayUrl(_fromApi?: string | null): string {
  return WHATSAPP_WEBHOOK_CALLBACK_URL;
}

export { WHATSAPP_WEBHOOK_CALLBACK_URL };