const SW_URL = '/sw.js';

export function guestManifestUrl(orgSlug: string) {
  return `/api/v1/public/guest/manifest.webmanifest?org=${encodeURIComponent(orgSlug)}`;
}

export function registerGuestServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(window.location.protocol)) return;
  void navigator.serviceWorker.register(SW_URL, { scope: '/' }).catch(() => {});
}

export function applyGuestManifest(orgSlug: string) {
  const href = guestManifestUrl(orgSlug);
  let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'manifest';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function applyGuestWebAppMeta(salonName: string, themeColor = '#D13095') {
  document.title = salonName.trim() || 'Salon app';
  const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
  if (appleTitle) appleTitle.content = (salonName.trim() || 'Salon').slice(0, 24);
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (theme) theme.content = themeColor;
}

export function isMobileGuestDevice() {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const narrow = window.matchMedia('(max-width: 900px)').matches;
  return coarse || narrow;
}

export function installPromptStorageKey(orgSlug: string) {
  return `csa_install_intro_${orgSlug}`;
}