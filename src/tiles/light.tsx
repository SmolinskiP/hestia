import { useEffect, useRef, useState } from "preact/hooks";
import { trackDrag } from "../ui/drag";
import { isUnavailable } from "../ha/entities";
import { t } from "../i18n";
import { Slider } from "../ui/Slider";
import { LastChanged, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

function LightTile({ tile, ent, ctx }: TileProps) {
  const on = ent?.state === "on";
  const pct = on && ent ? Math.round(((ent.attributes.brightness ?? 255) / 255) * 100) : 0;
  const dimmable = ent ? (ent.attributes.supported_color_modes ?? []).some((m: string) => m !== "onoff") : false;
  const rgb: number[] | undefined = ent?.attributes.rgb_color;
  const [drag, setDrag] = useState<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const active = useRef<(() => void) | null>(null);
  // A drag that ends elsewhere on the tile produces a click there; it must not toggle the light.
  const dragged = useRef(false);
  useEffect(() => () => active.current?.(), []);
  const usable = !ctx.readOnly && !isUnavailable(ent);
  const barShown = dimmable && on;
  // The bar goes away when the light is switched off mid-drag: the drag ends with it.
  useEffect(() => {
    if (!barShown) active.current?.();
  }, [barShown]);

  const last = useRef(pct);
  const pctAt = (x: number) => {
    if (!bar.current) return last.current;
    const r = bar.current.getBoundingClientRect();
    return (last.current = Math.max(1, Math.min(100, Math.round(((x - r.left) / r.width) * 100))));
  };

  const onDown = (e: PointerEvent) => {
    if (!usable || e.button !== 0 || active.current) return;
    e.stopPropagation();
    e.preventDefault();
    setDrag(pctAt(e.clientX));
    dragged.current = true;
    active.current = trackDrag(e, {
      move: x => setDrag(pctAt(x)),
      up: x => {
        active.current = null;
        ctx.act("turn_on", { brightness_pct: pctAt(x) }).catch(() => {});
        setDrag(null);
        setTimeout(() => (dragged.current = false), 0);
      },
      cancel: () => {
        active.current = null;
        setDrag(null);
        dragged.current = false;
      },
    });
  };

  const shown = drag ?? pct;
  return (
    <TileFrame
      tile={tile}
      ent={ent}
      ctx={ctx}
      on={on}
      onClick={usable ? () => !dragged.current && ctx.act("toggle").catch(() => {}) : undefined}
      style={rgb ? { "--tile-color": `rgb(${rgb.join(",")})` } : undefined}
    >
      <div class="tile-state">
        {on && dimmable ? `${shown}%` : stateLabel(ent)}
      </div>
      {barShown && (
        <div
          class={"tile-bar" + (drag !== null ? " is-dragging" : "")}
          ref={bar}
          onPointerDown={onDown}
          onClick={e => e.stopPropagation()}
        >
          <div class="tile-bar-fill" style={{ width: `${shown}%` }} />
        </div>
      )}
    </TileFrame>
  );
}

const COLOR_MODES = ["hs", "rgb", "rgbw", "rgbww", "xy"];
const HUE_TRACK = "linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)";
const TEMP_TRACK = "linear-gradient(90deg, #ffa757, #ffe4c4, #fff6ec, #dde8ff)";

function LightDetails({ ent, ctx }: TileProps) {
  if (!ent) return null;
  const a = ent.attributes;
  const modes: string[] = a.supported_color_modes ?? [];
  const on = ent.state === "on";
  const disabled = ctx.readOnly || isUnavailable(ent);
  const run = (service: string, data?: Record<string, unknown>) => ctx.act(service, data).catch(() => {});
  const bri = on ? Math.max(1, Math.round(((a.brightness ?? 255) / 255) * 100)) : 0;
  const minK: number = a.min_color_temp_kelvin ?? 2000;
  const maxK: number = a.max_color_temp_kelvin ?? 6500;
  const kelvin: number = a.color_temp_kelvin ?? Math.round((minK + maxK) / 2);
  const [hue, sat]: number[] = a.hs_color ?? [30, 60];
  const effects: string[] = Array.isArray(a.effect_list) ? a.effect_list : [];

  return (
    <div class="details-light">
      <button class={"details-power" + (on ? " is-on" : "")} disabled={disabled} onClick={() => run(on ? "turn_off" : "turn_on")}>
        <i />
        {on ? t("details.turn_off") : t("details.turn_on")}
      </button>
      {modes.some(m => m !== "onoff") && (
        <Slider label={t("details.brightness")} value={bri} min={1} max={100} format={v => `${v}%`} disabled={disabled} onChange={v => run("turn_on", { brightness_pct: v })} />
      )}
      {modes.includes("color_temp") && (
        <Slider label={t("details.color_temp")} value={kelvin} min={minK} max={maxK} step={50} format={v => `${v} K`} track={TEMP_TRACK} disabled={disabled} onChange={v => run("turn_on", { color_temp_kelvin: v })} />
      )}
      {modes.some(m => COLOR_MODES.includes(m)) && (
        <>
          <Slider label={t("details.hue")} value={Math.round(hue)} min={0} max={360} format={v => `${v}°`} track={HUE_TRACK} disabled={disabled} onChange={v => run("turn_on", { hs_color: [v, sat] })} />
          <Slider
            label={t("details.saturation")}
            value={Math.round(sat)}
            min={0}
            max={100}
            format={v => `${v}%`}
            track={`linear-gradient(90deg, #fff, hsl(${Math.round(hue)} 100% 50%))`}
            disabled={disabled}
            onChange={v => run("turn_on", { hs_color: [hue, v] })}
          />
        </>
      )}
      {effects.length > 0 && (
        <div class="details-chips">
          <span class="details-label">{t("details.effect")}</span>
          {effects.slice(0, 18).map(e => (
            <button key={e} class={"chip" + (e === a.effect ? " is-active" : "")} disabled={disabled} onClick={() => run("turn_on", { effect: e })}>
              {e}
            </button>
          ))}
        </div>
      )}
      <LastChanged ts={ent.last_changed} />
    </div>
  );
}

export const lightTile: TileType = {
  type: "light",
  label: "tile.type.light",
  description: "tile.desc.light",
  domains: ["light"],
  defaultSize: { w: 2, h: 1 },
  services: ["toggle", "turn_on", "turn_off"],
  Component: LightTile,
  Details: LightDetails,
};
