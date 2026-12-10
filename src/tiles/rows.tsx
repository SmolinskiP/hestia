import { domainOf } from "../ha/entities";
import { attrLabel, attrValue, HIDDEN_ATTRS, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";
import { t } from "../i18n";

/** Rows of "label  value" from one entity: its state and the attributes picked in the editor. */
function RowsTile({ tile, ent, ctx }: TileProps) {
  const set = Array.isArray(tile.options.attrs);
  const picked = set ? (tile.options.attrs as unknown[]).filter((k): k is string => typeof k === "string") : [];
  const domain = tile.entity ? domainOf(tile.entity) : "";
  // Nothing picked yet: show what the entity has, so the tile is never empty.
  const keys = set ? picked : Object.keys(ent?.attributes ?? {}).filter(k => !HIDDEN_ATTRS.has(k) && typeof ent?.attributes[k] !== "object").slice(0, 4);
  const showState = tile.options.state !== false;
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--rows">
      <div class="tile-rows">
        {showState && (
          <div class="details-row">
            <span>{t("editor.state")}</span>
            <span>{stateLabel(ent)}</span>
          </div>
        )}
        {keys.map(k => (
          <div class="details-row" key={k}>
            <span>{attrLabel(k, domain)}</span>
            <span>{attrValue(ent?.attributes[k])}</span>
          </div>
        ))}
      </div>
    </TileFrame>
  );
}

export const rowsTile: TileType = {
  type: "rows",
  label: "tile.type.rows",
  description: "tile.desc.rows",
  domains: null,
  defaultSize: { w: 4, h: 3 },
  services: [],
  options: [
    { key: "state", label: "editor.opt.show_state", kind: "bool", default: true },
    { key: "attrs", label: "editor.opt.attrs", kind: "attrs" },
  ],
  Component: RowsTile,
};
