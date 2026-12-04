export type WaMessage = {
  id: string;
  direction: 'inbound' | 'outbound';
  type: 'text' | 'template';
  body: string;
  timestamp: number;
  status?: 'sent' | 'delivered' | 'read' | 'received' | 'failed';
  errorMessage?: string;
};

export type WaInboxThread = {
  id: string;
  waId: string;
  contactName: string;
  phone: string;
  tier?: string;
  fav?: string;
  unreadCount: number;
  status: 'open' | 'resolved';
  lastInboundAt?: number;
  lastMessageAt?: number;
  lastMessage?: string;
  messages: WaMessage[];
};

export type WaQuickTemplate = {
  id: string;
  label: string;
  text: string;
};

export const WA_QUICK_TEMPLATES: WaQuickTemplate[] = [
  {
    id: 'booking_confirm',
    label: 'Booking Confirm',
    text: 'Hi {name}, your appointment at {salon} is confirmed! Reply here if you need to reschedule.',
  },
  {
    id: 'slot_reminder',
    label: 'Appointment Reminder',
    text: 'Hi {name}, friendly reminder for your upcoming appointment at {salon}. See you soon!',
  },
  {
    id: 'book_promo',
    label: 'Book Visit (Marketing)',
    text: 'Hi {name}! Ready for your next session at {salon}? Tap our Smart Link to pick your service and book your slot.',
  },
];
