import type { HassEntity } from "../ha/entities";
import { isUnavailable } from "../ha/entities";
import { t } from "../i18n";
import { Slider } from "../ui/Slider";
import { TileBar, TileButtons } from "./bar";
import { actionLabel, LastChanged, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

// HA's CoverEntityFeature bits.
const OPEN = 1;
const CLOSE = 2;
const SET_POSITION = 4;
const STOP = 8;
const SET_TILT = 128;

const NEEDS: Record<string, number> = { open_cover: OPEN, close_cover: CLOSE, stop_cover: STOP, set_cover_position: SET_POSITION, set_cover_tilt_position: SET_TILT, toggle: OPEN | CLOSE };

/** Gates, garage doors and doors are left out: opening them deserves a confirmation step. */
const GUARDED = new Set(["gate", "garage", "door"]);

function coverServices(ent: HassEntity | undefined, services: string[]): string[] {
  if (!ent) return services;
  if (GUARDED.has(String(ent.attributes.device_class))) return [];
  const bits = ent.attributes.supported_features;
  if (typeof bits !== "number") return services;
  return services.filter(s => NEEDS[s] === undefined || (bits & NEEDS[s]) === NEEDS[s]);
}

function position(ent: HassEntity | undefined): number | undefined {
  const p = ent?.attributes.current_position;
  return typeof p === "number" ? p : undefined;
}

function controls(ent: HassEntity | undefined, run: (s: string, d?: Record<string, unknown>) => void, usable: boolean) {
  const can = coverServices(ent, ["open_cover", "stop_cover", "close_cover"]);
  const moving = ent?.state === "opening" || ent?.state === "closing";
  const items = [
    { key: "open_cover", glyph: "▲", active: ent?.state === "opening" },
    { key: "stop_cover", glyph: "■", active: false },
    { key: "close_cover", glyph: "▼", active: ent?.state === "closing" },
  ];
  return items
    .filter(b => can.includes(b.key))
    .map(b => ({ ...b, label: actionLabel(b.key), disabled: !usable || (b.key === "stop_cover" && !moving && ent?.state !== "open"), run: () => run(b.key) }));
}

/** A blind or shade: its position on a bar you can drag, with open, stop and close. */
function CoverTile({ tile, ent, ctx }: TileProps) {
  const usable = !ctx.readOnly && !isUnavailable(ent) && coverServices(ent, ["open_cover", "close_cover"]).length > 0;
  const pos = position(ent);
  const canSet = coverServices(ent, ["set_cover_position"]).length > 0 && pos !== undefined;
  const run = (s: string, d?: Record<string, unknown>) => void ctx.act(s, d).catch(() => {});
  const open = ent?.state === "open" || ent?.state === "opening";
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} on={open} class="tile--cover">
      <div class="tile-cover-row">
        <div class="tile-state">{pos !== undefined && ent?.state !== "opening" && ent?.state !== "closing" ? `${pos}%` : stateLabel(ent)}</div>
        <TileButtons items={controls(ent, run, usable)} />
      </div>
      {canSet && <TileBar value={pos} min={0} max={100} usable={usable} commit={v => run("set_cover_position", { position: v })} />}
    </TileFrame>
  );
}

function CoverDetails({ ent, ctx }: TileProps) {
  if (!ent) return null;
  const usable = !ctx.readOnly && !isUnavailable(ent);
  const run = (s: string, d?: Record<string, unknown>) => void ctx.act(s, d).catch(() => {});
  const pos = position(ent);
  const tilt = ent.attributes.current_tilt_position;
  return (
    <div class="details-cover">
      <div class="details-chips">
        {controls(ent, run, usable).map(b => (
          <button key={b.key} class={"chip" + (b.active ? " is-active" : "")} disabled={b.disabled} onClick={b.run}>
            {b.glyph} {b.label}
          </button>
        ))}
      </div>
      {pos !== undefined && coverServices(ent, ["set_cover_position"]).length > 0 && (
        <Slider label={t("details.position")} value={pos} min={0} max={100} format={v => `${v}%`} disabled={!usable} onChange={v => run("set_cover_position", { position: v })} />
      )}
      {typeof tilt === "number" && coverServices(ent, ["set_cover_tilt_position"]).length > 0 && (
        <Slider label={t("details.tilt")} value={tilt} min={0} max={100} format={v => `${v}%`} disabled={!usable} onChange={v => run("set_cover_tilt_position", { tilt_position: v })} />
      )}
      <div class="details-row">
        <span>{t("details.state")}</span>
        <span>{stateLabel(ent)}</span>
      </div>
      <LastChanged ts={ent.last_changed} />
    </div>
  );
}

export const coverTile: TileType = {
  type: "cover",
  label: "tile.type.cover",
  description: "tile.desc.cover",
  domains: ["cover"],
  defaultSize: { w: 3, h: 1 },
  services: ["open_cover", "close_cover", "stop_cover", "toggle", "set_cover_position", "set_cover_tilt_position"],
  servicesFor: coverServices,
  Component: CoverTile,
  Details: CoverDetails,
};
