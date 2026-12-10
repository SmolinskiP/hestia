import { useRef, useState } from "preact/hooks";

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
  const pointer = useRef<number | null>(null);
  const cancel = () => {
    pointer.current = null;
    setDrag(null);
  };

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
          if (props.disabled || e.button !== 0 || pointer.current !== null) return;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          pointer.current = e.pointerId;
          setDrag(at(e.clientX));
        }}
        onPointerMove={e => e.pointerId === pointer.current && setDrag(at(e.clientX))}
        onPointerUp={e => {
          if (e.pointerId !== pointer.current) return;
          pointer.current = null;
          props.onChange(at(e.clientX));
          setDrag(null);
        }}
        onPointerCancel={e => e.pointerId === pointer.current && cancel()}
        onLostPointerCapture={e => e.pointerId === pointer.current && cancel()}
      >
        <div class="slider-fill" style={{ width: `${pct}%` }} />
        <div class="slider-thumb" style={{ left: `${pct}%` }} />
      </div>
    </div>
  );
}
