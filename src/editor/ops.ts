import { signal } from "@preact/signals";
import { MAX_TILE_COLUMNS, MAX_TILE_ROWS, newId, type Board, type Section, type Tile, type View } from "../config/model";
import { t } from "../i18n";
import { tileType } from "../tiles/registry";
import { change, changeBoard, draft, editBoardId } from "./state";

/** Where something sits on the edited board. */
export interface TilePath {
  view: string;
  section: string;
  tile: string;
}

export const selected = signal<TilePath | null>(null);

const view = (b: Board, id: string) => b.views.find(v => v.id === id);
const section = (v: View | undefined, id: string) => v?.sections.find(s => s.id === id);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

function moveIn<T>(list: T[], index: number, by: number) {
  const to = index + by;
  if (index < 0 || to < 0 || to >= list.length) return;
  const [item] = list.splice(index, 1);
  list.splice(to, 0, item);
}

// ---------- boards ----------

export function addBoard(name: string) {
  const id = newId();
  change(c => c.boards.push({ id, name, columns: 0, tileColumns: 4, views: [{ id: newId(), name: t("editor.view_new"), sections: [] }] }));
  // The draft is frozen while saving; only switch to the board if it was really added.
  if (draft.value?.boards.some(b => b.id === id)) editBoardId.value = id;
}

export function renameBoard(id: string, name: string) {
  change(c => {
    const b = c.boards.find(x => x.id === id);
    if (b) b.name = name;
  });
}

export function deleteBoard(id: string) {
  change(c => {
    if (c.boards.length > 1) c.boards = c.boards.filter(b => b.id !== id);
  });
}

export function setColumns(by: number) {
  changeBoard(b => (b.columns = clamp(b.columns + by, 0, 8)));
}

export function setTileColumns(by: number) {
  changeBoard(b => (b.tileColumns = clamp(b.tileColumns + by, 2, MAX_TILE_COLUMNS)));
}

// ---------- views ----------

/** Returns the new view's id. */
export function addView(): string {
  const id = newId();
  changeBoard(b => b.views.push({ id, name: t("editor.view_new"), sections: [] }));
  return id;
}

export function renameView(id: string, name: string) {
  changeBoard(b => {
    const v = view(b, id);
    if (v) v.name = name;
  });
}

export function moveView(id: string, by: number) {
  changeBoard(b => moveIn(b.views, b.views.findIndex(v => v.id === id), by));
}

export function deleteView(id: string) {
  changeBoard(b => {
    if (b.views.length > 1) b.views = b.views.filter(v => v.id !== id);
  });
}

// ---------- sections ----------

export function addSection(viewId: string) {
  changeBoard(b => view(b, viewId)?.sections.push({ id: newId(), span: 1, tiles: [] }));
}

export function updateSection(viewId: string, id: string, fn: (s: Section, b: Board) => void) {
  changeBoard(b => {
    const s = section(view(b, viewId), id);
    if (s) fn(s, b);
  });
}

export function moveSection(viewId: string, id: string, by: number) {
  changeBoard(b => {
    const v = view(b, viewId);
    if (v) moveIn(v.sections, v.sections.findIndex(s => s.id === id), by);
  });
}

export function deleteSection(viewId: string, id: string) {
  changeBoard(b => {
    const v = view(b, viewId);
    if (v) v.sections = v.sections.filter(s => s.id !== id);
  });
}

// ---------- tiles ----------

export function newTile(type: string, entity?: string): Tile {
  const tt = tileType(type);
  return { id: newId(), type, size: { ...tt.defaultSize }, entity, options: { ...tt.newOptions } };
}

export function addTile(viewId: string, sectionId: string, tile: Tile) {
  changeBoard(b => section(view(b, viewId), sectionId)?.tiles.push(tile));
}

export function updateTile(p: TilePath, fn: (tile: Tile) => void) {
  changeBoard(b => {
    const tile = section(view(b, p.view), p.section)?.tiles.find(x => x.id === p.tile);
    if (tile) fn(tile);
  });
}

export function resizeTile(p: TilePath, dw: number, dh: number) {
  updateTile(p, tile => {
    tile.size.w = clamp(tile.size.w + dw, 1, MAX_TILE_COLUMNS);
    tile.size.h = clamp(tile.size.h + dh, 1, MAX_TILE_ROWS);
  });
}

export function deleteTile(p: TilePath) {
  changeBoard(b => {
    const s = section(view(b, p.view), p.section);
    if (s) s.tiles = s.tiles.filter(x => x.id !== p.tile);
  });
  selected.value = null;
}

/** Drag and drop: puts the tile before `beforeTile` in the target section, or at its end. */
export function moveTile(p: TilePath, toSection: string, beforeTile: string | null) {
  if (beforeTile === p.tile) return;
  changeBoard(b => {
    const v = view(b, p.view);
    const from = section(v, p.section);
    const to = section(v, toSection);
    const tile = from?.tiles.find(x => x.id === p.tile);
    if (!from || !to || !tile) return;
    from.tiles = from.tiles.filter(x => x !== tile);
    const at = beforeTile ? to.tiles.findIndex(x => x.id === beforeTile) : -1;
    to.tiles.splice(at < 0 ? to.tiles.length : at, 0, tile);
  });
  selected.value = { ...p, section: toSection };
}
