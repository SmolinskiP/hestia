import { config } from "../app";
import { targetLabel } from "../config/targets";
import { draft, shownBoard } from "../editor/state";
import { t } from "../i18n";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

/** Opens another view of this board or another board, like linked dashboards in Home Assistant. */
function NavTile({ tile, ent, ctx }: TileProps) {
  const target = typeof tile.options.target === "string" ? tile.options.target : "";
  const boards = (draft.value ?? config.value)?.boards ?? [];
  const custom = typeof tile.options.name === "string" && tile.options.name ? tile.options.name : undefined;
  const name = custom ?? (target && targetLabel(boards, shownBoard.value, target)) ?? t("tile.type.nav");
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} name={name} class="tile--link" onClick={target ? () => ctx.navigate(target) : undefined}>
      <div class="tile-state tile-arrow" aria-hidden="true" />
    </TileFrame>
  );
}

export const navTile: TileType = {
  type: "nav",
  label: "tile.type.nav",
  description: "tile.desc.nav",
  domains: [],
  needsEntity: false,
  defaultSize: { w: 2, h: 1 },
  services: [],
  options: [{ key: "target", label: "editor.opt.target", kind: "target" }],
  Component: NavTile,
};
