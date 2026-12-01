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
