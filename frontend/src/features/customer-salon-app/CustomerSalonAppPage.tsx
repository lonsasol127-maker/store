import { useEffect } from 'react';
import { CustomerSalonApp } from './CustomerSalonApp';

const GUEST_BODY_CLASS = 'csa-guest-active';

/** Guest-only route — no staff shell, no link back to CRM marketing site. */
export function CustomerSalonAppPage() {
  useEffect(() => {
    document.documentElement.classList.add(GUEST_BODY_CLASS);
    document.body.classList.add(GUEST_BODY_CLASS);
    return () => {
      document.documentElement.classList.remove(GUEST_BODY_CLASS);
      document.body.classList.remove(GUEST_BODY_CLASS);
    };
  }, []);

  return <CustomerSalonApp />;
}