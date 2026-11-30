export type WaMessage = {
  id: string;
  direction: 'inbound' | 'outbound';
  type: 'text' | 'template';
  body: string;
  timestamp: number;
  status?: 'sent' | 'delivered' | 'read' | 'received' | 'failed';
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
    text: 'Hi {name}! Your appointment at {salon} is confirmed. Reply if you need to reschedule.',
  },
  {
    id: 'slot_reminder',
    label: 'Slot Reminder',
    text: 'Reminder from {salon}: Your stylist is ready for you today. See you soon!',
  },
  {
    id: 'winback_20',
    label: '20% Win-Back',
    text: 'Hi {name}! Enjoy 20% OFF facial & hair spa this week at {salon}. Book on our Smart Link.',
  },
  {
    id: 'upi_deposit',
    label: 'UPI Deposit',
    text: 'Hi {name}, to lock your bridal/colour slot at {salon}, please complete the ₹200 refundable deposit.',
  },
];