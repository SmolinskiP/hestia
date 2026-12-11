// Wallpaper Engine passes no mouse wheel to a wallpaper, so the pointer scrolls instead: near the top or
// bottom edge of anything that scrolls (a window, a list, the board while editing) it moves that way,
// faster the closer it is to the edge.

/** The edge zone: this share of the scroller's height, at most this many px. */
const EDGE = 0.2;
const EDGE_MAX_PX = 90;
/** px per second at the very edge (by time, so the wallpaper's frame-rate limit doesn't slow it). */
const SPEED = 900;

/** The nearest element under the pointer that can scroll vertically. */
function scrollerAt(target: EventTarget | null): HTMLElement | null {
  for (let el = target instanceof Element ? target : null; el && el !== document.documentElement; el = el.parentElement) {
    if (!(el instanceof HTMLElement) || el.scrollHeight <= el.clientHeight + 1) continue;
    const o = getComputedStyle(el).overflowY;
    if (o === "auto" || o === "scroll") return el;
  }
  return null;
}

/** Speed for a pointer at `y` (client px) over `el`: negative up, positive down, 0 outside the edges. */
export function edgeSpeed(top: number, height: number, y: number): number {
  const zone = Math.min(EDGE * height, EDGE_MAX_PX);
  if (zone <= 0) return 0;
  if (y > top + height - zone) return SPEED * Math.min(1, (y - (top + height - zone)) / zone);
  if (y < top + zone) return -SPEED * Math.min(1, (top + zone - y) / zone);
  return 0;
}

/** Sliders and bars being dragged move a value; nothing scrolls under them. */
const DRAGGABLE = ".slider-track, .slider, .tile-bar";

export function installEdgeScroll() {
  let el: HTMLElement | null = null;
  let v = 0;
  let raf = 0;
  let last = 0;
  let at = 0;
  let x = 0;
  let y = 0;
  let held = false;
  const tick = (now: number) => {
    raf = 0;
    if (!v || !el || !el.isConnected || held) return;
    // Something (a window) came over the scroller under a still pointer: stop.
    const top = document.elementFromPoint(x, y);
    if (!top || !el.contains(top)) {
      v = 0;
      return;
    }
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    // Fractions add up here; scrollTop alone would round small steps away. At an end it stops, and the
    // next move of the pointer starts it again.
    at += (v * Math.min(100, now - (last || now))) / 1000;
    at = Math.min(Math.max(0, at), max);
    last = now;
    el.scrollTop = at;
    if ((v > 0 && at >= max) || (v < 0 && at <= 0)) return;
    raf = requestAnimationFrame(tick);
  };
  document.addEventListener(
    "pointermove",
    e => {
      x = e.clientX;
      y = e.clientY;
      if (held) return;
      const s = scrollerAt(e.target);
      const r = s?.getBoundingClientRect();
      const speed = s && r ? edgeSpeed(r.top, r.height, e.clientY) : 0;
      if (s !== el || (speed && !raf)) {
        el = s;
        at = s?.scrollTop ?? 0;
        last = 0;
      }
      v = speed;
      if (v && !raf) raf = requestAnimationFrame(tick);
    },
    { passive: true },
  );
  // A press on a slider pauses scrolling at once, until it is released.
  const down = (e: Event) => {
    if (e.target instanceof Element && e.target.closest(DRAGGABLE)) {
      held = true;
      v = 0;
    }
  };
  const up = () => (held = false);
  document.addEventListener("pointerdown", down, true);
  document.addEventListener("mousedown", down, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("mouseup", up, true);
  window.addEventListener("pointercancel", up, true);
  document.addEventListener("pointerleave", () => (v = 0));
  window.addEventListener("blur", () => {
    v = 0;
    held = false;
  });
}
