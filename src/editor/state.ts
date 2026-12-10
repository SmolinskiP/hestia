import { computed, signal } from "@preact/signals";
import { adoptConfig, board, config } from "../app";
import { DEFAULT_SETTINGS, emptyConfig, normalizeConfig, type Board, type Config, type Settings } from "../config/model";
import { saveConfig } from "../config/storage";
import { connection } from "../ha/store";

/**
 * Editing works on a draft copy of the whole configuration. Nothing reaches Home Assistant until
 * "Done"; "Cancel" drops the draft. Live updates from other PCs are not merged into an open draft.
 */
export const editing = signal(false);
export const draft = signal<Config | null>(null);
/** The board being edited (boards can be switched, added and removed while editing). */
export const editBoardId = signal("");
export const saving = signal(false);
export const saveError = signal("");

const past: Config[] = [];
const future: Config[] = [];
const rev = signal(0);
export const canUndo = computed(() => (rev.value, past.length > 0));
export const canRedo = computed(() => (rev.value, future.length > 0));

export const editedBoard = computed<Board | null>(() => draft.value?.boards.find(b => b.id === editBoardId.value) ?? null);
/** What the screen shows: the draft while editing, the live board otherwise. */
export const shownBoard = computed(() => (editing.value ? editedBoard.value : board.value));

/** Look and feel in effect: the draft's while editing (live preview), else the saved one, else the last one seen here. */
const CACHE_KEY = "haw.settings";
function cached(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
const lastSeen = cached();
export const settings = computed<Settings>(() => (editing.value && draft.value ? draft.value.settings : config.value?.settings ?? lastSeen));
/** Remembered so the next start (boot screen, theme) looks right before Home Assistant answers. */
export function rememberSettings(s: Settings) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(s));
  } catch {}
}

export function beginEdit() {
  const base = structuredClone(config.value ?? emptyConfig());
  const current = board.value;
  // The starter board is not saved anywhere yet: editing it makes it a real board.
  if (current && !base.boards.some(b => b.id === current.id)) base.boards.push(structuredClone(current));
  if (!base.boards.length) base.boards.push(normalizeConfig({ boards: [{ name: "Home", views: [{ name: "Main" }] }] }).boards[0]);
  draft.value = base;
  editBoardId.value = current && base.boards.some(b => b.id === current.id) ? current.id : base.boards[0].id;
  past.length = future.length = 0;
  rev.value++;
  saveError.value = "";
  editing.value = true;
}

/** Applies one edit to a copy of the draft; every call is one undo step. */
export function change(fn: (c: Config) => void) {
  const cur = draft.value;
  if (!cur) return;
  const next = structuredClone(cur);
  fn(next);
  past.push(cur);
  if (past.length > 100) past.shift();
  future.length = 0;
  draft.value = normalizeConfig(next);
  if (!draft.value.boards.some(b => b.id === editBoardId.value)) editBoardId.value = draft.value.boards[0]?.id ?? "";
  rev.value++;
}

/** Edits the board being edited. */
export function changeBoard(fn: (b: Board) => void) {
  change(c => {
    const b = c.boards.find(x => x.id === editBoardId.value);
    if (b) fn(b);
  });
}

export function undo() {
  const prev = past.pop();
  if (!prev || !draft.value) return;
  future.push(draft.value);
  draft.value = prev;
  if (!prev.boards.some(b => b.id === editBoardId.value)) editBoardId.value = prev.boards[0]?.id ?? "";
  rev.value++;
}

export function redo() {
  const next = future.pop();
  if (!next || !draft.value) return;
  past.push(draft.value);
  draft.value = next;
  if (!next.boards.some(b => b.id === editBoardId.value)) editBoardId.value = next.boards[0]?.id ?? "";
  rev.value++;
}

export function cancelEdit() {
  editing.value = false;
  draft.value = null;
}

export async function saveEdit() {
  const conn = connection();
  const cfg = draft.value;
  if (!conn || !cfg || saving.value) return;
  saving.value = true;
  saveError.value = "";
  try {
    await saveConfig(conn, cfg);
    adoptConfig(cfg, editBoardId.value);
    rememberSettings(cfg.settings);
    editing.value = false;
    draft.value = null;
  } catch (e) {
    saveError.value = e instanceof Error ? e.message : String(e);
  } finally {
    saving.value = false;
  }
}
