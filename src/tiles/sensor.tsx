import { useEffect, useState } from "preact/hooks";
import { connection, status } from "../ha/store";
import { displayPrecision, formatNumber, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const HOURS = 24;
type Point = [number, number]; // [epoch seconds, value]

async function fetchHistory(entityId: string): Promise<Point[]> {
  const conn = connection();
  if (!conn) return [];
  const res = await conn.call<Record<string, { s: string; lu: number }[]>>({
    type: "history/history_during_period",
    start_time: new Date(Date.now() - HOURS * 3600e3).toISOString(),
    entity_ids: [entityId],
    minimal_response: true,
    no_attributes: true,
  });
  return (res[entityId] ?? []).map(p => [p.lu, parseFloat(p.s)] as Point).filter(p => Number.isFinite(p[1]));
}

export function sparklinePath(points: Point[], now: number, w = 100, h = 30): string {
  const start = now - HOURS * 3600;
  const pts = points.filter(p => p[0] >= start);
  if (pts.length < 2) return "";
  const vals = pts.map(p => p[1]);
  const min = Math.min(...vals);
  const span = Math.max(...vals) - min || 1;
  // Hold the last value until now, so the line ends at the right edge.
  const all = [...pts, [now, pts[pts.length - 1][1]] as Point];
  return all
    .map((p, i) => {
      const x = ((p[0] - start) / (HOURS * 3600)) * w;
      const y = h - ((p[1] - min) / span) * h;
      return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join("");
}

function SensorTile({ tile, ent }: TileProps) {
  const [history, setHistory] = useState<Point[]>([]);
  const ready = status.value === "ready";

  useEffect(() => {
    if (!tile.entity || !ready) return;
    let alive = true;
    const load = () => fetchHistory(tile.entity!).then(h => alive && setHistory(h)).catch(() => {});
    load();
    const timer = setInterval(load, 30 * 60e3);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [tile.entity, ready]);

  const value = ent ? parseFloat(ent.state) : NaN;
  useEffect(() => {
    if (ent && Number.isFinite(value)) setHistory(h => [...h, [ent.last_updated, value]]);
  }, [ent?.last_updated]);

  const unit = ent?.attributes.unit_of_measurement ?? "";
  const path = sparklinePath(history, Date.now() / 1000);
  return (
    <TileFrame tile={tile} ent={ent}>
      <div class="tile-state tile-value">
        {Number.isFinite(value) ? (
          <>
            {formatNumber(value, displayPrecision(tile.entity ?? ""))}
            <span class="tile-unit">{unit}</span>
          </>
        ) : (
          stateLabel(ent)
        )}
      </div>
      {path && (
        <svg class="tile-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
          <path d={path} vector-effect="non-scaling-stroke" />
        </svg>
      )}
    </TileFrame>
  );
}

export const sensorTile: TileType = {
  type: "sensor",
  label: "Sensor",
  domains: ["sensor", "number", "input_number"],
  defaultSize: { w: 2, h: 1 },
  services: [],
  Component: SensorTile,
};
