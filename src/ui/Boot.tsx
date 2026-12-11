import { signal } from "@preact/signals";
import { useEffect, useState } from "preact/hooks";
import type { BootStep } from "../app";
import { t } from "../i18n";
import { play } from "../sound";
import { activeValues, type Theme } from "../themes";
import { TypeText } from "./TypeText";

const MIN_SHOW_MS = 1400;

/** Bumped to play the start-up sequence again (settings: "Show"), with the steps of the last real start. */
export const bootReplay = signal(0);

/** Start-up overlay listing real connection steps; themes style it (Archive: terminal bands). */
export function Boot({ theme, steps, done, onGone }: { theme: Theme; steps: BootStep[]; done: boolean; onGone: () => void }) {
  const [t0] = useState(() => performance.now());
  const speed = activeValues.value.typeSpeed;
  const cps = theme.typeCps * (typeof speed === "number" ? speed / 100 : 1);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!done || leaving) return;
    const wait = Math.max(0, MIN_SHOW_MS - (performance.now() - t0)) + 500;
    const id = setTimeout(() => setLeaving(true), wait);
    return () => clearTimeout(id);
  }, [done]);

  // A tick for each step that resolves, the start sound as the overlay slides away.
  const resolved = steps.filter(s => s.state !== "wait").length;
  useEffect(() => {
    if (resolved) play("bootline");
  }, [resolved]);

  useEffect(() => {
    if (!leaving) return;
    play("boot");
    const id = setTimeout(onGone, 900);
    return () => clearTimeout(id);
  }, [leaving]);

  return (
    <div class={"boot" + (leaving ? " is-leaving" : "")} aria-hidden="true">
      <div class="boot-bands">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ "--i": i }} />
        ))}
      </div>
      <div class="boot-body">
        <div class="boot-head">
          <span class="sq" />
          <TypeText text={theme.bootTitle} cps={cps} />
          <span class="boot-cursor" />
        </div>
        <div class="boot-rule" />
        {steps.map((s, i) => (
          <div class={`boot-row is-${s.state}`} key={i}>
            <span class="boot-label">
              <TypeText text={s.label.toUpperCase()} cps={cps} />
            </span>
            <span class="boot-dots" />
            <span class="boot-result">{s.state === "wait" ? t("boot.wait") : s.result}</span>
          </div>
        ))}
        {done && (
          <div class="boot-row is-final">
            <span class="boot-label">{t("boot.ready").toUpperCase()}</span>
          </div>
        )}
      </div>
    </div>
  );
}
