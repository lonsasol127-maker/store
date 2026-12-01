import { useEffect, useRef, useState } from 'react';

type Props = {
  value: number;
  durationMs?: number;
  format?: (n: number) => string;
  className?: string;
};

/**
 * Smooth ease-out numeric count-up from previous value whenever target `value` updates.
 */
export function AnimatedNumber({ value, durationMs = 680, format, className }: Props) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(safeTarget);
  const fromRef = useRef<number>(0);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      fromRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }

    const startVal = hasMountedRef.current ? fromRef.current : 0;
    hasMountedRef.current = true;

    if (startVal === safeTarget) {
      setDisplay(safeTarget);
      return;
    }

    let raf = 0;
    const startedAt = performance.now();

    function step(now: number) {
      const elapsed = now - startedAt;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (safeTarget - startVal) * eased;
      fromRef.current = current;
      setDisplay(current);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        fromRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    }

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [safeTarget, durationMs]);

  const text = format ? format(display) : Math.round(display).toLocaleString('en-IN');
  return <span className={className}>{text}</span>;
}
