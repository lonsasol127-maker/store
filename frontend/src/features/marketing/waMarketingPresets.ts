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
      'Hi {{1}}, your {{2}} at {{4}} is confirmed for {{3}}.\n\nView your visit or book again on our Smart Link: {{5}}.',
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
      'Hi {{1}}, reminder: your {{2}} at {{4}} is scheduled for {{3}}.\n\nManage your visit or book another slot: {{5}}.',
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
      'Hi {{1}} 👋\n\n{{2}}\n\nTap our Smart Link above to log in with your mobile and book your slot in seconds.',
    bodyExamples: [
      'Priya',
      'Treat yourself at Your Salon! Book your next hair, skin, or spa session in seconds: https://www.lonsa.in/s/your-salon',
    ],
  },
];

/** Clean salon marketing copy starters for {{2}} in marketing broadcasts. */
export const SALON_BOOKING_MARKETING_STARTERS: MarketingCopyStarter[] = [
  {
    id: 'book-visit',
    label: 'Book next visit',
    buildOffer: (salonName, guestUrl) =>
      `Ready for a fresh look at ${salonName}? Pick your service & favourite stylist and book your slot in 1 tap: ${guestUrl}`,
  },
  {
    id: 'win-back',
    label: 'We miss you (Win-back)',
    buildOffer: (salonName, guestUrl) =>
      `We miss seeing you at ${salonName}! Enjoy 15% off your return visit this week — book your slot here: ${guestUrl}`,
  },
  {
    id: 'special-offer',
    label: '20% off salon offer',
    buildOffer: (salonName, guestUrl) =>
      `Special salon offer at ${salonName}: 20% off selected hair & skin services this week! Reserve your slot now: ${guestUrl}`,
  },
];
