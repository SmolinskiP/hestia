import { isEntityId } from "../config/model";
import { entity } from "../ha/store";
import { seriesLabels } from "./chart";
import { displayPrecision, entityName, formatNumber, numericState, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

// Units that convert into one another, as factors of the first.
const FAMILIES: Record<string, number>[] = [
  { W: 1, kW: 1e3, MW: 1e6 },
  { Wh: 1, kWh: 1e3, MWh: 1e6 },
  { B: 1, kB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 },
];

/** How every unit converts to the first part's, or null when they do not mix. */
export function unitScale(units: string[]): number[] | null {
  const base = units[0] ?? "";
  if (units.every(u => u === base)) return units.map(() => 1);
  const fam = FAMILIES.find(f => units.every(u => u in f));
  return fam ? units.map(u => fam[u]! / fam[base]!) : null;
}

/** How a whole splits into parts (a portfolio across accounts, power across devices): a ring and a legend. */
function ShareTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const extra = Array.isArray(o.entities) ? (o.entities as unknown[]).filter(isEntityId) : [];
  const ids = [...new Set([tile.entity, ...extra].filter((x): x is string => !!x))].slice(0, 4);
  const labels = seriesLabels(o.labels);
  const parts = ids.map((id, i) => {
    const e = i === 0 ? ent : entity(id).value;
    const v = numericState(e?.state);
    return { id, i, v: 0, prec: displayPrecision(id), raw: v, unit: String(e?.attributes.unit_of_measurement ?? ""), name: labels[id] || (i === 0 && ids.length === 1 ? entityName(tile, e) : (e?.attributes.friendly_name ?? id)) };
  });
  // Parts in different units only add up once converted; ones that cannot be have no shares.
  const scale = unitScale(parts.map(p => p.unit));
  for (const [k, p] of parts.entries()) p.v = scale && Number.isFinite(p.raw) && p.raw > 0 ? p.raw * scale[k]! : 0;
  const total = parts.reduce((a, p) => a + p.v, 0);
  const unit = scale ? (parts[0]?.unit ?? "") : "";
  // As precise as the most precise part, and never so coarse that a nonzero sum reads 0.
  const known = parts.map(p => p.prec).filter((x): x is number => x !== undefined);
  let prec = known.length ? Math.max(...known) : total >= 100 ? 0 : 1;
  while (total > 0 && prec < 4 && Number(total.toFixed(prec)) === 0) prec++;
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
            {scale ? formatNumber(total, prec) : "—"}
            {unit && <small> {unit}</small>}
          </div>
        </div>
        <div class="tile-share-legend">
          {parts.map(p => (
            <div key={p.id} class={`share-row series-${p.i}`}>
              <i />
              <span class="share-name">{p.name}</span>
              <b>{total > 0 ? `${Math.round((p.v / total) * 100)}%` : "—"}</b>
              <small>{Number.isFinite(p.raw) ? `${formatNumber(p.raw, p.prec)}${scale && p.unit !== unit ? ` ${p.unit}` : ""}` : "—"}</small>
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
