/** Core salon WhatsApp templates (single source of truth for Meta creation, dry-run, and defaults). */

export function buildCoreSalonTemplates({ salonName = 'Glow Salon', guestUrl = 'https://www.lonsa.in/s/your-salon' } = {}) {
  return [
    {
      key: 'appointmentConfirmed',
      name: 'appointment_confirmed',
      category: 'UTILITY',
      label: 'Booking confirmation',
      description: 'Sent automatically when an appointment is booked.',
      body:
        'Hi {{1}}, your {{2}} appointment at {{4}} is confirmed for {{3}}.\n\nView or manage your booking details: {{5}}.',
      bodyExamples: ['Priya', 'Haircut & Styling', 'Tue, 2 Dec, 4:00 PM', salonName, guestUrl],
    },
    {
      key: 'appointmentReminder',
      name: 'appointment_reminder',
      category: 'UTILITY',
      label: 'Appointment reminder',
      description: 'Sent day-before and ~1 hour before scheduled visits.',
      body:
        'Hi {{1}}, this is a reminder for your {{2}} appointment at {{4}} on {{3}}.\n\nView or reschedule your booking: {{5}}.',
      bodyExamples: ['Priya', 'Haircut & Styling', 'Tue, 2 Dec, 4:00 PM', salonName, guestUrl],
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
        `20% off hair & skin services this week at ${salonName} — book your slot: ${guestUrl}`,
      ],
    },
  ];
}

/** Extract sorted unique 1-based {{n}} indices from template text. */
export function extractTemplateVarIndices(text) {
  const matches = String(text ?? '').matchAll(/\{\{(\d+)\}\}/g);
  const set = new Set();
  for (const m of matches) {
    const n = Number(m[1]);
    if (Number.isInteger(n) && n > 0) set.add(n);
  }
  return [...set].sort((a, b) => a - b);
}
