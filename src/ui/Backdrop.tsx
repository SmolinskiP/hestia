import { useEffect, useRef } from "preact/hooks";
import type { Theme } from "../themes";

/** Theme-neutral background layers; each theme decides which ones it shows and how. */
export function Backdrop({ theme, effects }: { theme: Theme; effects: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!effects || !theme.ambient || !ref.current) return;
    return theme.ambient(ref.current);
  }, [theme, effects]);

  return (
    <div class={"backdrop" + (effects ? " fx" : "")} ref={ref} aria-hidden="true">
      {theme.backdrop.map(c => (
        <div key={c} class={c} />
      ))}
    </div>
  );
}
