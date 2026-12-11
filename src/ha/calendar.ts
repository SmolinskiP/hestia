// Events of HA calendars, read with calendar.get_events (a service that returns data).
import { useEffect, useState } from "preact/hooks";
import { connection, entity, status } from "./store";

export interface CalEvent {
  /** Index of the calendar in the tile's list (its colour). */
  cal: number;
  summary: string;
  start: Date;
  /** Exclusive: an all-day event on the 11th ends at midnight of the 12th. */
  end: Date;
  allDay: boolean;
  location?: string;
}

interface RawEvent {
  start: string;
  end: string;
  summary?: string;
  location?: string;
}

/** HA gives all-day events as plain dates (local days) and others as ISO date-times. */
export function parseWhen(s: string): { date: Date; allDay: boolean } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return { date: new Date(+m[1], +m[2] - 1, +m[3]), allDay: true };
  return { date: new Date(s), allDay: false };
}

export function toEvents(ids: string[], response: Record<string, { events?: RawEvent[] }>): CalEvent[] {
  const out: CalEvent[] = [];
  ids.forEach((id, cal) => {
    for (const e of response[id]?.events ?? []) {
      const s = parseWhen(e.start);
      const en = parseWhen(e.end);
      if (isNaN(s.date.getTime()) || isNaN(en.date.getTime())) continue;
      out.push({ cal, summary: e.summary ?? "", start: s.date, end: en.date, allDay: s.allDay, location: e.location || undefined });
    }
  });
  return out.sort((a, b) => a.start.getTime() - b.start.getTime() || Number(b.allDay) - Number(a.allDay));
}

/** Whether an event covers any part of the local day starting at `day`. */
export function onDay(e: CalEvent, day: Date): boolean {
  const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  return e.start < next && (e.end > day || (e.end.getTime() === e.start.getTime() && e.start >= day));
}

const REFRESH_MS = 5 * 60 * 1000;

/** Events between `from` and `to`; refetched every 5 minutes, when a calendar changes state and after reconnecting. */
export function useEvents(ids: string[], from: Date, to: Date): { events: CalEvent[]; failed: boolean } {
  const [state, setState] = useState<{ key: string; events: CalEvent[]; failed: boolean }>({ key: "", events: [], failed: false });
  const [tick, setTick] = useState(0);
  const key = `${ids.join(",")}|${from.getTime()}|${to.getTime()}`;
  // A calendar's state flips at the start and end of its events: a cheap signal that the list moved on.
  const changed = ids.map(id => entity(id).value?.last_changed ?? "").join(",");
  const online = status.value === "ready";

  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const conn = connection();
    if (!ids.length || !conn || !online) return;
    let live = true;
    conn
      .call<{ response: Record<string, { events?: RawEvent[] }> }>({
        type: "call_service",
        domain: "calendar",
        service: "get_events",
        service_data: { start_date_time: from.toISOString(), end_date_time: to.toISOString() },
        target: { entity_id: ids },
        return_response: true,
      })
      .then(
        r => live && setState({ key, events: toEvents(ids, r?.response ?? {}), failed: false }),
        () => live && setState(s => ({ key, events: s.key === key ? s.events : [], failed: true })),
      );
    return () => {
      live = false;
    };
  }, [key, changed, online, tick]);

  return state.key === key ? state : { events: [], failed: false };
}
