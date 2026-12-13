export const CONFIG_VERSION = 1;

export interface TileSize { w: number; h: number }

export interface Tile {
  id: string;
  type: string;
  size: TileSize;
  entity?: string;
  /** Per-type options, edited through the type's schema. */
  options: Record<string, unknown>;
}

export interface Section {
  id: string;
  title?: string;
  /** Columns of the board this section spans. */
  span: number;
  tiles: Tile[];
  /** Shown as a window over the board when its entity changes (doorbell, intercom). */
  popup?: Popup;
}

/** When a section pops up: its entity turning `to` (an event entity: firing, of type `to` when set). */
export interface Popup {
  entity: string;
  to: string;
  /** Seconds the window stays; 0 = until closed. */
  timeout: number;
  /** Only as a window: hidden on the board outside the editor. */
  only: boolean;
}

export function normalizePopup(input: unknown): Popup | undefined {
  const p = obj(input);
  if (!isEntityId(p.entity)) return undefined;
  return { entity: p.entity, to: str(p.to, p.entity.startsWith("event.") ? "" : "on"), timeout: clampInt(p.timeout, 0, 600, 60), only: p.only === true };
}

export interface View {
  id: string;
  name: string;
  sections: Section[];
}

export interface Board {
  id: string;
  name: string;
  /** Section columns side by side; 0 = as many as fit the screen. */
  columns: number;
  /** Tile columns inside each section (2-8); more columns, narrower tiles. */
  tileColumns: number;
  views: View[];
  /** What the board's heading shows; the name when unset. */
  header?: Header;
}

/** A board's heading: its name, a text of your own, or a field of a JSON/XML/text document on the web. */
export interface Header {
  kind: "name" | "text" | "url";
  text?: string;
  url?: string;
  /** JSON: a dotted path (items.0.title); XML: a CSS selector (item > title); empty = the whole text. */
  field?: string;
  /** Minutes between downloads. */
  refresh?: number;
}

/** A Stoic quote of the day, until the heading is changed. */
export const DEFAULT_HEADER: Header = { kind: "url", url: "https://dailystoic.pl/quote/text_en.json", field: "quote", refresh: 60 };

export function normalizeHeader(input: unknown): Header {
  const h = obj(input);
  if (h.kind === "name") return { kind: "name" };
  if (h.kind === "text") return { kind: "text", text: str(h.text, "") };
  if (h.kind === "url" && typeof h.url === "string" && /^https?:\/\//i.test(h.url)) return { kind: "url", url: h.url, field: str(h.field, ""), refresh: clampInt(h.refresh, 5, 1440, 60) };
  return { ...DEFAULT_HEADER };
}

/** Look and feel, shared by every PC and monitor of this HA user (edited in the wallpaper's settings panel). */
export interface Settings {
  theme: string;
  variant: "auto" | "light" | "dark";
  effects: boolean;
  boot: boolean;
  sounds: boolean;
  /** 0-100 */
  volume: number;
  /** Per theme: its own option values (colours, effects), checked against the theme when used. */
  themes: Record<string, Record<string, unknown>>;
  /** Weather entity the themes react to; "" = the first one HA has. */
  weather: string;
  /** Per theme: the light/dark choice last used with it, restored when switching back. */
  variants: Record<string, "auto" | "light" | "dark">;
  /** 12 or 24 hour clock; auto follows the language. */
  clock: "auto" | "12" | "24";
}

export interface Config {
  version: number;
  settings: Settings;
  boards: Board[];
}

export const DEFAULT_SETTINGS: Settings = { theme: "archive", variant: "auto", effects: true, boot: true, sounds: true, volume: 50, weather: "", themes: {}, variants: {}, clock: "auto" };

export function normalizeSettings(input: unknown): Settings {
  const s = obj(input);
  const d = DEFAULT_SETTINGS;
  return {
    theme: str(s.theme, d.theme),
    variant: s.variant === "light" || s.variant === "dark" ? s.variant : "auto",
    effects: typeof s.effects === "boolean" ? s.effects : d.effects,
    boot: typeof s.boot === "boolean" ? s.boot : d.boot,
    sounds: typeof s.sounds === "boolean" ? s.sounds : d.sounds,
    volume: clampInt(s.volume, 0, 100, d.volume),
    weather: isEntityId(s.weather) && s.weather.startsWith("weather.") ? s.weather : "",
    themes: Object.fromEntries(Object.entries(obj(s.themes)).map(([k, v]) => [k, obj(v)])),
    clock: s.clock === "12" || s.clock === "24" ? s.clock : "auto",
    variants: Object.fromEntries(Object.entries(obj(s.variants)).filter((e): e is [string, "auto" | "light" | "dark"] => e[1] === "auto" || e[1] === "light" || e[1] === "dark")),
  };
}

/** Widest a tile can be, in tile columns. */
export const MAX_TILE_COLUMNS = 8;
/** Tallest a tile can be, in rows (maps and charts want room). */
export const MAX_TILE_ROWS = 8;

const ENTITY_ID = /^[a-z0-9_]+\.[a-z0-9_]+$/;

/** A single, well-formed entity id (HA would also accept comma-separated lists in a target). */
export function isEntityId(v: unknown): v is string {
  return typeof v === "string" && ENTITY_ID.test(v);
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function emptyConfig(): Config {
  return { version: CONFIG_VERSION, settings: normalizeSettings({}), boards: [] };
}

const clampInt = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : def;
  return Math.min(max, Math.max(min, n));
};
const str = (v: unknown, def = "") => (typeof v === "string" ? v : def);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, any> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, any>) : {});

