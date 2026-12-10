import { useEffect, useState } from "preact/hooks";

/** Reveals text character by character at `cps` characters per second (0 = all at once). */
export function TypeText({ text, cps, onDone }: { text: string; cps: number; onDone?: () => void }) {
  const [n, setN] = useState(cps ? 0 : text.length);
  useEffect(() => {
    if (!cps) {
      setN(text.length);
      onDone?.();
      return;
    }
    setN(0);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(text.length, Math.floor(((performance.now() - t0) / 1000) * cps));
      setN(k);
      if (k < text.length) raf = requestAnimationFrame(tick);
      else onDone?.();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, cps]);
  return <>{text.slice(0, n)}</>;
}
