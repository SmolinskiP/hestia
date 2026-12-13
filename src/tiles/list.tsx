import { isEntityId } from "../config/model";
import { entity } from "../ha/store";
import { seriesLabels } from "./chart";
import { displayPrecision, formatNumber, numericState, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";
import { t } from "../i18n";

/** A unit as the user reads it; day counts from birthday-style sensors come as "days" or "d". */
export function listUnit(unit: string, v: number): string {
  if (unit === "days" || unit === "d") return t(v === 1 ? "unit.day" : "unit.days");
  return unit;
}

/** Entities in the order a list shows them: as picked, or by numeric state with non-numbers last. */
export function listOrder<T extends { v: number }>(rows: T[], sort: unknown): T[] {
  if (sort !== "asc" && sort !== "desc") return rows;
  const dir = sort === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const fa = Number.isFinite(a.v), fb = Number.isFinite(b.v);
    if (fa !== fb) return fa ? -1 : 1;
    return fa ? (a.v - b.v) * dir : 0;
  });
}

/** Many entities as "name  value" rows, e.g. birthdays sorted by the days left. */
function ListTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const extra = Array.isArray(o.entities) ? (o.entities as unknown[]).filter(isEntityId) : [];
  const ids = [...new Set([tile.entity, ...extra].filter((x): x is string => !!x))];
  const labels = seriesLabels(o.labels);
  const rows = ids.map(id => {
    const e = id === tile.entity ? ent : entity(id).value;
    const v = numericState(e?.state);
    const unit = listUnit(String(e?.attributes.unit_of_measurement ?? ""), v);
    const value = Number.isFinite(v) ? `${formatNumber(v, displayPrecision(id))}${unit ? ` ${unit}` : ""}` : stateLabel(e);
    return { id, v, value, name: labels[id] || (e?.attributes.friendly_name ?? id) };
  });
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--list">
      <div class="tile-rows tile-list">
        {listOrder(rows, o.sort).map(r => (
          <div class="details-row" key={r.id}>
            <span>{r.name}</span>
            <span>{r.value}</span>
          </div>
        ))}
      </div>
    </TileFrame>
  );
}

export const listTile: TileType = {
  type: "list",
  label: "tile.type.list",
  description: "tile.desc.list",
  domains: null,
  defaultSize: { w: 4, h: 3 },
  services: [],
  options: [
    { key: "entities", label: "editor.opt.more_entities", kind: "entities", count: 23 },
    { key: "labels", label: "editor.opt.names", kind: "labels" },
    {
      key: "sort",
      label: "editor.opt.sort",
      kind: "choice",
      choices: [
        { value: "none", label: "editor.sort.none" },
        { value: "asc", label: "editor.sort.asc" },
        { value: "desc", label: "editor.sort.desc" },
      ],
      default: "none",
    },
  ],
  Component: ListTile,
};
