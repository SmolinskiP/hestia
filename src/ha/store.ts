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
/** HA's own UI strings for states, e.g. "component.light.entity_component._.state.on". */
export const haStrings = signal<Record<string, string>>({});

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

export function connection(): Connection | null {
  return conn;
}

export function attach(c: Connection) {
  detach();
  conn = c;
  statusUnsub = c.onStatus(s => {
    batch(() => {
      status.value = s;
      haVersion.value = c.haVersion;
    });
  });
  c.start();
}

export function detach() {
  entitiesUnsub?.();
  statusUnsub?.();
  conn?.stop();
  conn = null;
  entitiesUnsub = statusUnsub = null;
}

/** Live states for these entities; null = every entity (editor browsing). */
export function watchEntities(ids: string[] | null) {
  if (!conn) return;
  entitiesUnsub?.();
  raw.clear();
  const msg: Record<string, unknown> = { type: "subscribe_entities" };
  if (ids) msg.entity_ids = ids;
  entitiesUnsub = conn.subscribe<EntitiesEvent>(msg, ev => {
    const touched = applyEntitiesEvent(raw, ev);
    batch(() => {
      for (const id of touched) {
        const s = sigs.get(id);
        if (s) s.value = raw.get(id);
      }
      entityCount.value = raw.size;
    });
  });
}

export async function loadMeta(c: Connection, language: string) {
  const [a, f, d, e] = await Promise.all([
    c.call<Area[]>({ type: "config/area_registry/list" }).catch(() => []),
    c.call<Floor[]>({ type: "config/floor_registry/list" }).catch(() => []),
    c.call<Device[]>({ type: "config/device_registry/list" }).catch(() => []),
    c.call<{ entities: EntityRegEntry[] }>({ type: "config/entity_registry/list_for_display" }).catch(() => ({ entities: [] })),
  ]);
  batch(() => {
    areas.value = a;
    floors.value = f;
    devices.value = d;
    entityRegistry.value = e.entities;
  });
  await loadStrings(c, language);
}

export async function loadStrings(c: Connection, language: string) {
  const res = await c
    .call<{ resources: Record<string, string> }>({ type: "frontend/get_translations", language, category: "entity_component" })
    .catch(() => ({ resources: {} }));
  haStrings.value = res.resources;
}

export function callService(domain: string, service: string, entityId: string, data: Record<string, unknown> = {}) {
  if (!conn) return Promise.reject(new Error("not connected"));
  return conn.call({ type: "call_service", domain, service, service_data: data, target: { entity_id: entityId } });
}
