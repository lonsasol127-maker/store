import { CORE_SALON_TEMPLATES, smartLinkUrl } from '@/features/marketing/waMarketingPresets';
import {
  templateBodyPreview,
  templateHasImageHeader,
  type MetaTemplateItem,
  type TemplatesApiResponse,
} from '@/features/marketing/WhatsAppTemplateManager';

export type SelectableMetaTemplate = {
  name: string;
  category: 'UTILITY' | 'MARKETING';
  language?: string;
  status: string;
  isApproved: boolean;
  isLiveSynced: boolean;
  bodyText: string;
  varCount: number;
  needsImageHeader: boolean;
};

function countTemplateVars(bodyText: string): number {
  const matches = bodyText.matchAll(/\{\{(\d+)\}\}/g);
  const seen = new Set<number>();
  for (const m of matches) {
    const n = Number(m[1]);
    if (Number.isInteger(n) && n > 0) seen.add(n);
  }
  return seen.size;
}

function statusSortRank(status: string): number {
  const s = status.toUpperCase();
  if (s === 'APPROVED') return 0;
  if (s === 'PENDING') return 1;
  if (s === 'REJECTED') return 2;
  return 3;
}

/**
 * Build Inbox template list directly from synced Meta WABA templates when available.
 * Only falls back to static core defaults when no live Meta templates have been synced yet.
 */
export function buildInboxTemplateOptions(tplData: TemplatesApiResponse | null): SelectableMetaTemplate[] {
  const live = tplData?.templates ?? [];
  if (live.length > 0) {
    const byName = new Map<string, MetaTemplateItem>();
    for (const t of live) {
      const prev = byName.get(t.name);
      if (!prev || String(t.status).toUpperCase() === 'APPROVED') {
        byName.set(t.name, t);
      }
    }

    return [...byName.values()]
      .map((t): SelectableMetaTemplate => {
        const status = String(t.status || 'UNKNOWN').toUpperCase();
        const cat = String(t.category || '').toUpperCase() === 'MARKETING' ? 'MARKETING' : 'UTILITY';
        const bodyText = templateBodyPreview(t);
        const varCount = t.name === 'hello_world' ? 0 : countTemplateVars(bodyText);
        return {
          name: t.name,
          category: cat,
          language: t.language,
          status,
          isApproved: status === 'APPROVED' || status === 'DRY_RUN',
          isLiveSynced: true,
          bodyText,
          varCount,
          needsImageHeader: templateHasImageHeader(t),
        };
      })
      .sort((a, b) => statusSortRank(a.status) - statusSortRank(b.status) || a.name.localeCompare(b.name));
  }

  const defaults: SelectableMetaTemplate[] = CORE_SALON_TEMPLATES.map((c) => ({
    name: c.name,
    category: c.category,
    language: 'en',
    status: tplData?.dryRun ? 'DRY_RUN' : 'DEFAULT',
    isApproved: true,
    isLiveSynced: false,
    bodyText: c.body,
    varCount: countTemplateVars(c.body),
    needsImageHeader: false,
  }));

  defaults.push({
    name: 'hello_world',
    category: 'UTILITY',
    language: 'en_US',
    status: tplData?.dryRun ? 'DRY_RUN' : 'DEFAULT',
    isApproved: true,
    isLiveSynced: false,
    bodyText:
      'Welcome and congratulations!! This message demonstrates your ability to send a WhatsApp message notification from the Cloud API.',
    varCount: 0,
    needsImageHeader: false,
  });

  return defaults;
}

export function pickDefaultInboxTemplate(
  options: SelectableMetaTemplate[],
  assigned?: TemplatesApiResponse['assigned'],
): SelectableMetaTemplate | null {
  if (!options.length) return null;
  const approved = options.filter((o) => o.isApproved);
  const preferredNames = [
    assigned?.appointmentReminder,
    assigned?.marketing,
    assigned?.appointmentConfirmed,
  ].filter(Boolean) as string[];

  for (const name of preferredNames) {
    const hit = approved.find((o) => o.name === name);
    if (hit) return hit;
  }
  return approved[0] ?? options[0];
}

export function renderInboxTemplatePreview({
  template,
  contactName,
  offerText,
  salonName,
  orgSlug,
}: {
  template: SelectableMetaTemplate | null;
  contactName?: string;
  offerText?: string;
  salonName: string;
  orgSlug: string;
}): string {
  if (!template?.bodyText) return '';
  const name = (contactName ?? '').trim() || 'Guest';
  const first = name.split(/\s+/)[0] || 'there';
  const guestUrl = smartLinkUrl(orgSlug);
  const cleanOffer =
    (offerText ?? '')
      .trim()
      .replace(/\{name\}/gi, first)
      .replace(/\{branch\}|\{salon\}/gi, salonName)
      .replace(/\{link\}|\{url\}/gi, guestUrl) ||
    `Book your next visit at ${salonName}: ${guestUrl}`;

  if (template.varCount === 1) {
    return template.bodyText.replace(/\{\{1\}\}/g, offerText?.trim() ? cleanOffer : name);
  }
  if (template.varCount === 2) {
    return template.bodyText.replace(/\{\{1\}\}/g, name).replace(/\{\{2\}\}/g, cleanOffer);
  }
  if (template.varCount === 3) {
    return template.bodyText
      .replace(/\{\{1\}\}/g, name)
      .replace(/\{\{2\}\}/g, salonName)
      .replace(/\{\{3\}\}/g, cleanOffer);
  }
  return template.bodyText
    .replace(/\{\{1\}\}/g, name)
    .replace(/\{\{2\}\}/g, 'Salon Appointment')
    .replace(/\{\{3\}\}/g, 'Tomorrow, 4:00 PM')
    .replace(/\{\{4\}\}/g, salonName)
    .replace(/\{\{5\}\}/g, guestUrl);
}
