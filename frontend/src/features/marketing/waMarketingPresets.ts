export type CoreSalonTemplateDef = {
  key: 'appointmentConfirmed' | 'appointmentReminder' | 'marketing';
  name: string;
  category: 'UTILITY' | 'MARKETING';
  label: string;
  description: string;
  body: string;
  bodyExamples: string[];
};

export type MarketingCopyStarter = {
  id: string;
  label: string;
  buildOffer: (salonName: string, guestUrl: string) => string;
};

export type SalonTemplateIdea = {
  name: string;
  label: string;
  category: 'MARKETING' | 'UTILITY';
  headerText: string;
  body: string;
  footerText: string;
  includeButton: boolean;
};

export function smartLinkUrl(orgSlug: string) {
  const slug = orgSlug.trim() || 'your-salon';
  return `https://www.lonsa.in/s/${encodeURIComponent(slug)}`;
}

/** The 3 core salon WhatsApp templates: booking confirmation, reminder, and marketing-to-book. */
export const CORE_SALON_TEMPLATES: CoreSalonTemplateDef[] = [
  {
    key: 'appointmentConfirmed',
    name: 'appointment_confirmed',
    category: 'UTILITY',
    label: 'Booking confirmation',
    description: 'Sent automatically when an appointment is booked.',
    body:
      'Hi {{1}}, your {{2}} appointment at {{4}} is confirmed for {{3}}.\n\nView or manage your booking details: {{5}}.',
    bodyExamples: [
      'Priya',
      'Haircut & Styling',
      'Tue, 2 Dec, 4:00 PM',
      'Your Salon',
      'https://www.lonsa.in/s/your-salon',
    ],
  },
  {
    key: 'appointmentReminder',
    name: 'appointment_reminder',
    category: 'UTILITY',
    label: 'Appointment reminder',
    description: 'Sent day-before and ~1 hour before scheduled visits.',
    body:
      'Hi {{1}}, this is a reminder for your {{2}} appointment at {{4}} on {{3}}.\n\nView or reschedule your booking: {{5}}.',
    bodyExamples: [
      'Priya',
      'Haircut & Styling',
      'Tue, 2 Dec, 4:00 PM',
      'Your Salon',
      'https://www.lonsa.in/s/your-salon',
    ],
  },
  {
    key: 'marketing',
    name: 'salon_marketing',
    category: 'MARKETING',
    label: 'Marketing — Book appointment',
    description: 'Promotional broadcast inviting guests to book via Smart Link.',
    body:
      'Hi {{1}} ✨\n\nWe have a special salon offer for you: {{2}}\n\nTreat yourself and reserve your next appointment online. Reply STOP to opt out.',
    bodyExamples: [
      'Priya',
      '20% off hair & skin services this week at Your Salon — book your slot: https://www.lonsa.in/s/your-salon',
    ],
  },
];

/** Clean salon marketing copy starters for {{2}} in marketing broadcasts. */
export const SALON_BOOKING_MARKETING_STARTERS: MarketingCopyStarter[] = [
  {
    id: 'book-visit',
    label: 'Book next visit',
    buildOffer: (salonName, guestUrl) =>
      `Enjoy priority booking for your next hair, skin, or spa session at ${salonName}. Reserve your slot: ${guestUrl}`,
  },
  {
    id: 'win-back',
    label: 'We miss you (Win-back)',
    buildOffer: (salonName, guestUrl) =>
      `15% off your return visit this week at ${salonName}! Book your slot here: ${guestUrl}`,
  },
  {
    id: 'special-offer',
    label: '20% off salon offer',
    buildOffer: (salonName, guestUrl) =>
      `20% off selected hair & skin services this week at ${salonName}! Reserve your chair now: ${guestUrl}`,
  },
];

/** Ready-to-submit Meta WhatsApp templates (compliant with Meta variable & opt-out rules). */
export const SALON_TEMPLATE_IDEAS: SalonTemplateIdea[] = [
  {
    name: 'festive_glow_offer',
    label: 'Festive Glow Offer',
    category: 'MARKETING',
    headerText: 'Festive Glow Offer',
    body:
      'Hi {{1}} ✨\n\nCelebrate with our seasonal salon glow package: {{2}}.\n\nReserve your preferred stylist slot before seats fill. Reply STOP to opt out.',
    footerText: 'Reply STOP to opt out',
    includeButton: true,
  },
  {
    name: 'we_miss_you_winback',
    label: 'Win-Back (Lapsed VIP)',
    category: 'MARKETING',
    headerText: 'We Miss You at Our Salon',
    body:
      'Hi {{1}}, it has been a while since your last visit! Enjoy a welcome-back treat: {{2}}.\n\nTap below to book your next appointment. Reply STOP to opt out.',
    footerText: 'Reply STOP to opt out',
    includeButton: true,
  },
  {
    name: 'bridal_trial_invite',
    label: 'Bridal & Party Makeover',
    category: 'MARKETING',
    headerText: 'Bridal & Party Styling',
    body:
      'Hi {{1}} 🌸\n\nWedding & celebration dates are filling fast: {{2}}.\n\nBook a private bridal or party makeup trial with our senior artists. Reply STOP to opt out.',
    footerText: 'Reply STOP to opt out',
    includeButton: true,
  },
  {
    name: 'weekend_hair_spa_combo',
    label: 'Weekend Hair Spa Combo',
    category: 'MARKETING',
    headerText: 'Weekend Hair & Spa',
    body:
      'Hi {{1}} 💇‍♀️\n\nTreat yourself this weekend: {{2}}.\n\nLimited weekend chairs available — reserve your time online. Reply STOP to opt out.',
    footerText: 'Reply STOP to opt out',
    includeButton: true,
  },
  {
    name: 'visit_feedback_thanks',
    label: 'Post-Visit Thank You',
    category: 'UTILITY',
    headerText: 'Thank You for Visiting',
    body:
      'Hi {{1}}, thank you for visiting us today! {{2}}.\n\nWe would love to see you again soon — tap below whenever you want to book your next visit.',
    footerText: 'Thank you for choosing us',
    includeButton: true,
  },
];
