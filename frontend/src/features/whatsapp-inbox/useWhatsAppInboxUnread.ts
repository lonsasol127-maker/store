import { useTenant } from '@/context/TenantContext';
import { apiFetch } from '@/lib/api';
import { ROUTE_PERMISSIONS } from '@/lib/routeAccess';
import { canAccessPath } from '@lon-crm/shared';
import { useCallback, useEffect, useState } from 'react';
import { WA_INBOX_UNREAD_EVENT } from './waInboxEvents';

export function useWhatsAppInboxUnread() {
  const { ready, role, staffAccess } = useTenant();
  const [unread, setUnread] = useState(0);
  const canReadInbox = Boolean(
    role && canAccessPath(role, '/inbox', staffAccess, ROUTE_PERMISSIONS),
  );

  const refresh = useCallback(async () => {
    if (!ready || !canReadInbox) {
      setUnread(0);
      return;
    }
    const res = await apiFetch('/whatsapp/inbox/summary');
    if (res.ok) {
      const json = await res.json();
      setUnread(Number(json.unreadTotal) || 0);
      return;
    }
    setUnread(0);
  }, [ready, canReadInbox]);

  useEffect(() => {
    void refresh();
    const onCustom = (e: Event) => {
      const n = (e as CustomEvent<{ count: number }>).detail?.count;
      if (typeof n === 'number') setUnread(n);
    };
    window.addEventListener(WA_INBOX_UNREAD_EVENT, onCustom);
    const interval = window.setInterval(() => void refresh(), 45_000);
    return () => {
      window.removeEventListener(WA_INBOX_UNREAD_EVENT, onCustom);
      window.clearInterval(interval);
    };
  }, [refresh]);

  return unread;
}