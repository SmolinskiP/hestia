import { effect, signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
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

/** Sections up as windows, newest last; `at` is when each one popped up. */
export const popups = signal<{ view: string; section: string; at: number }[]>([]);

export function showPopup(view: string, section: string) {
  play("open");
  popups.value = [...popups.value.filter(p => p.section !== section), { view, section, at: Date.now() }];
}

function closePopup(section: string) {
  popups.value = popups.value.filter(p => p.section !== section);
}

function findSection(b: Board | null, view: string, id: string): Section | undefined {
  return b?.views.find(v => v.id === view)?.sections.find(s => s.id === id);
}

// Watches every popup's entity on the live board. The editor shows none, but keeps the last states
// so leaving it does not count as a change.
const last = new Map<string, HassEntity | undefined>();
effect(() => {
  const b = board.value;
  if (!b) {
    last.clear();
    popups.value = [];
    return;
  }
  const now = Date.now() / 1000;
  for (const v of b.views)
    for (const s of v.sections) {
      if (!s.popup) continue;
      const key = `${s.id}:${s.popup.entity}`;
      const next = entity(s.popup.entity).value;
      if (last.has(key) && !editing.peek() && popupFires(last.get(key), next, s.popup, now)) showPopup(v.id, s.id);
      last.set(key, next);
    }
});

/** The newest popped-up section as a window: its tiles work as on the board. Closes by click outside, the button or its timeout. */
export function PopupWindow({ readOnly }: { readOnly: boolean }) {
  const b = shownBoard.value;
  const top = popups.value[popups.value.length - 1];
  const section = top ? findSection(b, top.view, top.section) : undefined;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const timeout = section?.popup?.timeout ?? 60;
  const arm = () => {
    clearTimeout(timer.current);
    if (top && timeout > 0) timer.current = setTimeout(() => closePopup(top.section), timeout * 1000);
  };
  useEffect(() => {
    if (top && !section) closePopup(top.section);
    arm();
    return () => clearTimeout(timer.current);
  }, [top?.section, top?.at, !!section, timeout]);

  if (!top || !section || !b) return null;
  const close = () => {
    play("close");
    closePopup(top.section);
  };
  const trigger = section.popup ? entity(section.popup.entity).value : undefined;
  const title = section.title || (section.popup ? entityName({ id: "", type: "entity", size: { w: 1, h: 1 }, entity: section.popup.entity, options: {} }, trigger) : "");
  const locked = readOnly || editing.value;
  return (
    <div class="details-scrim popup-scrim" onPointerDown={e => e.target === e.currentTarget && close()}>
      <div class="details details--popup" key={`${top.section}/${top.at}`} onPointerDown={arm}>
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
                () => {
                  play("open");
                  closePopup(top.section);
                  openTile.value = { view: top.view, section: section.id, tile: tile.id, type: tile.type, entity: tile.entity };
                },
                target => {
                  closePopup(top.section);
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
