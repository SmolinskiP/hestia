import type { HassEntity } from "../ha/entities";
import { domainOf } from "../ha/entities";
import type { Area, Device, EntityRegEntry } from "../ha/store";
import { newId, type Board, type Section, type Tile } from "./model";

const MAX_TILES_PER_AREA = 8;
const SENSOR_CLASSES = new Set(["temperature", "humidity", "co2", "pm25"]);

/**
 * Which tile a starter board uses for an entity, or null to leave it out. Switches are left out on
 * purpose: a switch can be a door lock or a gate, and nobody chose to put those on the desktop yet.
 */
export function starterTileType(e: HassEntity): string | null {
  if (e.state === "unavailable" || e.state === "unknown") return null;
  const d = domainOf(e.entity_id);
  if (d === "light") return "light";
  if (d === "sensor" && SENSOR_CLASSES.has(e.attributes.device_class) && !isNaN(parseFloat(e.state))) return "sensor";
  return null;
}

const ORDER = ["light", "sensor"];

/** One section per area with its lights, switches and climate sensors. */
export function buildStarterBoard(opts: {
  name: string;
  states: HassEntity[];
  areas: Area[];
  devices: Device[];
  registry: EntityRegEntry[];
}): Board {
  const deviceArea = new Map(opts.devices.map(d => [d.id, d.area_id]));
  const reg = new Map(opts.registry.map(r => [r.ei, r]));
  const byArea = new Map<string, Tile[]>();

  for (const e of opts.states) {
    const r = reg.get(e.entity_id);
    if (!r || r.hb || r.ec !== undefined) continue;
    const area = r.ai ?? (r.di ? deviceArea.get(r.di) : null);
    if (!area) continue;
    const type = starterTileType(e);
    if (!type) continue;
    const list = byArea.get(area) ?? [];
    list.push({ id: newId(), type, entity: e.entity_id, size: { w: 2, h: 1 }, options: {} });
    byArea.set(area, list);
  }

  const sections: Section[] = [];
  for (const area of [...opts.areas].sort((a, b) => a.name.localeCompare(b.name))) {
    const tiles = byArea.get(area.area_id);
    if (!tiles?.length) continue;
    tiles.sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.entity!.localeCompare(b.entity!));
    sections.push({ id: newId(), title: area.name, span: 1, tiles: tiles.slice(0, MAX_TILES_PER_AREA) });
  }

  return { id: newId(), name: opts.name, columns: 0, tileColumns: 4, views: [{ id: newId(), name: opts.name, sections }] };
}
