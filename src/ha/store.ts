import { batch, signal, type Signal } from "@preact/signals";
import type { ConnStatus, Connection, Unsubscribe } from "./connection";
import { applyEntitiesEvent, type EntitiesEvent, type HassEntity } from "./entities";

export interface Area { area_id: string; name: string; floor_id?: string | null; icon?: string | null }
export interface Floor { floor_id: string; name: string; level?: number | null }
export interface Device { id: string; name: string | null; name_by_user: string | null; area_id: string | null }
/** One row of `config/entity_registry/list_for_display` (short keys as HA sends them). */
export interface EntityRegEntry {
  ei: string;   // entity_id
  ai?: string;  // area_id
  di?: string;  // device_id
  en?: string;  // name
  ec?: number;  // entity_category index
  hb?: boolean; // hidden
}

export const status = signal<ConnStatus>("idle");
export const haVersion = signal("");
export const areas = signal<Area[]>([]);
export const floors = signal<Floor[]>([]);
export const devices = signal<Device[]>([]);
export const entityRegistry = signal<EntityRegEntry[]>([]);
/** Count of entities in the current subscription (all of them while the editor browses). */
export const entityCount = signal(0);
/** Every weather entity HA has, registered or not (a template weather may lack a unique id). */
export const weatherIds = signal<string[]>([]);
/** HA's own UI strings for states, e.g. "component.light.entity_component._.state.on". */
export const haStrings = signal<Record<string, string>>({});
/** http(s) address of HA ("" in demo mode), for pictures HA serves by path. */
export const haBase = signal("");

/** A picture path from HA (entity_picture) as a full URL; absolute and data: URLs pass through. */
export function haUrl(path: string): string {
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return haBase.value + (path.startsWith("/") ? path : "/" + path);
}

const raw = new Map<string, HassEntity>();
const sigs = new Map<string, Signal<HassEntity | undefined>>();

export function entity(id: string): Signal<HassEntity | undefined> {
  let s = sigs.get(id);
  if (!s) {
    s = signal(raw.get(id));
    sigs.set(id, s);
  }
  return s;
}

export function allEntities(): HassEntity[] {
  return [...raw.values()];
}

let conn: Connection | null = null;
let entitiesUnsub: Unsubscribe | null = null;
let statusUnsub: Unsubscribe | null = null;
let notifUnsub: Unsubscribe | null = null;

/** A persistent notification as HA keeps it (Settings > Notifications). */
export interface Notification { notification_id: string; title?: string | null; message: string; created_at: string }
export const notifications = signal<Notification[]>([]);

interface NotificationsEvent { type: "current" | "added" | "updated" | "removed"; notifications: Record<string, Notification> }

/** The list after one event: `current` is a full snapshot, the rest are changes. Newest first. */
export function applyNotifications(list: Notification[], ev: NotificationsEvent): Notification[] {
  const map = new Map(ev.type === "current" ? [] : list.map(n => [n.notification_id, n]));
  for (const [id, n] of Object.entries(ev.notifications ?? {})) {
    if (ev.type === "removed") map.delete(id);
    else map.set(id, { ...n, notification_id: id });
  }
  return [...map.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function connection(): Connection | null {
  return conn;
}

/** Set whenever the next entities event is a full snapshot (new subscription or reconnect). */
let expectSnapshot = true;

export function attach(c: Connection) {
  detach();
  conn = c;
  statusUnsub = c.onStatus(s => {
    if (s !== "ready") expectSnapshot = true;
    batch(() => {
      status.value = s;
      haVersion.value = c.haVersion;
    });
  });
  notifUnsub = c.subscribe<NotificationsEvent>({ type: "persistent_notification/subscribe" }, ev => {
    notifications.value = applyNotifications(notifications.value, ev);
  });
  c.start();
}

export function detach() {
  entitiesUnsub?.();
  statusUnsub?.();
  notifUnsub?.();
  conn?.stop();
  conn = null;
  entitiesUnsub = statusUnsub = notifUnsub = null;
  notifications.value = [];
  watched = "";
  raw.clear();
  batch(() => {
    for (const s of sigs.values()) s.value = undefined;
    entityCount.value = 0;
    status.value = "idle";
  });
}

let watched = "";

/** Live states for these entities; null = every entity (editor browsing). */
export function watchEntities(ids: string[] | null) {
  if (!conn) return;
  const key = ids ? ids.join(",") : "*";
  if (key === watched) return;
  watched = key;
  entitiesUnsub?.();
  entitiesUnsub = null;
  raw.clear();
  expectSnapshot = true;
  // HA treats an empty entity_ids list as "everything", so an empty board subscribes to nothing.
  if (ids && ids.length === 0) {
    batch(() => {
      for (const s of sigs.values()) s.value = undefined;
      entityCount.value = 0;
    });
    return;
  }
  const msg: Record<string, unknown> = { type: "subscribe_entities" };
  if (ids) msg.entity_ids = ids;
  entitiesUnsub = conn.subscribe<EntitiesEvent>(msg, ev => {
    const snapshot = expectSnapshot && !!ev.a;
    if (snapshot) {
      expectSnapshot = false;
      raw.clear();
    }
    const touched = applyEntitiesEvent(raw, ev);
    batch(() => {
      for (const id of touched) {
        const s = sigs.get(id);
        if (s) s.value = raw.get(id);
      }
      // Entities gone while disconnected (removed, renamed) must not keep their old state.
      if (snapshot) for (const [id, s] of sigs) if (!raw.has(id)) s.value = undefined;
      entityCount.value = raw.size;
    });
  });
}

export async function loadMeta(c: Connection, language: string) {
  const [a, f, d, e, st] = await Promise.all([
    c.call<Area[]>({ type: "config/area_registry/list" }).catch(() => []),
    c.call<Floor[]>({ type: "config/floor_registry/list" }).catch(() => []),
    c.call<Device[]>({ type: "config/device_registry/list" }).catch(() => []),
    c.call<{ entities: EntityRegEntry[] }>({ type: "config/entity_registry/list_for_display" }).catch(() => ({ entities: [] })),
    c.call<{ entity_id: string }[]>({ type: "get_states" }).catch(() => []),
  ]);
  if (conn !== c) return;
  batch(() => {
    areas.value = a;
    floors.value = f;
    devices.value = d;
    entityRegistry.value = e.entities;
    weatherIds.value = st.map(x => x.entity_id).filter(id => id.startsWith("weather.")).sort();
  });
  await loadStrings(c, language);
}

export async function loadStrings(c: Connection, language: string) {
  const res = await c
    .call<{ resources: Record<string, string> }>({ type: "frontend/get_translations", language, category: "entity_component" })
    .catch(() => ({ resources: {} }));
  if (conn === c) haStrings.value = res.resources;
}

/** Removes a notification in HA; the subscription then drops it from the list. */
export function dismissNotification(id: string) {
  if (!conn) return Promise.reject(new Error("not connected"));
  return conn.call({ type: "call_service", domain: "persistent_notification", service: "dismiss", service_data: { notification_id: id } });
}

export function callService(domain: string, service: string, entityId: string, data: Record<string, unknown> = {}) {
  if (!conn) return Promise.reject(new Error("not connected"));
  return conn.call({ type: "call_service", domain, service, service_data: data, target: { entity_id: entityId } });
}
