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
        'Hi {{1}}, your {{2}} at {{4}} is confirmed for {{3}}.\n\nView your visit or book again on our Smart Link: {{5}}.',
      bodyExamples: ['Priya', 'Haircut & Styling', 'Tue, 2 Dec, 4:00 PM', salonName, guestUrl],
    },
    {
      key: 'appointmentReminder',
      name: 'appointment_reminder',
      category: 'UTILITY',
      label: 'Appointment reminder',
      description: 'Sent day-before and ~1 hour before scheduled appointments.',
      body:
        'Hi {{1}}, reminder: your {{2}} at {{4}} is scheduled for {{3}}.\n\nManage your visit or book another slot: {{5}}.',
      bodyExamples: ['Priya', 'Haircut & Styling', 'Tue, 2 Dec, 4:00 PM', salonName, guestUrl],
    },
    {
      key: 'marketing',
      name: 'salon_marketing',
      category: 'MARKETING',
      label: 'Marketing — Book appointment',
      description: 'Promotional broadcast inviting guests to book a slot via Smart Link.',
      body:
        'Hi {{1}} 👋\n\n{{2}}\n\nTap our Smart Link above to log in with your mobile and book your slot in seconds.',
      bodyExamples: [
        'Priya',
        `Treat yourself at ${salonName}! Book your next hair, skin, or spa session in seconds: ${guestUrl}`,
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
