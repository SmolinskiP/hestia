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
}

export interface View {
  id: string;
  name: string;
  sections: Section[];
}

export interface Board {
  id: string;
  name: string;
  /** Section columns side by side. */
  columns: number;
  views: View[];
}

export interface Config {
  version: number;
  boards: Board[];
}

export const TILE_COLUMNS = 4;

const ENTITY_ID = /^[a-z0-9_]+\.[a-z0-9_]+$/;

/** A single, well-formed entity id (HA would also accept comma-separated lists in a target). */
export function isEntityId(v: unknown): v is string {
  return typeof v === "string" && ENTITY_ID.test(v);
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function emptyConfig(): Config {
  return { version: CONFIG_VERSION, boards: [] };
}

const clampInt = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : def;
  return Math.min(max, Math.max(min, n));
};
const str = (v: unknown, def = "") => (typeof v === "string" ? v : def);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, any> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, any>) : {});

/**
 * Turns whatever is stored (older versions, hand-edited or imported JSON) into a valid Config.
 * Unknown fields are dropped; missing ones get defaults.
 */
export function normalizeConfig(input: unknown): Config {
  const raw = obj(input);
  // Missing ids are derived from the position, so every normalisation of the same data gives the same ids.
  const boards = arr(raw.boards).map((b, bi) => {
    const board = obj(b);
    const bid = str(board.id) || `b${bi}`;
    return {
      id: bid,
      name: str(board.name, "Home"),
      columns: clampInt(board.columns, 1, 6, 2),
      views: arr(board.views).map((v, vi) => {
        const view = obj(v);
        const vid = str(view.id) || `${bid}v${vi}`;
        return {
          id: vid,
          name: str(view.name, "Main"),
          sections: arr(view.sections).map((s, si) => {
            const sec = obj(s);
            const sid = str(sec.id) || `${vid}s${si}`;
            return {
              id: sid,
              title: typeof sec.title === "string" ? sec.title : undefined,
              span: clampInt(sec.span, 1, 6, 1),
              tiles: arr(sec.tiles).map((t, ti) => {
                const tile = obj(t);
                const size = obj(tile.size);
                return {
                  id: str(tile.id) || `${sid}t${ti}`,
                  type: str(tile.type, "entity"),
                  size: { w: clampInt(size.w, 1, TILE_COLUMNS, 2), h: clampInt(size.h, 1, 4, 1) },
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
  return { version: CONFIG_VERSION, boards };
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
  for (const v of board.views) for (const s of v.sections) for (const t of s.tiles) if (t.entity) ids.add(t.entity);
  return [...ids].sort();
}
