import { stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

function EntityTile({ tile, ent, ctx }: TileProps) {
  const unit = ent?.attributes.unit_of_measurement;
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} on={ent?.state === "on" ? true : ent?.state === "off" ? false : undefined}>
      <div class="tile-state">
        {stateLabel(ent)}
        {unit && <span class="tile-unit">{unit}</span>}
      </div>
    </TileFrame>
  );
}

export const entityTile: TileType = {
  type: "entity",
  label: "tile.type.entity",
  description: "tile.desc.entity",
  domains: null,
  defaultSize: { w: 2, h: 1 },
  services: [],
  Component: EntityTile,
};
