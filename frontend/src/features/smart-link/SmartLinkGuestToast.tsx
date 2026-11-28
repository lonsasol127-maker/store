import { useSmartLinkGuestSettingsContext } from './SmartLinkGuestSettingsContext';

export function SmartLinkGuestToast() {
  const { message } = useSmartLinkGuestSettingsContext();
  if (!message) return null;
  return <p className="smart-link-guest-toast">{message}</p>;
}