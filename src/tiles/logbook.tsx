import { useEffect, useState } from "preact/hooks";
import { isEntityId } from "../config/model";
import { connection, entity, status } from "../ha/store";
import { lang, t } from "../i18n";
import { seriesLabels } from "./chart";
import { stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

interface LogEntry {
  when: number;
  entity_id: string;
  state?: string;
  message?: string;
}

const KEEP = 40;

/** Recent changes of the tile's entities: HA's logbook stream, history first, then live. */
function useLog(ids: string[], hours: number): LogEntry[] | undefined {
  const key = ids.join(",");
  const [log, setLog] = useState<{ key: string; list: LogEntry[] } | null>(null);
  // The connection is set up after the first render; its status re-renders the tile when it is.
  const conn = status.value === "idle" ? null : connection();
  useEffect(() => {
    if (!ids.length || !conn) return;
    // Loading until HA's first answer, which may also say there is nothing.
    setLog(null);
    // A getter, so a resubscription after a reconnect asks for the period as it is then.
    const msg = {
      type: "logbook/event_stream",
      entity_ids: ids,
      get start_time() {
        return new Date(Date.now() - hours * 3600000).toISOString();
      },
    };
    return conn.subscribe<{ events?: LogEntry[] }>(msg, e => {
      const add = (Array.isArray(e?.events) ? e.events : []).filter(x => typeof x.when === "number" && x.entity_id);
      setLog(prev => {
        const seen = new Set((prev?.key === key ? prev.list : []).map(x => `${x.entity_id}@${x.when}`));
        const list = [...(prev?.key === key ? prev.list : []), ...add.filter(x => !seen.has(`${x.entity_id}@${x.when}`))];
        return { key, list: list.sort((a, b) => b.when - a.when).slice(0, KEEP) };
      });
    });
  }, [key, hours, conn]);
  // The period rolls forward even when nothing happens: drop what fell out of it, checked each minute.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const from = (now - hours * 3600000) / 1000;
  return log && log.key === key ? log.list.filter(x => x.when >= from) : undefined;
}

function when(ts: number): string {
  const d = new Date(ts * 1000);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat(lang.value, sameDay ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(d);
}

/** What happened lately: who came home, when the door opened, when motion was seen. */
function LogbookTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const extra = Array.isArray(o.entities) ? (o.entities as unknown[]).filter(isEntityId) : [];
  const ids = [...new Set([tile.entity, ...extra].filter((x): x is string => !!x))];
  const hours = typeof o.hours === "number" ? o.hours : 24;
  const count = typeof o.count === "number" ? o.count : 8;
  const labels = seriesLabels(o.labels);
  const log = useLog(ids, hours);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class="tile--logbook">
      {!log ? (
        <div class="cal-empty">…</div>
      ) : !log.length ? (
        <div class="cal-empty">{t("logbook.empty")}</div>
      ) : (
        <div class="log-list">
          {log.slice(0, count).map(x => {
            const e = entity(x.entity_id).value;
            const name = labels[x.entity_id] || e?.attributes.friendly_name || x.entity_id;
            const what = x.state !== undefined && e ? stateLabel({ ...e, state: x.state }) : (x.message ?? "");
            return (
              <div class="log-row" key={`${x.entity_id}@${x.when}`}>
                <span class="log-time">{when(x.when)}</span>
                <span class="log-name">{name}</span>
                <span class="log-what">{what}</span>
              </div>
            );
          })}
        </div>
      )}
    </TileFrame>
  );
}

export const logbookTile: TileType = {
  type: "logbook",
  label: "tile.type.logbook",
  description: "tile.desc.logbook",
  domains: null,
  defaultSize: { w: 4, h: 3 },
  options: [
    { key: "entities", label: "editor.opt.more_entities", kind: "entities", count: 7 },
    { key: "labels", label: "editor.opt.names", kind: "labels" },
    { key: "hours", label: "editor.opt.hours", kind: "number", min: 1, max: 168, step: 1, default: 24 },
    { key: "count", label: "editor.opt.count", kind: "number", min: 2, max: 20, step: 1, default: 8 },
  ],
  services: [],
  Component: LogbookTile,
};
