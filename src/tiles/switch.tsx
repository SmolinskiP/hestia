import { isUnavailable } from "../ha/entities";
import { stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

function SwitchTile({ tile, ent, ctx }: TileProps) {
  const on = ent?.state === "on";
  const usable = !ctx.readOnly && !isUnavailable(ent);
  return (
    <TileFrame tile={tile} ent={ent} on={on} onClick={usable ? () => ctx.act("toggle").catch(() => {}) : undefined}>
      <div class="tile-state">{stateLabel(ent)}</div>
      <div class="tile-toggle" aria-hidden="true">
        <i />
      </div>
    </TileFrame>
  );
}

export const switchTile: TileType = {
  type: "switch",
  label: "Switch",
  domains: ["switch", "input_boolean", "fan", "automation", "siren"],
  defaultSize: { w: 2, h: 1 },
  services: ["toggle", "turn_on", "turn_off"],
  Component: SwitchTile,
};
