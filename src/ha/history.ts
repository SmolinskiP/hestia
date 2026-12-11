// Numeric history for sparklines and charts: the recorder's history for short windows, its hourly
// statistics for long ones (falling back to history for entities without statistics), then live states.
import { useEffect, useState } from "preact/hooks";
import { connection, entity, status } from "./store";

/** [epoch seconds, value] */
export type Point = [number, number];
export type Series = Record<string, Point[]>;

/** Windows longer than this use hourly statistics instead of every state change. */
const STATS_FROM_S = 26 * 3600;

async function fromHistory(ids: string[], seconds: number): Promise<Series> {
  const conn = connection();
  if (!conn) return {};
  const res = await conn.call<Record<string, { s: string; lu?: number; lc?: number }[]>>({
    type: "history/history_during_period",
    start_time: new Date(Date.now() - seconds * 1000).toISOString(),
    entity_ids: ids,
    minimal_response: true,
    no_attributes: true,
  });
  const out: Series = {};
  for (const id of ids) {
    out[id] = (res?.[id] ?? []).map(p => [p.lu ?? p.lc ?? 0, p.s?.trim() ? Number(p.s) : NaN] as Point);
  }
  return out;
}

async function fromStatistics(ids: string[], seconds: number): Promise<Series> {
  const conn = connection();
  if (!conn) return {};
  const res = await conn.call<Record<string, { start: number; mean?: number | null; state?: number | null }[]>>({
    type: "recorder/statistics_during_period",
    start_time: new Date(Date.now() - seconds * 1000).toISOString(),
    statistic_ids: ids,
    period: "hour",
    types: ["mean", "state"],
  });
  const out: Series = {};
  for (const id of ids) {
    out[id] = (res?.[id] ?? [])
      .map(p => [p.start > 1e11 ? p.start / 1000 : p.start, p.mean ?? p.state ?? NaN] as Point)
      .filter(p => Number.isFinite(p[1]));
  }
  return out;
}

export async function fetchSeries(ids: string[], seconds: number): Promise<Series> {
  if (seconds <= STATS_FROM_S) return fromHistory(ids, seconds);
  const stats = await fromStatistics(ids, seconds).catch(() => ({}) as Series);
  const missing = ids.filter(id => !stats[id]?.length);
  if (!missing.length) return stats;
  return { ...stats, ...(await fromHistory(missing, seconds)) };
}

/** Points inside the window, plus the last one before it moved to the window's start (the value held then). */
export function recent(points: Point[], now: number, seconds: number): Point[] {
  const start = now - seconds;
  const inside = points.filter(p => p[0] >= start);
  const before = points.filter(p => p[0] < start).pop();
  // Unavailable (NaN) before the window: nothing to carry, the line starts with the first reading.
  return before && Number.isFinite(before[1]) ? [[start, before[1]], ...inside] : inside;
}

/** The area under a line from `linePath`, closed per unbroken segment so gaps stay empty. */
export function areaPath(line: string, h: number): string {
  return line
    .split("M")
    .filter(Boolean)
    .map(seg => {
      const pts = seg.split("L");
      const x0 = pts[0].split(",")[0];
      const x1 = pts[pts.length - 1].split(",")[0];
      return `M${seg}L${x1},${h}L${x0},${h}Z`;
    })
    .join("");
}

/** Lowest and highest numeric value; [Infinity, -Infinity] when there is none (check with isFinite). */
export function range(points: Point[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    if (!Number.isFinite(p[1])) continue;
    if (p[1] < min) min = p[1];
    if (p[1] > max) max = p[1];
  }
  return [min, max];
}

/** SVG path of `points` over the window ending now, scaled to [min, max] (defaults to their own range). */
export function linePath(points: Point[], now: number, seconds: number, w: number, h: number, scale?: [number, number]): string {
  const start = now - seconds;
  const pts = points.filter(p => p[0] >= start);
  // The value at the window's start is the last one before it (the recorder sends it as the opening sample).
  const before = points.filter(p => p[0] < start).pop();
  if (before && Number.isFinite(before[1])) pts.unshift([start, before[1]]);
  if (!pts.some(p => Number.isFinite(p[1]))) return "";
  const [min, max] = scale ?? range(pts);
  const span = max - min || 1;
  // Sensors report changes, so each value holds until the next one (steps), and the last one until now.
  // An unavailable stretch (NaN) is a gap: the value before it holds up to it, the next reading starts anew.
  const all = [...pts, [now, pts[pts.length - 1][1]] as Point];
  let d = "";
  let prevY = "";
  for (const p of all) {
    const x = (((p[0] - start) / seconds) * w).toFixed(1);
    if (!Number.isFinite(p[1])) {
      if (prevY) d += `L${x},${prevY}`;
      prevY = "";
      continue;
    }
    const y = (h - ((p[1] - min) / span) * h).toFixed(1);
    d += !prevY ? `M${x},${y}` : y === prevY ? `L${x},${y}` : `L${x},${prevY}L${x},${y}`;
    prevY = y;
  }
  return d;
}

/**
 * The last `seconds` of numeric entities: loaded from the recorder (again every 30 min), then extended
 * with live states as they arrive.
 */
export function useSeries(ids: string[], seconds: number): Series {
  const [series, setSeries] = useState<Series>({});
  const ready = status.value === "ready";
  const key = ids.join(",");

  useEffect(() => {
    if (!ids.length || !ready) return;
    let alive = true;
    const load = () =>
      fetchSeries(ids, seconds)
        .then(loaded => {
          if (!alive) return;
          // Keep live samples newer than the recorder's answer.
          setSeries(prev => {
            const out: Series = {};
            for (const id of ids) {
              const h = loaded[id] ?? [];
              const last = h.length ? h[h.length - 1][0] : 0;
              out[id] = [...h, ...(prev[id] ?? []).filter(p => p[0] > last)];
            }
            return out;
          });
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 30 * 60e3);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [key, seconds, ready]);

  const stamps = ids.map(id => entity(id).value?.last_updated ?? 0).join(",");
  useEffect(() => {
    const now = Date.now() / 1000;
    setSeries(prev => {
      let changed = false;
      const out: Series = { ...prev };
      for (const id of ids) {
        const e = entity(id).value;
        if (!e) continue;
        const v = e.state.trim() ? Number(e.state) : NaN;
        const list = prev[id] ?? [];
        if (list.length && list[list.length - 1][0] >= e.last_updated) continue;
        out[id] = recent([...list, [e.last_updated, v]], now, seconds);
        changed = true;
      }
      return changed ? out : prev;
    });
  }, [stamps]);

  return series;
}
