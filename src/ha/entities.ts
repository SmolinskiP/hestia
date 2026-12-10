export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, any>;
  last_changed: number;
  last_updated: number;
}

/** Compressed state as sent by `subscribe_entities`. */
interface CompressedState {
  s?: string;
  a?: Record<string, any>;
  lc?: number;
  lu?: number;
}

export interface EntitiesEvent {
  a?: Record<string, CompressedState>;
  c?: Record<string, { "+"?: CompressedState; "-"?: { a?: string[] } }>;
  r?: string[];
}

/**
 * Applies one `subscribe_entities` event to the map and returns the ids it touched.
 * HA's format: added states always carry `lc` and carry `lu` only when it differs; a diff carries
 * `lc` when the state changed (last_updated equals it then) and `lu` when only attributes changed.
 * Changed entities are replaced with new objects so signal-based views notice the change.
 */
export function applyEntitiesEvent(map: Map<string, HassEntity>, ev: EntitiesEvent): string[] {
  const touched: string[] = [];
  if (ev.a) {
    for (const [id, e] of Object.entries(ev.a)) {
      const lc = e.lc ?? 0;
      map.set(id, { entity_id: id, state: e.s ?? "", attributes: e.a ?? {}, last_changed: lc, last_updated: e.lu ?? lc });
      touched.push(id);
    }
  }
  if (ev.c) {
    for (const [id, diff] of Object.entries(ev.c)) {
      const cur = map.get(id);
      if (!cur) continue;
      const next: HassEntity = { ...cur, attributes: { ...cur.attributes } };
      const plus = diff["+"];
      if (plus) {
        if (plus.s !== undefined) next.state = plus.s;
        if (plus.a) Object.assign(next.attributes, plus.a);
        if (plus.lc !== undefined) next.last_changed = next.last_updated = plus.lc;
        else if (plus.lu !== undefined) next.last_updated = plus.lu;
      }
      const minus = diff["-"];
      if (minus?.a) for (const k of minus.a) delete next.attributes[k];
      map.set(id, next);
      touched.push(id);
    }
  }
  if (ev.r) {
    for (const id of ev.r) {
      if (map.delete(id)) touched.push(id);
    }
  }
  return touched;
}

export const domainOf = (entityId: string) => entityId.slice(0, entityId.indexOf("."));

export const isUnavailable = (e: HassEntity | undefined) => !e || e.state === "unavailable" || e.state === "unknown";
