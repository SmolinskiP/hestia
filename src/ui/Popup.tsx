import { effect, signal } from "@preact/signals";
import { board, navigate } from "../app";
import type { Board, Section } from "../config/model";
import { editing, shownBoard } from "../editor/state";
import type { HassEntity } from "../ha/entities";
import { entity } from "../ha/store";
import { t } from "../i18n";
import { play } from "../sound";
import { entityName } from "../tiles/common";
import { tileCtx, tileType } from "../tiles/registry";
import { openTile } from "./Details";
import { popupFires } from "./popupTrigger";
import { hm } from "./time";

/** Sections up as windows, newest last: when each popped up and when it closes by itself (0 = never). */
export const popups = signal<{ view: string; section: string; at: number; until: number; preview?: boolean }[]>([]);

const same = (p: { view: string; section: string }, view: string, section: string) => p.view === view && p.section === section;

export function showPopup(view: string, section: string, timeout: number, preview = false) {
  play("open");
  const at = Date.now();
  popups.value = [...popups.value.filter(p => !same(p, view, section)), { view, section, at, until: timeout > 0 ? at + timeout * 1000 : 0, preview }];
}

// A preview from the editor ends with the edit session (saved, cancelled or locked).
effect(() => {
  if (!editing.value && popups.peek().some(p => p.preview)) popups.value = popups.peek().filter(p => !p.preview);
});

function closePopup(view: string, section: string) {
  popups.value = popups.value.filter(p => !same(p, view, section));
}

/** Pushes a popup's own deadline back (it is being used). */
function keepOpen(view: string, section: string, timeout: number) {
  if (timeout > 0) popups.value = popups.value.map(p => (same(p, view, section) ? { ...p, until: Date.now() + timeout * 1000 } : p));
}

// Each popup closes at its own deadline, also when another one covers it.
let sweep: ReturnType<typeof setTimeout> | undefined;
effect(() => {
  clearTimeout(sweep);
  const deadlines = popups.value.map(p => p.until).filter(u => u > 0);
  if (!deadlines.length) return;
  sweep = setTimeout(() => {
    const now = Date.now();
    popups.value = popups.value.filter(p => !p.until || p.until > now);
  }, Math.max(0, Math.min(...deadlines) - Date.now()) + 20);
});

function findSection(b: Board | null, view: string, id: string): Section | undefined {
  return b?.views.find(v => v.id === view)?.sections.find(s => s.id === id);
}

// Watches every popup's entity on the live board. The editor shows none, but keeps the last states
// so leaving it does not count as a change.
const last = new Map<string, HassEntity | undefined>();
/** Per event entity: the last event seen, kept across unavailable so a restored one does not ring again. */
const lastEvent = new Map<string, string>();
effect(() => {
  const b = board.value;
  if (!b) {
    last.clear();
    lastEvent.clear();
    popups.value = [];
    return;
  }
  const now = Date.now() / 1000;
  for (const v of b.views)
    for (const s of v.sections) {
      if (!s.popup) continue;
      const key = `${v.id}/${s.id}:${s.popup.entity}`;
      const next = entity(s.popup.entity).value;
      if (last.has(key) && !editing.peek() && popupFires(last.get(key), next, s.popup, now, lastEvent.get(key))) showPopup(v.id, s.id, s.popup.timeout);
      last.set(key, next);
      if (next && !Number.isNaN(Date.parse(next.state))) lastEvent.set(key, next.state);
    }
});

const noop = () => {};

/** The newest popped-up section as a window: its tiles work as on the board. Closes by click outside, the button or its timeout. */
export function PopupWindow({ readOnly }: { readOnly: boolean }) {
  const b = shownBoard.value;
  const top = popups.value[popups.value.length - 1];
  const found = top ? findSection(b, top.view, top.section) : undefined;
  // A section whose popup rule was removed (here or on another PC) closes its window.
  const section = found?.popup ? found : undefined;
  if (!top || !section || !b) {
    if (top && b) queueMicrotask(() => closePopup(top.view, top.section));
    return null;
  }
  const close = () => {
    play("close");
    closePopup(top.view, top.section);
  };
  const trigger = section.popup ? entity(section.popup.entity).value : undefined;
  const title = section.title || (section.popup ? entityName({ id: "", type: "entity", size: { w: 1, h: 1 }, entity: section.popup.entity, options: {} }, trigger) : "");
  // A preview from the editor only shows: nothing in it may act on the live board.
  const preview = !!top.preview || editing.value;
  // Details opened from a popup stay in front of any popup still queued behind it.
  if (openTile.value && !preview) return null;
  const locked = readOnly || preview;
  return (
    <div class="details-scrim popup-scrim" onPointerDown={e => e.target === e.currentTarget && close()}>
      <div class="details details--popup" key={`${top.view}/${top.section}/${top.at}`} onPointerDown={() => keepOpen(top.view, top.section, section.popup?.timeout ?? 0)}>
        <div class="details-head">
          <span class="sq" />
          <span class="details-title">{title}</span>
          <span class="details-state">{new Date(top.at).toLocaleTimeString(undefined, hm())}</span>
          <button class="details-close" onClick={close} aria-label={t("details.close")} />
        </div>
        <div class="details-body">
          <div class="section-tiles popup-tiles" style={{ "--tile-cols": b.tileColumns }}>
            {section.tiles.map(tile => {
              const { Component } = tileType(tile.type);
              const ent = tile.entity ? entity(tile.entity).value : undefined;
              const ctx = tileCtx(
                tile,
                locked,
                preview
                  ? noop
                  : () => {
                      play("open");
                      closePopup(top.view, top.section);
                      openTile.value = { view: top.view, section: section.id, tile: tile.id, type: tile.type, entity: tile.entity };
                    },
                preview
                  ? noop
                  : target => {
                      closePopup(top.view, top.section);
                      navigate(target);
                    },
              );
              return (
                <div key={tile.id} class="tile-slot" style={{ gridColumn: `span ${Math.min(tile.size.w, b.tileColumns)}`, gridRow: `span ${tile.size.h}` }}>
                  <Component key={`${tile.type}:${tile.entity}`} tile={tile} ent={ent} ctx={ctx} />
                </div>
              );
            })}
          </div>
          {!section.tiles.length && <p class="details-note">{t("popup.empty")}</p>}
          {readOnly && <p class="details-note">{t("tile.readonly")}</p>}
        </div>
      </div>
    </div>
  );
}
