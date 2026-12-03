import { useEffect, useState } from 'react';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

declare global {
  interface Window {
    __lonsaBip?: BeforeInstallPromptEvent | null;
  }
}

export function usePwaInstall() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? (window.__lonsaBip ?? null) : null,
  );
  const [canInstall, setCanInstall] = useState<boolean>(() =>
    typeof window !== 'undefined' ? Boolean(window.__lonsaBip) : false,
  );

  useEffect(() => {
    const syncCaptured = () => {
      if (window.__lonsaBip) {
        setPromptEvent(window.__lonsaBip);
        setCanInstall(true);
      }
    };
    const onBip = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      window.__lonsaBip = bip;
      setPromptEvent(bip);
      setCanInstall(true);
    };
    const onInstalled = () => {
      window.__lonsaBip = null;
      setPromptEvent(null);
      setCanInstall(false);
    };

    syncCaptured();
    window.addEventListener('lonsa:bip', syncCaptured);
    window.addEventListener('beforeinstallprompt', onBip);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('lonsa:appinstalled', onInstalled);
    return () => {
      window.removeEventListener('lonsa:bip', syncCaptured);
      window.removeEventListener('beforeinstallprompt', onBip);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('lonsa:appinstalled', onInstalled);
    };
  }, []);

  async function installApp() {
    const activeEvent = promptEvent ?? (typeof window !== 'undefined' ? (window.__lonsaBip ?? null) : null);
    if (!activeEvent) return false;
    await activeEvent.prompt();
    const { outcome } = await activeEvent.userChoice;
    if (typeof window !== 'undefined') {
      window.__lonsaBip = null;
    }
    setCanInstall(false);
    setPromptEvent(null);
    return outcome === 'accepted';
  }

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  return { canInstall, installApp, isStandalone };
}