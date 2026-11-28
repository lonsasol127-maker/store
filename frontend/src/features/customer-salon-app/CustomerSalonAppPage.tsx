import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { CustomerSalonApp } from './CustomerSalonApp';
import { applyGuestManifest, registerGuestServiceWorker } from './guestPwa';

const GUEST_BODY_CLASS = 'csa-guest-active';

/** Guest-only route — no staff shell, no link back to CRM marketing site. */
export function CustomerSalonAppPage() {
  const { orgSlug = '' } = useParams<{ orgSlug: string }>();

  useEffect(() => {
    document.documentElement.classList.add(GUEST_BODY_CLASS);
    document.body.classList.add(GUEST_BODY_CLASS);
    return () => {
      document.documentElement.classList.remove(GUEST_BODY_CLASS);
      document.body.classList.remove(GUEST_BODY_CLASS);
    };
  }, []);

  useEffect(() => {
    if (!orgSlug) return;
    registerGuestServiceWorker();
    applyGuestManifest(orgSlug);
  }, [orgSlug]);

  return <CustomerSalonApp />;
}