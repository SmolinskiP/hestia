import { useEffect, useRef, useState } from "preact/hooks";
import { trackDrag } from "./drag";

/**
 * Horizontal drag slider. `onInput` follows the pointer, `onChange` fires once on release
 * (that is when the service gets called, so a drag does not flood Home Assistant).
 */
export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  track?: string;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const { min, max, step = 1 } = props;
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const active = useRef<(() => void) | null>(null);
  useEffect(() => () => active.current?.(), []);

  const at = (x: number) => {
    const r = ref.current!.getBoundingClientRect();
    const raw = min + ((x - r.left) / r.width) * (max - min);
    return Math.min(max, Math.max(min, Math.round(raw / step) * step));
  };

  const value = drag ?? props.value;
  const pct = ((value - min) / (max - min || 1)) * 100;
  return (
    <div class={"slider" + (props.disabled ? " is-disabled" : "") + (drag !== null ? " is-dragging" : "")}>
      <div class="slider-head">
        <span class="slider-label">{props.label}</span>
        <span class="slider-value">{props.format ? props.format(value) : value}</span>
      </div>
      <div
        class="slider-track"
        ref={ref}
        style={props.track ? { "--track": props.track } : undefined}
        onPointerDown={e => {
          if (props.disabled || e.button !== 0 || active.current) return;
          e.preventDefault();
          setDrag(at(e.clientX));
          active.current = trackDrag(e, {
            move: x => setDrag(at(x)),
            up: x => {
              active.current = null;
              props.onChange(at(x));
              setDrag(null);
            },
            cancel: () => {
              active.current = null;
              setDrag(null);
            },
          });
        }}
      >
        <div class="slider-fill" style={{ width: `${pct}%` }} />
        <div class="slider-thumb" style={{ left: `${pct}%` }} />
      </div>
    </div>
  );
}