/** Positional default ids that never collide with ids siblings already have. */
function idsFor(items: unknown[], prefix: string): string[] {
  const explicit = items.map(i => str(obj(i).id));
  const used = new Set(explicit.filter(Boolean));
  return explicit.map((id, i) => {
    if (id) return id;
    let candidate = `${prefix}${i}`;
    for (let n = 1; used.has(candidate); n++) candidate = `${prefix}${i}_${n}`;
    used.add(candidate);
    return candidate;
  });
}

/**
 * Turns whatever is stored (older versions, hand-edited or imported JSON) into a valid Config.
 * Unknown fields are dropped; missing ones get defaults.
 */
export function normalizeConfig(input: unknown): Config {
  const raw = obj(input);
  // Missing ids are derived from the position, so every normalisation of the same data gives the same ids.
  const rawBoards = arr(raw.boards);
  const boardIds = idsFor(rawBoards, "b");
  const boards = rawBoards.map((b, bi) => {
    const board = obj(b);
    const bid = boardIds[bi];
    const rawViews = arr(board.views);
    const columns = clampInt(board.columns, 0, 8, 0);
    const viewIds = idsFor(rawViews, `${bid}v`);
    return {
      id: bid,
      name: str(board.name, "Home"),
      columns,
      tileColumns: clampInt(board.tileColumns, 2, MAX_TILE_COLUMNS, 4),
      header: normalizeHeader(board.header),
      views: rawViews.map((v, vi) => {
        const view = obj(v);
        const vid = viewIds[vi];
        const rawSections = arr(view.sections);
        const sectionIds = idsFor(rawSections, `${vid}s`);
        return {
          id: vid,
          name: str(view.name, "Main"),
          sections: rawSections.map((s, si) => {
            const sec = obj(s);
            const sid = sectionIds[si];
            const rawTiles = arr(sec.tiles);
            const tileIds = idsFor(rawTiles, `${sid}t`);
            return {
              id: sid,
              title: typeof sec.title === "string" ? sec.title : undefined,
              // Kept as set; the board clamps it to the columns that exist when it lays out.
              span: clampInt(sec.span, 1, 8, 1),
              popup: normalizePopup(sec.popup),
              tiles: rawTiles.map((t, ti) => {
                const tile = obj(t);
                const size = obj(tile.size);
                return {
                  id: tileIds[ti],
                  type: str(tile.type, "entity"),
                  size: { w: clampInt(size.w, 1, MAX_TILE_COLUMNS, 2), h: clampInt(size.h, 1, MAX_TILE_ROWS, 1) },
                  entity: isEntityId(tile.entity) ? tile.entity : undefined,
                  options: obj(tile.options),
                } satisfies Tile;
              }),
            } satisfies Section;
          }),
        } satisfies View;
      }),
    } satisfies Board;
  });
  return { version: CONFIG_VERSION, settings: normalizeSettings(raw.settings), boards };
}

/** The board for this monitor: by name or id (case-insensitive), else the first one. */
export function pickBoard(config: Config, wanted: string): Board | undefined {
  const w = wanted.trim().toLowerCase();
  if (w) {
    const hit = config.boards.find(b => b.name.toLowerCase() === w || b.id.toLowerCase() === w);
    if (hit) return hit;
  }
  return config.boards[0];
}

export function boardEntities(board: Board): string[] {
  const ids = new Set<string>();
  for (const v of board.views)
    for (const s of v.sections) {
      if (s.popup) ids.add(s.popup.entity);
      for (const t of s.tiles) {
        if (t.entity) ids.add(t.entity);
        // More entities a tile shows besides its own (chart series).
        if (Array.isArray(t.options.entities)) for (const e of t.options.entities) if (isEntityId(e)) ids.add(e);
      }
    }
  return [...ids].sort();
}
