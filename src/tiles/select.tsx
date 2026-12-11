import type { HassEntity } from "../ha/entities";
import { isUnavailable } from "../ha/entities";
import { t } from "../i18n";
import { LastChanged, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

function choices(ent: HassEntity | undefined): string[] {
  const o = ent?.attributes.options;
  return Array.isArray(o) ? o.filter((x): x is string => typeof x === "string") : [];
}

function Choices({ ent, ctx }: TileProps) {
  const usable = !ctx.readOnly && !isUnavailable(ent);
  return (
    <div class="details-chips tile-choices" onPointerDown={e => e.stopPropagation()}>
      {choices(ent).map(c => (
        <button
          key={c}
          class={"chip" + (c === ent?.state ? " is-active" : "")}
          disabled={!usable}
          onClick={e => {
            e.stopPropagation();
            if (c !== ent?.state) ctx.act("select_option", { option: c }).catch(() => {});
          }}
        >
          {c}
        </button>
      ))}
    </div>
  );
}

/** One option of a list (input_select, select), like the house mode: the current one, and the others to pick. */
function SelectTile(p: TileProps) {
  const { tile, ent, ctx } = p;
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--select">
      <div class="tile-state">{ent?.state ?? "—"}</div>
      {tile.options.chips !== false && tile.size.h >= 2 && <Choices {...p} />}
    </TileFrame>
  );
}

function SelectDetails(p: TileProps) {
  if (!p.ent) return null;
  return (
    <div class="details-select">
      <span class="details-label">{t("details.choose")}</span>
      <Choices {...p} />
      <LastChanged ts={p.ent.last_changed} />
    </div>
  );
}

export const selectTile: TileType = {
  type: "select",
  label: "tile.type.select",
  description: "tile.desc.select",
  domains: ["select", "input_select"],
  defaultSize: { w: 4, h: 2 },
  options: [{ key: "chips", label: "editor.opt.chips", kind: "bool", default: true }],
  services: ["select_option"],
  Component: SelectTile,
  Details: SelectDetails,
};
