import { isUnavailable } from "../ha/entities";
import { t } from "../i18n";
import { LastChanged, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

function SwitchTile({ tile, ent, ctx }: TileProps) {
  const on = ent?.state === "on";
  const usable = !ctx.readOnly && !isUnavailable(ent);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} on={on} onClick={usable ? () => ctx.act("toggle").catch(() => {}) : undefined}>
      <div class="tile-state">{stateLabel(ent)}</div>
      <div class="tile-toggle" aria-hidden="true">
        <i />
      </div>
    </TileFrame>
  );
}

function SwitchDetails({ ent, ctx }: TileProps) {
  if (!ent) return null;
  const on = ent.state === "on";
  return (
    <div class="details-switch">
      <button class={"details-power" + (on ? " is-on" : "")} disabled={ctx.readOnly || isUnavailable(ent)} onClick={() => ctx.act(on ? "turn_off" : "turn_on").catch(() => {})}>
        <i />
        {on ? t("details.turn_off") : t("details.turn_on")}
      </button>
      <LastChanged ts={ent.last_changed} />
    </div>
  );
}

export const switchTile: TileType = {
  type: "switch",
  label: "tile.type.switch",
  description: "tile.desc.switch",
  // Sirens, locks and alarms wait for a tile with a confirmation step.
  domains: ["switch", "input_boolean", "fan", "automation"],
  defaultSize: { w: 2, h: 1 },
  services: ["toggle", "turn_on", "turn_off"],
  Component: SwitchTile,
  Details: SwitchDetails,
};
