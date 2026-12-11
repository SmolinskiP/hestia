import { useEffect, useRef, useState } from "preact/hooks";
import { trackDrag } from "../ui/drag";

/**
 * A draggable bar inside a tile: follows the pointer, calls `commit` once on release, and keeps the
 * click that ends a drag from reaching the tile.
 */
export function TileBar(props: { value: number; min: number; max: number; step?: number; usable: boolean; commit(v: number): void }) {
  const { min, max, step = 1 } = props;
  const [drag, setDrag] = useState<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const active = useRef<(() => void) | null>(null);
  const last = useRef(props.value);
  useEffect(() => () => active.current?.(), []);
  useEffect(() => {
    if (!props.usable) active.current?.();
  }, [props.usable]);

  const at = (x: number) => {
    if (!bar.current || max <= min) return last.current;
    const r = bar.current.getBoundingClientRect();
    const raw = min + ((x - r.left) / r.width) * (max - min);
    return (last.current = Math.min(max, Math.max(min, min + Math.round((raw - min) / step) * step)));
  };
  const onDown = (e: PointerEvent) => {
    if (!props.usable || e.button !== 0 || active.current) return;
    e.stopPropagation();
    e.preventDefault();
    setDrag(at(e.clientX));
    active.current = trackDrag(e, {
      move: x => setDrag(at(x)),
      up: x => {
        active.current = null;
        props.commit(at(x));
        setDrag(null);
      },
      cancel: () => {
        active.current = null;
        setDrag(null);
      },
    });
  };
  const shown = drag ?? props.value;
  const frac = max > min ? Math.min(1, Math.max(0, (shown - min) / (max - min))) : 0;
  return (
    <div
      class={"tile-bar" + (drag !== null ? " is-dragging" : "") + (props.usable ? "" : " is-static")}
      ref={bar}
      onPointerDown={onDown}
      onClick={e => e.stopPropagation()}
      role="slider"
      aria-valuenow={shown}
      aria-valuemin={min}
      aria-valuemax={max}
    >
      <div class="tile-bar-fill" style={{ width: `${(frac * 100).toFixed(1)}%` }} />
    </div>
  );
}

/** Small action buttons inside a tile; they never reach the tile's own click or hold. */
export function TileButtons(props: { items: { key: string; label: string; glyph: string; active?: boolean; disabled?: boolean; run(): void }[] }) {
  return (
    <div class="tile-btns" onPointerDown={e => e.stopPropagation()}>
      {props.items.map(b => (
        <button
          key={b.key}
          class={"tile-btn" + (b.active ? " is-active" : "")}
          title={b.label}
          aria-label={b.label}
          disabled={b.disabled}
          onClick={e => {
            e.stopPropagation();
            b.run();
          }}
        >
          {b.glyph}
        </button>
      ))}
    </div>
  );
}
