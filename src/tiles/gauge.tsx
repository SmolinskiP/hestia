import { displayPrecision, formatNumber, numericState, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

/** The value the tile shows: the entity's state, or one of its numeric attributes. */
export function gaugeValue(tile: TileProps["tile"], ent: TileProps["ent"]): number {
  const attr = typeof tile.options.attr === "string" ? tile.options.attr : "";
  return numericState(attr ? ent?.attributes[attr] : ent?.state);
}

/**
 * Times in seconds read better in hours (a brush with 456176 s left is 127 h). With "auto" the bar
 * shows seconds and milliseconds as hours and seconds; min, max and the warning are in the unit shown.
 */
export function gaugeUnit(unit: string, mode: unknown): { factor: number; unit: string } {
  // Tiles saved before this option existed have none and keep their raw unit (and their bounds).
  if (mode === "auto") {
    if (unit === "s") return { factor: 1 / 3600, unit: "h" };
    if (unit === "ms") return { factor: 1 / 1000, unit: "s" };
  }
  return { factor: 1, unit };
}

/** Fill fraction 0-1 between min and max; max defaults to the entity's own maximum (number helpers) or 100. */
export function gaugeFraction(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || max <= min) return 0;
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}

/** A 270° arc open at the bottom; the value sits in its middle (placed by CSS). */
function GaugeRing({ frac, value, min, max }: { frac: number; value: number; min: number; max: number }) {
  // The circle counts as 100 units; the arc is 75 of them, starting at the lower left.
  return (
    <svg class="tile-ring" viewBox="0 0 100 100" role="meter" aria-valuenow={value} aria-valuemin={min} aria-valuemax={max}>
      <circle class="tile-ring-track" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="75 100" transform="rotate(135 50 50)" />
      <circle class="tile-ring-fill" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray={`${(frac * 75).toFixed(2)} 100`} transform="rotate(135 50 50)" />
    </svg>
  );
}

/** A value on a bar or a ring from min to max, like the wear of a vacuum's brush or filter. */
function GaugeTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const rawUnit = typeof o.attr === "string" && o.attr ? "" : String(ent?.attributes.unit_of_measurement ?? "");
  const shown = gaugeUnit(rawUnit, o.unit);
  const value = gaugeValue(tile, ent) * shown.factor;
  // The entity's own bounds are in its raw unit; typed-in ones are in the unit shown.
  const entMax = typeof ent?.attributes.max === "number" ? ent.attributes.max * shown.factor : undefined;
  const entMin = typeof ent?.attributes.min === "number" ? ent.attributes.min * shown.factor : undefined;
  const min = typeof o.min === "number" ? o.min : (entMin ?? 0);
  const max = typeof o.max === "number" ? o.max : (entMax ?? 100);
  const frac = gaugeFraction(value, min, max);
  const warnAt = typeof o.warn === "number" ? o.warn : undefined;
  const warn = warnAt !== undefined && Number.isFinite(value) && (o.warnWhen === "above" ? value >= warnAt : value <= warnAt);
  const unit = shown.unit;
  const segmented = o.style !== "solid";
  const ring = o.style === "ring";
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class={"tile--gauge" + (ring ? " is-ring" : "") + (warn ? " is-warn" : "")}>
      {ring && <GaugeRing frac={frac} value={value} min={min} max={max} />}
      <div class="tile-gauge-value">
        {Number.isFinite(value) ? (
          <>
            {formatNumber(value, shown.factor === 1 ? displayPrecision(tile.entity ?? "") : undefined)}
            <span class="tile-unit">{unit}</span>
          </>
        ) : (
          stateLabel(ent)
        )}
      </div>
      {!ring && (
        <div class={"tile-bar tile-gauge" + (segmented ? " is-segmented" : "")} role="meter" aria-valuenow={value} aria-valuemin={min} aria-valuemax={max}>
          <div class="tile-bar-fill" style={{ width: `${(frac * 100).toFixed(1)}%` }} />
        </div>
      )}
    </TileFrame>
  );
}

export const gaugeTile: TileType = {
  type: "gauge",
  label: "tile.type.gauge",
  description: "tile.desc.gauge",
  domains: ["sensor", "number", "input_number", "counter", "vacuum", "lawn_mower", "climate", "fan", "cover", "media_player", "light"],
  newOptions: { unit: "auto" },
  defaultSize: { w: 4, h: 1 },
  services: [],
  options: [
    { key: "attr", label: "editor.opt.attr", kind: "attr", numeric: true },
    { key: "min", label: "editor.opt.min", kind: "number", optional: true, step: 1 },
    { key: "max", label: "editor.opt.max", kind: "number", optional: true, step: 10 },
    { key: "warn", label: "editor.opt.warn", kind: "number", optional: true, step: 1 },
    {
      key: "warnWhen",
      label: "editor.opt.warn_when",
      kind: "choice",
      default: "below",
      choices: [
        { value: "below", label: "editor.opt.below" },
        { value: "above", label: "editor.opt.above" },
      ],
    },
    {
      key: "unit",
      label: "editor.opt.unit",
      kind: "choice",
      default: "raw",
      choices: [
        { value: "auto", label: "editor.opt.unit_auto" },
        { value: "raw", label: "editor.opt.unit_raw" },
      ],
    },
    {
      key: "style",
      label: "editor.opt.bar_style",
      kind: "choice",
      default: "segments",
      choices: [
        { value: "segments", label: "editor.opt.segments" },
        { value: "solid", label: "editor.opt.solid" },
        { value: "ring", label: "editor.opt.ring" },
      ],
    },
  ],
  Component: GaugeTile,
};
