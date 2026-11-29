import * as crmModel from '../models/crmModel.js';
import { getSuggestionsForMain } from '../data/salonServiceSuggestions.js';
import * as guestCatalogModel from '../models/guestCatalogModel.js';
import * as platformServiceSuggestionModel from '../models/platformServiceSuggestionModel.js';

export async function getAiStudio(orgId) {
  const lapsed = await crmModel.countLapsedCustomers(orgId, 60);

  const insights = [
    {
      id: 'i1',
      title: `Win back ${lapsed} lapsed regulars`,
      text: 'Regulars with 3+ visits have not returned in 60 days. A targeted WhatsApp offer can re-activate them.',
      impact: lapsed > 0 ? `~${lapsed * 1200} INR` : '—',
    },
    {
      id: 'i2',
      title: 'Fill mid-week idle slots',
      text: 'Promote off-peak pricing Tuesday–Wednesday afternoon from live calendar data.',
      impact: '+bookings',
    },
    {
      id: 'i3',
      title: 'Deposit for first-time colour',
      text: 'UPI deposit on first colour bookings reduces no-shows.',
      impact: 'lower no-shows',
    },
  ];

  return {
    insights,
    menuBuilder: true,
    voiceLive: true,
    automations: {
      voice: true,
      autobook: true,
      noshow: true,
      reactivate: true,
      reviews: false,
      upsell: true,
    },
    transcript: [
      { who: 'ai', text: 'Namaskara! How may I help you today?', lang: 'Kannada' },
      { who: 'caller', text: 'Haircut tomorrow evening?' },
    ],
  };
}

export async function getServiceSuggestionsForMain(mainSlug, vertical = 'SALON') {
  const mains = (await guestCatalogModel.listPlatformCategories(vertical)).filter((r) => !r.parent_slug);
  const slug = String(mainSlug ?? '').trim().toLowerCase();
  const main = mains.find((m) => m.slug.toLowerCase() === slug);
  if (!main) {
    const err = new Error('Unknown main category');
    err.status = 404;
    throw err;
  }
  let rows = await platformServiceSuggestionModel.listServiceSuggestions(vertical, slug);
  if (!rows.length) {
    rows = getSuggestionsForMain(slug).map((s, i) => ({
      name: s.name,
      durationMinutes: s.durationMinutes,
      price: s.price,
      description: s.description ?? '',
      imageUrl: s.imageUrl ?? '',
      sortOrder: i,
    }));
  }
  const suggestions = rows.map((s) => ({
    name: s.name,
    durationMinutes: s.durationMinutes,
    price: s.price,
    description: s.description ?? '',
    imageUrl: s.imageUrl ?? '',
    guestMainSlug: main.slug,
    category: main.label,
  }));
  return { mainSlug: main.slug, mainLabel: main.label, suggestions };
}