/** Sidebar badge + cross-page unread sync (live API). */
export const WA_INBOX_UNREAD_EVENT = 'lonsa:wa-inbox-unread';

export function publishInboxUnread(count: number) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(WA_INBOX_UNREAD_EVENT, { detail: { count } }));
}