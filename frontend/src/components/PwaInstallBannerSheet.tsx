import { usePwaInstall } from '@/hooks/usePwaInstall';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useEffect, useState } from 'react';

const DISMISS_KEY = 'lonsa_owner_pwa_install_dismissed';

function isMobileOrTabletViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(max-width: 900px)').matches ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function PwaInstallBannerSheet() {
  const { canInstall, installApp, isStandalone } = usePwaInstall();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isStandalone) {
      setOpen(false);
      return;
    }

    const maybeShow = () => {
      try {
        if (localStorage.getItem(DISMISS_KEY) === '1') return;
      } catch {
        /* ignore */
      }
      if (isMobileOrTabletViewport()) {
        setOpen(true);
      }
    };

    const timer = window.setTimeout(maybeShow, 800);
    window.addEventListener('resize', maybeShow);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', maybeShow);
    };
  }, [isStandalone, canInstall]);

  if (!open || isStandalone) return null;

  const ios = isIosDevice();

  function dismiss() {
    setOpen(false);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-[2px] md:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-5 text-[#14171f] shadow-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2a1520] text-[#d67aa8]">
              <Smartphone size={20} />
            </span>
            <div>
              <h2 id="pwa-install-sheet-title" className="text-base font-bold leading-tight">
                Install LonSa Manager App
              </h2>
              <p className="text-xs text-[#6b7280]">
                Full-screen salon dashboard on your {ios ? 'iPhone' : 'phone'}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-[#6b7280] hover:bg-black/5"
            aria-label="Close install prompt"
            onClick={dismiss}
          >
            <X size={18} />
          </button>
        </div>

        {canInstall ? (
          <button
            type="button"
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2a1520] px-4 py-3 text-sm font-semibold text-white hover:opacity-95"
            onClick={() => {
              void installApp().then((accepted) => {
                if (accepted) dismiss();
              });
            }}
          >
            <Download size={16} />
            Install app now
          </button>
        ) : null}

        <div className="space-y-2 rounded-xl bg-[#f8f5f7] p-3 text-xs leading-relaxed text-[#374151]">
          {!ios ? (
            <p>
              <strong>Android (Chrome):</strong> Tap the <strong>⋮</strong> menu in the top-right corner, then tap{' '}
              <strong>Install app</strong> or <strong>Add to Home screen</strong>.
            </p>
          ) : null}
          <p className="flex items-start gap-1.5">
            <Share size={14} className="mt-0.5 shrink-0 text-[#2a1520]" />
            <span>
              <strong>iPhone / iPad (Safari):</strong> Tap the <strong>Share</strong> button at the bottom, then tap{' '}
              <strong>Add to Home Screen</strong>.
            </span>
          </p>
        </div>

        <button
          type="button"
          className="mt-3 w-full rounded-xl border border-black/10 px-4 py-2.5 text-xs font-semibold text-[#374151] hover:bg-black/5"
          onClick={dismiss}
        >
          Not now
        </button>
      </div>
    </div>
  );
}
