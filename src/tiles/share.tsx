import { isEntityId } from "../config/model";
import { entity } from "../ha/store";
import { seriesLabels } from "./chart";
import { displayPrecision, entityName, formatNumber, numericState, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

/** How a whole splits into parts (a portfolio across accounts, power across devices): a ring and a legend. */
function ShareTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const extra = Array.isArray(o.entities) ? (o.entities as unknown[]).filter(isEntityId) : [];
  const ids = [...new Set([tile.entity, ...extra].filter((x): x is string => !!x))].slice(0, 4);
  const labels = seriesLabels(o.labels);
  const parts = ids.map((id, i) => {
    const e = i === 0 ? ent : entity(id).value;
    const v = numericState(e?.state);
    return { id, i, v: Number.isFinite(v) && v > 0 ? v : 0, raw: v, unit: String(e?.attributes.unit_of_measurement ?? ""), name: labels[id] || (i === 0 && ids.length === 1 ? entityName(tile, e) : (e?.attributes.friendly_name ?? id)) };
  });
  const total = parts.reduce((a, p) => a + p.v, 0);
  const unit = parts.every(p => p.unit === parts[0]?.unit) ? (parts[0]?.unit ?? "") : "";
  // Each part is an arc of a circle of 100 units, with a small gap after it.
  const gap = parts.filter(p => p.v > 0).length > 1 ? 1.2 : 0;
  let at = 0;
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--share">
      <div class="tile-share">
        <div class="tile-share-ring">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle class="tile-ring-track" cx="50" cy="50" r="40" pathLength="100" />
            {total > 0 &&
              parts.map(p => {
                const len = (p.v / total) * 100;
                const seg = (
                  <circle
                    key={p.id}
                    class={`share-seg series-${p.i}`}
                    cx="50"
                    cy="50"
                    r="40"
                    pathLength="100"
                    stroke-dasharray={`${Math.max(0, len - gap).toFixed(2)} 100`}
                    stroke-dashoffset={(-at).toFixed(2)}
                    transform="rotate(-90 50 50)"
                  />
                );
                at += len;
                return seg;
              })}
          </svg>
          <div class="tile-share-total">
            {formatNumber(total, 0)}
            {unit && <small> {unit}</small>}
          </div>
        </div>
        <div class="tile-share-legend">
          {parts.map(p => (
            <div key={p.id} class={`share-row series-${p.i}`}>
              <i />
              <span class="share-name">{p.name}</span>
              <b>{total > 0 ? `${Math.round((p.v / total) * 100)}%` : "—"}</b>
              <small>{Number.isFinite(p.raw) ? formatNumber(p.raw, displayPrecision(p.id)) : "—"}</small>
            </div>
          ))}
        </div>
      </div>
    </TileFrame>
  );
}

export const shareTile: TileType = {
  type: "share",
  label: "tile.type.share",
  description: "tile.desc.share",
  domains: ["sensor", "number", "input_number", "counter"],
  defaultSize: { w: 4, h: 3 },
  options: [
    { key: "entities", label: "editor.opt.more_series", kind: "entities", count: 3 },
    { key: "labels", label: "editor.opt.series_labels", kind: "labels" },
  ],
  services: [],
  Component: ShareTile,
};
