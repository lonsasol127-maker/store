import { DEFAULT_GUEST_APP_SEAL, effectiveGuestAppSealUrl } from './customerSalonBranding';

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

function setHeadLink(rel: string, href: string, type?: string) {
  const selector = rel === 'icon' ? 'link[rel="icon"]' : `link[rel="${rel}"]`;
  let link = document.querySelector<HTMLLinkElement>(selector);
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
  if (type) link.type = type;
}

/** Per-salon PWA title; tab/install icon uses the shared platform guest logo when provided. */
export function applyGuestWebAppMeta(
  salonName: string,
  opts?: { themeColor?: string; logoUrl?: string | null },
) {
  const themeColor = opts?.themeColor ?? '#D13095';
  const title = salonName.trim() || 'Salon app';
  document.title = title;

  const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
  if (appleTitle) appleTitle.content = title.slice(0, 24);

  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (theme) theme.content = themeColor;

  const logo = effectiveGuestAppSealUrl(opts?.logoUrl);
  const isDefault = logo === DEFAULT_GUEST_APP_SEAL;
  setHeadLink('icon', logo, isDefault ? undefined : 'image/png');
  setHeadLink('apple-touch-icon', logo);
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