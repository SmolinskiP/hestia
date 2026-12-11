import { useRef } from "preact/hooks";
import { entity } from "../ha/store";
import { isEntityId } from "../config/model";
import { areaPath, linePath, range, recent, useSeries } from "../ha/history";
import { t, type MsgKey } from "../i18n";
import { displayPrecision, entityName, formatNumber, numericState, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const PERIODS: Record<string, number> = { "1h": 3600, "6h": 6 * 3600, "24h": 24 * 3600, "48h": 48 * 3600, "7d": 7 * 24 * 3600 };
const W = 300;
const H = 100;

/** History of up to four numeric entities as lines; one scale when they share a unit, else one each. */
let gradients = 0;

function ChartTile({ tile, ent, ctx }: TileProps) {
  // Themes that want a fading area use `fill: var(--grad)`; the id is unique per mounted chart.
  const grad = useRef(`haw-grad-${++gradients}`).current;
  const extra = Array.isArray(tile.options.entities) ? (tile.options.entities as unknown[]).filter(isEntityId) : [];
  const ids = [...new Set([tile.entity, ...extra].filter((x): x is string => !!x))].slice(0, 4);
  const period = typeof tile.options.period === "string" && PERIODS[tile.options.period] ? tile.options.period : "24h";
  const seconds = PERIODS[period];
  const series = useSeries(ids, seconds);
  const now = Date.now() / 1000;
  const ents = ids.map(id => entity(id).value);
  const units = ents.map(e => e?.attributes.unit_of_measurement ?? "");
  const shared = units.every(u => u === units[0]);
  const pts = ids.map(id => recent(series[id] ?? [], now, seconds));
  const all = pts.flat();
  const [gmin, gmax] = range(all);
  const known = Number.isFinite(gmin);
  const pad = (gmax - gmin) * 0.08 || 1;
  const scale: [number, number] | undefined = shared && known ? [gmin - pad, gmax + pad] : undefined;
  const fill = tile.options.fill !== false;
  const legend = tile.options.legend !== false;
  // Series names: own labels where set; a lone series goes by the tile's name, several by their entities'.
  const labels = seriesLabels(tile.options.labels);
  const seriesLabel = (i: number, id: string, e: (typeof ents)[number]) => labels[id] || (i === 0 && ids.length === 1 ? entityName(tile, e) : (e?.attributes.friendly_name ?? id));
  const dp = displayPrecision(ids[0] ?? "");
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--chart">
      <div class="tile-chart">
        {shared && known && (
          <div class="tile-chart-axis" aria-hidden="true">
            <span>{formatNumber(gmax + pad, dp)}</span>
            <span>{formatNumber(gmin - pad, dp)}</span>
          </div>
        )}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" style={{ "--grad": `url(#${grad})` }}>
          <defs>
            <linearGradient id={grad} class="series series-0" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="currentColor" style={{ stopOpacity: "var(--area-top, 0.35)" }} />
              <stop offset="1" stop-color="currentColor" style={{ stopOpacity: "var(--area-bottom, 0)" }} />
            </linearGradient>
          </defs>
          <path class="tile-chart-grid" d={`M0,${H / 4}H${W}M0,${H / 2}H${W}M0,${(3 * H) / 4}H${W}`} vector-effect="non-scaling-stroke" />
          {pts.map((p, i) => {
            const d = linePath(p, now, seconds, W, H, scale);
            if (!d) return null;
            return (
              <g key={ids[i]} class={`series series-${i}`}>
                {fill && i === 0 && <path class="tile-chart-area" d={areaPath(d, H)} />}
                <path class="tile-chart-line" d={d} vector-effect="non-scaling-stroke" />
              </g>
            );
          })}
        </svg>
      </div>
      {legend && (
        <div class="tile-chart-legend">
          {ids.map((id, i) => {
            const e = ents[i];
            const v = numericState(e?.state);
            return (
              <span key={id} class={`series series-${i}`}>
                <i />
                {seriesLabel(i, id, e)}
                <b>
                  {Number.isFinite(v) ? formatNumber(v, displayPrecision(id)) : "—"}
                  {units[i] ? ` ${units[i]}` : ""}
                </b>
              </span>
            );
          })}
          <span class="tile-chart-period">{t(`editor.opt.period_${period}` as MsgKey)}</span>
        </div>
      )}
    </TileFrame>
  );
}

export const chartTile: TileType = {
  type: "chart",
  label: "tile.type.chart",
  description: "tile.desc.chart",
  domains: ["sensor", "number", "input_number", "counter"],
  defaultSize: { w: 4, h: 3 },
  services: [],
  options: [
    { key: "entities", label: "editor.opt.more_series", kind: "entities", count: 3 },
    { key: "labels", label: "editor.opt.series_labels", kind: "labels" },
    {
      key: "period",
      label: "editor.opt.period",
      kind: "choice",
      default: "24h",
      choices: Object.keys(PERIODS).map(p => ({ value: p, label: `editor.opt.period_${p}` as MsgKey })),
    },
    { key: "fill", label: "editor.opt.fill", kind: "bool", default: true },
    { key: "legend", label: "editor.opt.legend", kind: "bool", default: true },
  ],
  Component: ChartTile,
};

/** Own series names, by entity id. */
export function seriesLabels(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter((x): x is [string, string] => typeof x[1] === "string" && x[1] !== ""));
}
