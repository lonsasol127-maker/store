import { useEffect, useRef, useState } from 'react';

function slideIndexFromScroll(track: HTMLDivElement): number {
  const slides = track.children;
  if (!slides.length) return 0;
  const center = track.scrollLeft + track.clientWidth / 2;
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < slides.length; i++) {
    const el = slides[i] as HTMLElement;
    const mid = el.offsetLeft + el.offsetWidth / 2;
    const dist = Math.abs(center - mid);
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

function scrollToSlide(track: HTMLDivElement, index: number, behavior: ScrollBehavior = 'smooth') {
  const el = track.children[index] as HTMLElement | undefined;
  if (!el) return;
  track.scrollTo({ left: el.offsetLeft, behavior });
}

/** Auto-advance horizontal guest carousels; pauses while the user swipes. */
export function useGuestCarouselAuto(slideCount: number, intervalMs = 60_000) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const pausedRef = useRef(false);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || slideCount <= 1) {
      setActiveIndex(0);
      return;
    }

    const onScroll = () => setActiveIndex(slideIndexFromScroll(track));

    const pause = () => {
      pausedRef.current = true;
    };
    const resumeAfterDelay = () => {
      window.setTimeout(() => {
        pausedRef.current = false;
      }, 5000);
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('touchstart', pause, { passive: true });
    track.addEventListener('pointerdown', pause);
    track.addEventListener('touchend', resumeAfterDelay, { passive: true });
    track.addEventListener('pointerup', resumeAfterDelay);
    track.addEventListener('pointercancel', resumeAfterDelay);

    onScroll();

    const timer = window.setInterval(() => {
      if (pausedRef.current) return;
      const cur = slideIndexFromScroll(track);
      const next = (cur + 1) % slideCount;
      scrollToSlide(track, next, 'smooth');
    }, intervalMs);

    return () => {
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('touchstart', pause);
      track.removeEventListener('pointerdown', pause);
      track.removeEventListener('touchend', resumeAfterDelay);
      track.removeEventListener('pointerup', resumeAfterDelay);
      track.removeEventListener('pointercancel', resumeAfterDelay);
      clearInterval(timer);
    };
  }, [slideCount, intervalMs]);

  return { trackRef, activeIndex };
}