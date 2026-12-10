import { useRef, useState } from "preact/hooks";
import { isUnavailable } from "../ha/entities";
import { stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

function LightTile({ tile, ent, ctx }: TileProps) {
  const on = ent?.state === "on";
  const pct = on && ent ? Math.round(((ent.attributes.brightness ?? 255) / 255) * 100) : 0;
  const dimmable = ent ? (ent.attributes.supported_color_modes ?? []).some((m: string) => m !== "onoff") : false;
  const rgb: number[] | undefined = ent?.attributes.rgb_color;
  const [drag, setDrag] = useState<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const usable = !ctx.readOnly && !isUnavailable(ent);

  const pctAt = (x: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.max(1, Math.min(100, Math.round(((x - r.left) / r.width) * 100)));
  };

  const onDown = (e: PointerEvent) => {
    if (!usable) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag(pctAt(e.clientX));
  };
  const onMove = (e: PointerEvent) => {
    if (drag !== null) setDrag(pctAt(e.clientX));
  };
  const onUp = (e: PointerEvent) => {
    if (drag === null) return;
    e.stopPropagation();
    ctx.act("turn_on", { brightness_pct: pctAt(e.clientX) }).catch(() => {});
    setDrag(null);
  };

  const shown = drag ?? pct;
  return (
    <TileFrame
      tile={tile}
      ent={ent}
      on={on}
      onClick={usable ? () => ctx.act("toggle").catch(() => {}) : undefined}
      style={rgb ? { "--tile-color": `rgb(${rgb.join(",")})` } : undefined}
    >
      <div class="tile-state">
        {on && dimmable ? `${shown}%` : stateLabel(ent)}
      </div>
      {dimmable && on && (
        <div
          class={"tile-bar" + (drag !== null ? " is-dragging" : "")}
          ref={bar}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onClick={e => e.stopPropagation()}
        >
          <div class="tile-bar-fill" style={{ width: `${shown}%` }} />
        </div>
      )}
    </TileFrame>
  );
}

export const lightTile: TileType = {
  type: "light",
  label: "Light",
  domains: ["light"],
  defaultSize: { w: 2, h: 1 },
  services: ["toggle", "turn_on", "turn_off"],
  Component: LightTile,
};
