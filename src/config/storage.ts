import type { Connection, Unsubscribe } from "../ha/connection";
import { normalizeConfig, type Config } from "./model";

/**
 * The configuration lives in Home Assistant's per-user frontend storage (the same place HA keeps
 * its own UI preferences). It follows the HA user of the token across PCs and monitors, survives
 * reinstalls and never lands in Wallpaper Engine's shared localStorage.
 */
export const STORAGE_KEY = "ha_wallpaper";

export async function loadConfig(conn: Connection): Promise<Config | null> {
  const res = await conn.call<{ value: unknown }>({ type: "frontend/get_user_data", key: STORAGE_KEY });
  return res.value == null ? null : normalizeConfig(res.value);
}

export function saveConfig(conn: Connection, config: Config): Promise<unknown> {
  return conn.call({ type: "frontend/set_user_data", key: STORAGE_KEY, value: config });
}

/** Live updates when another PC or monitor saves a change. */
export function watchConfig(conn: Connection, cb: (config: Config | null) => void): Unsubscribe {
  return conn.subscribe<{ value: unknown }>({ type: "frontend/subscribe_user_data", key: STORAGE_KEY }, ev => {
    cb(ev.value == null ? null : normalizeConfig(ev.value));
  });
}
