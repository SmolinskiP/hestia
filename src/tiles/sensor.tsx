import { useEffect, useState } from "preact/hooks";
import { connection, status } from "../ha/store";
import type { HassEntity } from "../ha/entities";
import { t } from "../i18n";
import { displayPrecision, formatNumber, LastChanged, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const HOURS = 24;
const WINDOW_S = HOURS * 3600;
type Point = [number, number]; // [epoch seconds, value]

async function fetchHistory(entityId: string): Promise<Point[]> {
  const conn = connection();
  if (!conn) return [];
  const res = await conn.call<Record<string, { s: string; lu?: number; lc?: number }[]>>({
    type: "history/history_during_period",
    start_time: new Date(Date.now() - WINDOW_S * 1000).toISOString(),
    entity_ids: [entityId],
    minimal_response: true,
    no_attributes: true,
  });
  return (res[entityId] ?? [])
    .map(p => [p.lu ?? p.lc ?? 0, parseFloat(p.s)] as Point)
    .filter(p => Number.isFinite(p[1]));
}

function range(points: Point[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    if (p[1] < min) min = p[1];
    if (p[1] > max) max = p[1];
  }
  return [min, max];
}

const recent = (points: Point[], now: number) => points.filter(p => p[0] >= now - WINDOW_S);

/** Last 24 h of a numeric entity: loaded from the recorder, then extended with live states. */
function useHistory(entityId: string | undefined, ent: HassEntity | undefined): Point[] {
  const [history, setHistory] = useState<Point[]>([]);
  const ready = status.value === "ready";

  useEffect(() => {
    if (!entityId || !ready) return;
    let alive = true;
    // Keep live samples newer than the recorder's answer.
    const load = () =>
      fetchHistory(entityId)
        .then(h => {
          if (!alive) return;
          const last = h.length ? h[h.length - 1][0] : 0;
          setHistory(prev => [...h, ...prev.filter(p => p[0] > last)]);
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 30 * 60e3);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [entityId, ready]);

  const value = ent ? parseFloat(ent.state) : NaN;
  useEffect(() => {
    if (ent && Number.isFinite(value)) setHistory(h => recent([...h, [ent.last_updated, value]], ent.last_updated));
  }, [ent?.last_updated]);

  return history;
}

export function sparklinePath(points: Point[], now: number, w = 100, h = 30): string {
  const start = now - WINDOW_S;
  const pts = points.filter(p => p[0] >= start);
  if (pts.length < 2) return "";
  const [min, max] = range(pts);
  const span = max - min || 1;
  // Hold the last value until now, so the line ends at the right edge.
  const all = [...pts, [now, pts[pts.length - 1][1]] as Point];
  return all
    .map((p, i) => {
      const x = ((p[0] - start) / WINDOW_S) * w;
      const y = h - ((p[1] - min) / span) * h;
      return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join("");
}

function SensorValue({ ent, entityId }: { ent: HassEntity | undefined; entityId: string }) {
  const value = ent ? parseFloat(ent.state) : NaN;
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
  const history = useHistory(graph ? tile.entity : undefined, ent);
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
  const history = useHistory(tile.entity, ent);
  const now = Date.now() / 1000;
  const pts = recent(history, now);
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
      {pts.length > 0 && (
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
