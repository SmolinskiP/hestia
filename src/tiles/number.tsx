import type { HassEntity } from "../ha/entities";
import { isUnavailable } from "../ha/entities";
import { t } from "../i18n";
import { Slider } from "../ui/Slider";
import { TileBar } from "./bar";
import { formatNumber, LastChanged, numericState, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

function bounds(ent: HassEntity | undefined) {
  const a = ent?.attributes ?? {};
  const min = typeof a.min === "number" ? a.min : 0;
  const max = typeof a.max === "number" ? a.max : 100;
  const step = typeof a.step === "number" && a.step > 0 ? a.step : 1;
  return { min, max, step, unit: String(a.unit_of_measurement ?? "") };
}

/** Digits a number is written with: 0.05 has two. */
function digits(n: number): number {
  const s = String(n);
  return s.includes(".") ? s.length - s.indexOf(".") - 1 : 0;
}

/** A value HA accepts: on the step counted from min, within the bounds, written as precisely as they are. */
export function snapValue(x: number, min: number, max: number, step: number): number {
  const d = Math.max(digits(step), digits(min), digits(max));
  const v = Math.min(max, Math.max(min, min + Math.round((x - min) / step) * step));
  return Number(v.toFixed(d));
}

function decimals(min: number, max: number, step: number): number {
  return Math.max(digits(step), digits(min), digits(max));
}

/** A number you set (input_number, number): the value, and a bar to drag between its min and max. */
function NumberTile({ tile, ent, ctx }: TileProps) {
  const { min, max, step, unit } = bounds(ent);
  const v = numericState(ent?.state);
  const usable = !ctx.readOnly && !isUnavailable(ent) && Number.isFinite(v);
  const set = (value: number) => void ctx.act("set_value", { value: snapValue(value, min, max, step) }).catch(() => {});
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--number">
      <div class="tile-state">
        {Number.isFinite(v) ? formatNumber(v, decimals(min, max, step)) : "—"}
        {unit && <small> {unit}</small>}
      </div>
      {Number.isFinite(v) && <TileBar value={v} min={min} max={max} step={step} usable={usable} commit={set} />}
    </TileFrame>
  );
}

function NumberDetails({ ent, ctx }: TileProps) {
  if (!ent) return null;
  const { min, max, step, unit } = bounds(ent);
  const v = numericState(ent.state);
  const d = decimals(min, max, step);
  return (
    <div class="details-number">
      {Number.isFinite(v) && (
        <Slider
          label={t("details.value")}
          value={v}
          min={min}
          max={max}
          step={step}
          format={x => `${formatNumber(x, d)}${unit ? ` ${unit}` : ""}`}
          disabled={ctx.readOnly || isUnavailable(ent)}
          onChange={x => void ctx.act("set_value", { value: snapValue(x, min, max, step) }).catch(() => {})}
        />
      )}
      <LastChanged ts={ent.last_changed} />
    </div>
  );
}

export const numberTile: TileType = {
  type: "number",
  label: "tile.type.number",
  description: "tile.desc.number",
  domains: ["number", "input_number"],
  defaultSize: { w: 3, h: 1 },
  services: ["set_value"],
  Component: NumberTile,
  Details: NumberDetails,
};
