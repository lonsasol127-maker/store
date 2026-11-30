/** Copy for Meta template variable {{2}} in broadcasts ({{1}} = customer name from CRM). */

export type BroadcastPreset = {
  id: string;
  label: string;
  category: 'MARKETING' | 'UTILITY';
  offer: string;
  /** Visual card in Marketing broadcast UI */
  card?: {
    tag: string;
    headline: string;
    accentClass: string;
    emoji: string;
    metaImageHint: string;
    /** UI + Meta header preview (swap JPG/PNG in public/marketing/wa-presets/) */
    coverSrc?: string;
  };
};

export function marketingPresetCoverSrc(presetId: string, coverSrc?: string) {
  return coverSrc ?? `/marketing/wa-presets/${presetId}.svg`;
}

export const BROADCAST_OFFER_PRESETS: BroadcastPreset[] = [
  {
    id: 'week-offer',
    label: 'Weekly glow (20% off)',
    category: 'MARKETING',
    offer:
      '✨ 20% off selected services this week! Open your salon Smart Link → log in with mobile → pick a slot in one tap.',
    card: {
      tag: 'Weekly offer',
      headline: '20% off — book on Smart Link',
      accentClass: 'from-[#D13095]/25 via-violet-500/15 to-sky-500/20',
      emoji: '✨',
      metaImageHint: 'Hero banner: model hair + “20% OFF” text (800×418)',
      coverSrc: '/marketing/wa-presets/week-offer.svg',
    },
  },
  {
    id: 'win-back',
    label: 'Win-back — we miss you',
    category: 'MARKETING',
    offer:
      'We miss you at the salon 💛 15% off your return visit. Smart Link → login → book your favourite stylist today.',
    card: {
      tag: 'Win-back',
      headline: 'Come back — 15% on Smart Link',
      accentClass: 'from-amber-400/25 via-orange-300/15 to-rose-400/20',
      emoji: '💛',
      metaImageHint: 'Warm portrait + “We miss you” typography',
      coverSrc: '/marketing/wa-presets/win-back.svg',
    },
  },
  {
    id: 'weekend-slots',
    label: 'Weekend slots open',
    category: 'MARKETING',
    offer:
      'Weekend slots just opened! Use Smart Link to see live timings, log in, and confirm your chair before they fill.',
    card: {
      tag: 'Availability',
      headline: 'Weekend slots on Smart Link',
      accentClass: 'from-sky-400/25 via-cyan-300/15 to-emerald-400/20',
      emoji: '📅',
      metaImageHint: 'Calendar / weekend vibe salon interior',
      coverSrc: '/marketing/wa-presets/weekend-slots.svg',
    },
  },
  {
    id: 'festive',
    label: 'Festive glow-up',
    category: 'MARKETING',
    offer:
      '🪔 Festive glow-up: complimentary add-on with any facial. Smart Link → login → choose “Festive facial” package.',
    card: {
      tag: 'Festive',
      headline: 'Festive offer + Smart Link',
      accentClass: 'from-violet-600/20 via-fuchsia-500/15 to-amber-400/25',
      emoji: '🪔',
      metaImageHint: 'Festive lights + skincare flat-lay',
      coverSrc: '/marketing/wa-presets/festive.svg',
    },
  },
  {
    id: 'bridal',
    label: 'Bridal packages',
    category: 'MARKETING',
    offer:
      'Bridal season is here 👰 Free consultation + package pricing on Smart Link. Log in, tap Packages, and reserve your date.',
    card: {
      tag: 'Bridal',
      headline: 'Bridal — book via Smart Link',
      accentClass: 'from-rose-300/30 via-pink-200/20 to-white/40',
      emoji: '👰',
      metaImageHint: 'Bridal hair / makeup shot (soft pink)',
      coverSrc: '/marketing/wa-presets/bridal.svg',
    },
  },
  {
    id: 'new-service',
    label: 'New service launch',
    category: 'MARKETING',
    offer:
      'NEW: Keratin ritual now live ✂️ Intro price this month only. Smart Link → Services → book keratin in 3 taps.',
    card: {
      tag: 'New launch',
      headline: 'New service on Smart Link',
      accentClass: 'from-ink/10 via-sky2/20 to-violet-500/15',
      emoji: '✂️',
      metaImageHint: 'Before/after hair or treatment close-up',
      coverSrc: '/marketing/wa-presets/new-service.svg',
    },
  },
  {
    id: 'membership',
    label: 'Loyalty / membership',
    category: 'MARKETING',
    offer:
      'VIP members: extra 10% on top of offers 💎 Open Smart Link → your profile → redeem member perks when you book.',
    card: {
      tag: 'Loyalty',
      headline: 'Member perks on Smart Link',
      accentClass: 'from-amber-500/20 via-yellow-300/15 to-ink/10',
      emoji: '💎',
      metaImageHint: 'Gold accent + salon logo on dark plum',
      coverSrc: '/marketing/wa-presets/membership.svg',
    },
  },
  {
    id: 'utility-hours',
    label: 'Utility — hours / info',
    category: 'UTILITY',
    offer: 'Salon update: see holiday timings and manage your booking on our Smart Link.',
  },
  {
    id: 'utility-thanks',
    label: 'Utility — thank you + rebook',
    category: 'UTILITY',
    offer: 'Thank you for visiting! Book your next appointment anytime on our Smart Link.',
  },
];

export const MARKETING_PRESETS = BROADCAST_OFFER_PRESETS.filter((p) => p.category === 'MARKETING');
export const UTILITY_PRESETS = BROADCAST_OFFER_PRESETS.filter((p) => p.category === 'UTILITY');

/** Sample bodies to paste when creating templates in Meta (Utility category). */
export const META_UTILITY_TEMPLATE_SAMPLES = {
  appointmentConfirmed: {
    name: 'appointment_confirmed',
    body: `Hi {{1}}, your {{2}} at {{4}} is confirmed for {{3}}.

View visit or book again: {{5}}`,
  },
  appointmentReminder: {
    name: 'appointment_reminder',
    body: `Hi {{1}}, reminder: {{2}} at {{4}} on {{3}}.

Reschedule or book another slot: {{5}}`,
  },
  salonUtility: {
    name: 'salon_utility',
    body: `Hi {{1}}, message from {{2}}: {{3}}`,
  },
};

/** Marketing templates — use IMAGE header in Meta for best results. */
export const META_MARKETING_TEMPLATE_SAMPLES = [
  {
    name: 'salon_marketing',
    header: 'IMAGE — salon offer banner (800×418 JPG/PNG)',
    body: `Hi {{1}} 👋

{{2}}

📲 *Smart Link* — your salon app to log in with mobile and book a slot anytime.`,
  },
  {
    name: 'salon_marketing_winback',
    header: 'IMAGE — “We miss you” creative',
    body: `{{1}}, we saved a chair for you ✨

{{2}}

Tap *Smart Link* to log in and book in under a minute.`,
  },
  {
    name: 'salon_marketing_festive',
    header: 'IMAGE — festive / seasonal campaign art',
    body: `Happy festivities {{1}}! 🪔

{{2}}

Book on *Smart Link*: login → pick service → confirm.`,
  },
];

export const META_MARKETING_TEMPLATE_SAMPLE = META_MARKETING_TEMPLATE_SAMPLES[0];

export function smartLinkUrl(orgSlug: string) {
  const slug = orgSlug.trim() || 'your-salon';
  return `https://www.lonsa.in/s/${encodeURIComponent(slug)}`;
}