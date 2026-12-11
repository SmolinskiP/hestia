import type { HassEntity } from "../ha/entities";
import { linePath, range, recent, useSeries, type Point } from "../ha/history";
import { t } from "../i18n";
import { displayPrecision, formatNumber, LastChanged, numericState, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const WINDOW_S = 24 * 3600;

export function sparklinePath(points: Point[], now: number, w = 100, h = 30): string {
  return linePath(points, now, WINDOW_S, w, h);
}

function SensorValue({ ent, entityId }: { ent: HassEntity | undefined; entityId: string }) {
  const value = numericState(ent?.state);
  if (!Number.isFinite(value)) return <>{stateLabel(ent)}</>;
  return (
    <>
      {formatNumber(value, displayPrecision(entityId))}
      <span class="tile-unit">{ent?.attributes.unit_of_measurement ?? ""}</span>
    </>
  );
}

function SensorTile({ tile, ent, ctx }: TileProps) {
  const graph = tile.options.graph !== false;
  const history = useSeries(graph && tile.entity ? [tile.entity] : [], WINDOW_S)[tile.entity ?? ""] ?? [];
  const path = sparklinePath(history, Date.now() / 1000);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx}>
      <div class="tile-state tile-value">
        <SensorValue ent={ent} entityId={tile.entity ?? ""} />
      </div>
      {graph && path && (
        <svg class="tile-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
          <path d={path} vector-effect="non-scaling-stroke" />
        </svg>
      )}
    </TileFrame>
  );
}

function SensorDetails({ tile, ent }: TileProps) {
  const history = useSeries(tile.entity ? [tile.entity] : [], WINDOW_S)[tile.entity ?? ""] ?? [];
  const now = Date.now() / 1000;
  const pts = recent(history, now, WINDOW_S);
  const path = sparklinePath(pts, now, 300, 100);
  const [min, max] = range(pts);
  const unit = ent?.attributes.unit_of_measurement ?? "";
  const dp = displayPrecision(tile.entity ?? "");
  return (
    <div class="details-sensor">
      <div class="details-big">
        <SensorValue ent={ent} entityId={tile.entity ?? ""} />
      </div>
      {path && (
        <div class="details-chart">
          <span class="details-label">{t("details.last24")}</span>
          <svg viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={path} vector-effect="non-scaling-stroke" />
          </svg>
        </div>
      )}
      {Number.isFinite(min) && (
        <div class="details-list">
          <div class="details-row">
            <span>{t("details.min")}</span>
            <span>
              {formatNumber(min, dp)} {unit}
            </span>
          </div>
          <div class="details-row">
            <span>{t("details.max")}</span>
            <span>
              {formatNumber(max, dp)} {unit}
            </span>
          </div>
        </div>
      )}
      <LastChanged ts={ent?.last_changed} />
    </div>
  );
}

export const sensorTile: TileType = {
  type: "sensor",
  label: "tile.type.sensor",
  description: "tile.desc.sensor",
  domains: ["sensor", "number", "input_number"],
  defaultSize: { w: 2, h: 1 },
  services: [],
  options: [{ key: "graph", label: "editor.opt.graph", kind: "bool", default: true }],
  Component: SensorTile,
  Details: SensorDetails,
};
