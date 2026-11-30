import type { WaInboxThread } from './waInboxTypes';
import { publishInboxUnread } from './waInboxEvents';

export function countUnread(threads: WaInboxThread[]) {
  return threads.reduce((s, t) => s + (t.unreadCount || 0), 0);
}

export function waTimeAgo(ts?: number) {
  if (!ts) return '';
  const d = Date.now() - ts;
  if (d < 60_000) return 'Just now';
  if (d < 3_600_000) return `${Math.floor(d / 60_000)}m`;
  if (d < 86_400_000) return new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (d < 172_800_000) return 'Yesterday';
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function waWindowOpen(th?: WaInboxThread | null) {
  return Boolean(th?.lastInboundAt && Date.now() - th.lastInboundAt < 86_400_000);
}

export function syncInboxUnread(threads: WaInboxThread[]) {
  publishInboxUnread(countUnread(threads));
}