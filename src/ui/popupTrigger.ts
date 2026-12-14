import type { Popup } from "../config/model";
import { domainOf, type HassEntity } from "../ha/entities";

/** A change older than this (seen only after a reconnect) no longer calls anyone to the door. */
const STALE_S = 120;

/** Scripts and automations pop up on every run: they can start and finish between two updates, so their state may never be seen "on". */
export function firesOnRun(entityId: string): boolean {
  const d = domainOf(entityId);
  return d === "script" || d === "automation";
}

/**
 * Whether a state change pops a section up. The first state seen never does (start, reconnect),
 * nor a change HA reports late. Event entities fire on every new event, of type `to` when set.
 */
export function popupFires(prev: HassEntity | undefined, next: HassEntity | undefined, popup: Popup, nowS: number, lastEvent?: string): boolean {
  if (!prev || !next) return false;
  if (firesOnRun(next.entity_id)) {
    const at = next.attributes.last_triggered;
    if (typeof at !== "string" || at === prev.attributes.last_triggered) return false;
    const ms = Date.parse(at);
    return !Number.isNaN(ms) && nowS - ms / 1000 <= STALE_S;
  }
  if (next.state === prev.state) return false;
  if (next.state === "unavailable" || next.state === "unknown") return false;
  if (nowS - next.last_changed > STALE_S) return false;
  if (domainOf(next.entity_id) === "event") {
    // An event entity coming back from unavailable shows its last event again, with a fresh last_changed.
    const ms = Date.parse(next.state);
    // The same event restored after unavailable is not a new ring.
    return !Number.isNaN(ms) && next.state !== lastEvent && nowS - ms / 1000 <= STALE_S && (!popup.to || next.attributes.event_type === popup.to);
  }
  return next.state === popup.to && prev.state !== popup.to;
}
