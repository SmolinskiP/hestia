import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { play } from "../sound";
import { t } from "../i18n";

export interface Reading {
  title: string;
  meta?: string;
  /** Plain paragraphs (a quote and its commentary). */
  parts?: string[];
  /** Sanitized article HTML. */
  html?: string;
  loading?: boolean;
}

/** The text window: a quote, or an article from a feed. */
export const reading = signal<Reading | null>(null);

/** Opens the window with `r`; returns it, so a later update can check the window still shows it. */
export function openReading(r: Reading): Reading {
  if (!reading.value) play("open");
  reading.value = r;
  return r;
}

/** Share of the window's height, at its top and bottom, where the pointer scrolls it. */
const EDGE = 0.2;
/** px per second at the very edge (by time, so the wallpaper's frame-rate limit doesn't slow it). */
const SPEED = 900;

/**
 * Wallpaper Engine passes no mouse wheel to a wallpaper, so the pointer scrolls: near the bottom of
 * the text it moves down, near the top up, faster the closer it is to the edge.
 */
export function useEdgeScroll(ref: { current: HTMLElement | null }, key: unknown) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let v = 0;
    let raf = 0;
    let last = 0;
    let at = 0;
    const tick = (now: number) => {
      raf = 0;
      if (!v) return;
      // Fractions add up here; scrollTop alone would round small steps away.
      at += (v * Math.min(100, now - (last || now))) / 1000;
      // Held at an end, it stays there, so turning back starts at once.
      at = Math.min(Math.max(0, at), Math.max(0, el.scrollHeight - el.clientHeight));
      last = now;
      el.scrollTop = at;
      raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const y = (e.clientY - r.top) / r.height;
      v = y > 1 - EDGE ? SPEED * ((y - (1 - EDGE)) / EDGE) : y < EDGE ? -SPEED * ((EDGE - y) / EDGE) : 0;
      if (v && !raf) {
        at = el.scrollTop;
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    const leave = () => (v = 0);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(raf);
    };
  }, [key]);
}

export function ReaderWindow() {
  const r = reading.value;
  const body = useRef<HTMLDivElement>(null);
  useEdgeScroll(body, r?.title ?? null);
  if (!r) return null;
  const close = () => {
    play("close");
    reading.value = null;
  };
  return (
    <div class="details-scrim" onPointerDown={e => e.target === e.currentTarget && close()}>
      <div class="details details--reader">
        <div class="details-head">
          <span class="sq" />
          <span class="details-title">{r.title}</span>
          {r.meta && <span class="details-state">{r.meta}</span>}
          <button class="details-close" onClick={close} aria-label={t("details.close")} />
        </div>
        <div class="details-body reader-body" ref={body}>
          {r.parts?.map((p, i) => (
            <p key={i} class={i === 0 ? "reader-lead" : undefined}>
              {p}
            </p>
          ))}
          {r.html && <div class="reader-html" dangerouslySetInnerHTML={{ __html: r.html }} />}
          {r.loading && <p class="details-note">…</p>}
        </div>
      </div>
    </div>
  );
}
