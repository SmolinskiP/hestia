import { BoardHeading } from "./Heading";
import { signal } from "@preact/signals";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { navigate, statusShown, viewRequest } from "../app";
import { MAX_TILE_ROWS, type Board, type Section, type Tile } from "../config/model";
import { askText } from "../editor/Keyboard";
import { addSection, addView, deleteSection, deleteView, moveSection, moveTile, moveView, renameView, resizeTile, selected, setColumns, setTileColumns, updateSection, type TilePath } from "../editor/ops";
import { openPanel } from "../editor/panels";
import { beginEdit, canRedo, canUndo, cancelEdit, conflict, editing, redo, saveEdit, saveError, saving, undo } from "../editor/state";
import { entity } from "../ha/store";
import { t } from "../i18n";
import { play } from "../sound";
import type { Theme } from "../themes";
import { tileCtx, tileType } from "../tiles/registry";
import { Clock } from "./Clock";
import { trackDrag } from "./drag";
import { props as weProps } from "../we";
import { openTile } from "./Details";
import { NotificationsButton } from "./Notifications";
import { masonry, tileRows, type Placed } from "./layout";

export function BoardView(props: { board: Board; theme: Theme; readOnly: boolean; starter: boolean; canEdit: boolean }) {
  const { board, theme, readOnly, starter } = props;
  const isEditing = editing.value;
  const [viewId, setViewId] = useState(board.views[0]?.id);
  const [shownId, setShownId] = useState(viewId);
  const [switching, setSwitching] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!board.views.some(v => v.id === viewId)) {
      setViewId(board.views[0]?.id);
      setShownId(board.views[0]?.id);
    }
  }, [board]);

  const go = (id: string) => {
    if (id === viewId) return;
    play("tab");
    setViewId(id);
    selected.value = null;
    clearTimeout(timer.current);
    if (!theme.switchCoverMs || editing.value) {
      setSwitching(false);
      return setShownId(id);
    }
    setSwitching(true);
    timer.current = setTimeout(() => {
      setShownId(id);
      timer.current = setTimeout(() => setSwitching(false), theme.switchCoverMs + 60);
    }, theme.switchCoverMs);
  };

  // Navigation tiles ask for a view through the app.
  const request = viewRequest.value;
  useEffect(() => {
    if (request && board.views.some(v => v.id === request.id)) go(request.id);
  }, [request]);

  const view = board.views.find(v => v.id === shownId) ?? board.views[0];
  const sectionsRef = useRef<HTMLDivElement>(null);
  useFitHeight(sectionsRef, `${view?.id}/${weProps.value.top}/${weProps.value.taskbar}/${statusShown.value}`, isEditing);
  const fit = useTracks(sectionsRef, board.columns, view?.id);
  const tracks = fit;
  // Masonry: every section drops into the lowest of the columns, so a tall one fills its column
  // while short ones stack beside it. Rows are ROW px slots; a section takes its rendered height plus
  // the theme's gap, estimated from its tiles until it has been measured.
  // Sections that only pop up as windows stay off the board outside the editor.
  const sections = (view?.sections ?? []).filter(s => isEditing || !s.popup?.only);
  const measured = useSectionHeights(sectionsRef, [view?.id, sections.map(s => s.id).join(), isEditing, tracks]);
  const placed = masonry(
    sections.map(s => {
      const est = (s.title || isEditing ? 30 : 0) + 72 * tileRows([...s.tiles.map(x => x.size), ...(isEditing ? [{ w: 1, h: 1 }] : [])], board.tileColumns) + 24;
      return { span: s.span, slots: Math.max(1, Math.ceil(((measured.h[s.id] ?? est) + measured.gap) / ROW)) };
    }),
    tracks,
  );
  const bottom = placed.reduce((a, p) => Math.max(a, p.row + p.rows), 0);
  // A section spans at most 8 columns (the model's limit); the editor may widen one up to what fits.
  const spanCap = Math.min(tracks, 8);
  const editCap = Math.min(fit, 8);
  return (
    <div
      class={"board" + (starter ? " is-starter" : "") + (isEditing ? " is-editing" : "") + (board.columns ? "" : " cols-auto")}
      style={{ "--cols": tracks }}
    >
      <header class="board-head">
        {isEditing ? (
          <button class="board-title ed-board-title" onClick={() => openPanel({ kind: "boards" })}>
            <span class="sq" />
            {board.name}
          </button>
        ) : (
          <BoardHeading board={board} />
        )}
        {(board.views.length > 1 || isEditing) && (
          <nav class="board-views">
            {board.views.map(v => (
              <button key={v.id} class={"board-view" + (v.id === viewId ? " is-active" : "")} onClick={() => go(v.id)}>
                {v.name}
              </button>
            ))}
            {isEditing && (
              <button class="board-view ed-add-view" onClick={() => go(addView())}>
                + {t("editor.view_add")}
              </button>
            )}
          </nav>
        )}
        {isEditing ? (
          <EditBar />
        ) : (
          <>
            {props.canEdit && (
              <button
                class="board-edit"
                title={t("editor.edit")}
                aria-label={t("editor.edit")}
                onClick={() => {
                  openTile.value = null;
                  play("select");
                  beginEdit();
                }}
              />
            )}
            <NotificationsButton />
            <Clock />
          </>
        )}
      </header>
      {isEditing && view && <ViewTools board={board} viewId={view.id} />}
      <div
        class="board-sections"
        key={view?.id}
        ref={sectionsRef}
        onPointerDown={e => isEditing && e.target === e.currentTarget && (selected.value = null)}
      >
        {view && sections.map((s, i) => (
          <SectionView key={s.id} view={view.id} section={s} index={i} place={placed[i]} count={sections.length} maxSpan={spanCap} editSpan={editCap} tileCols={board.tileColumns} readOnly={readOnly} editing={isEditing} />
        ))}
        {isEditing && view && (
          <button class="ed-add-section" style={{ gridColumn: "1 / -1", gridRow: `${bottom + 1} / span ${Math.ceil(48 / ROW)}` }} onClick={() => addSection(view.id)}>
            + {t("editor.section_add")}
          </button>
        )}
      </div>
      <div class={"transit" + (switching ? " is-running" : "")} aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ "--i": i }} />
        ))}
      </div>
      {drag.value && (
        <div class="ed-ghost" style={{ left: `${drag.value.x}px`, top: `${drag.value.y}px` }}>
          {drag.value.name}
        </div>
      )}
    </div>
  );
}

function EditBar() {
  return (
    <div class="ed-bar">
      {conflict.value && !saving.value && <span class="ed-warn">{t("editor.conflict")}</span>}
      {saveError.value && <span class="ed-error">{t("editor.save_failed", { msg: saveError.value })}</span>}
      <button class="ed-btn ed-icon" title={t("editor.undo")} aria-label={t("editor.undo")} disabled={!canUndo.value} onClick={undo}>
        ↶
      </button>
      <button class="ed-btn ed-icon" title={t("editor.redo")} aria-label={t("editor.redo")} disabled={!canRedo.value} onClick={redo}>
        ↷
      </button>
      <button class="ed-btn" onClick={() => openPanel({ kind: "settings" })}>
        {t("editor.settings")}
      </button>
      <button
        class="ed-btn"
        onClick={() => {
          play("back");
          selected.value = null;
          cancelEdit();
        }}
      >
        {t("editor.cancel")}
      </button>
      <button
        class="ed-btn ed-primary"
        disabled={saving.value}
        onClick={() => {
          play("confirm");
          selected.value = null;
          saveEdit();
        }}
      >
        {saving.value ? t("editor.saving") : t("editor.done")}
      </button>
    </div>
  );
}

function ViewTools({ board, viewId }: { board: Board; viewId: string }) {
  const index = board.views.findIndex(v => v.id === viewId);
  const v = board.views[index];
  return (
    <div class="ed-viewbar">
      <span class="details-label">{t("editor.view_name")}</span>
      <button
        class="ed-btn"
        onClick={async () => {
          const name = await askText(t("editor.view_name"), v.name);
          if (name) renameView(v.id, name);
        }}
      >
        {v.name}
      </button>
      <button class="ed-btn ed-icon" title={t("editor.move_left")} disabled={index === 0} onClick={() => moveView(v.id, -1)}>
        ‹
      </button>
      <button class="ed-btn ed-icon" title={t("editor.move_right")} disabled={index === board.views.length - 1} onClick={() => moveView(v.id, 1)}>
        ›
      </button>
      {board.views.length > 1 && (
        <button class="ed-btn ed-danger" onClick={() => deleteView(v.id)}>
          {t("editor.delete")}
        </button>
      )}
      <span class="ed-spacer" />
      <span class="details-label">{t("editor.columns")}</span>
      <button class="ed-btn ed-icon" disabled={board.columns <= 0} onClick={() => setColumns(-1)}>
        −
      </button>
      <span class="ed-stepper-value">{board.columns || t("editor.auto")}</span>
      <button class="ed-btn ed-icon" disabled={board.columns >= 8} onClick={() => setColumns(1)}>
        +
      </button>
      <span class="details-label">{t("editor.tile_columns")}</span>
      <button class="ed-btn ed-icon" disabled={board.tileColumns <= 2} onClick={() => setTileColumns(-1)}>
        −
      </button>
      <span class="ed-stepper-value">{board.tileColumns}</span>
      <button class="ed-btn ed-icon" disabled={board.tileColumns >= 8} onClick={() => setTileColumns(1)}>
        +
      </button>
    </div>
  );
}

/**
 * Masonry rows are slots with no gap between them; the space between stacked sections comes from
 * their margin, as wide as the theme's gap between columns.
 */
/** Height of one masonry row, in px of the sections' own layout. */
const ROW = 4;

/**
 * Each section's rendered height (offsetHeight: layout px, the same with the board zoomed to fit)
 * and the theme's gap between columns, which also separates stacked sections. Re-measured as they resize.
 */
function useSectionHeights(ref: { current: HTMLElement | null }, deps: unknown[]): { h: Record<string, number>; gap: number } {
  const [state, setState] = useState<{ h: Record<string, number>; gap: number }>({ h: {}, gap: 16 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sections = () => Array.from(el.children).filter((c): c is HTMLElement => c instanceof HTMLElement && c.classList.contains("section"));
    const measure = () => {
      // A theme whose sections stack further apart than they sit side by side says so in --sec-gap (rem).
      const cs = getComputedStyle(el);
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const own = parseFloat(cs.getPropertyValue("--sec-gap"));
      const gap = Number.isFinite(own) ? own * rem : parseFloat(cs.columnGap) || 16;
      const h: Record<string, number> = {};
      for (const s of sections()) if (s.dataset.section) h[s.dataset.section] = s.offsetHeight;
      setState(prev => {
        const same = prev.gap === gap && Object.keys(h).length === Object.keys(prev.h).length && Object.entries(h).every(([k, v]) => Math.abs((prev.h[k] ?? -99) - v) < 1);
        return same ? prev : { h, gap };
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const s of sections()) ro.observe(s);
    return () => ro.disconnect();
  }, [...deps, document.body.className]);
  return state;
}

/** How many section columns fit: the set number, or as many as Auto fits, measured at full size. */
function useTracks(ref: { current: HTMLElement | null }, columns: number, viewKey: unknown): number {
  const [auto, setAuto] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (columns || !el) return;
    const measure = () => {
      // The board itself is never zoomed, so the height fit cannot change the column count.
      const board = el.parentElement ?? el;
      const bs = getComputedStyle(board);
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
      const w = board.clientWidth - parseFloat(bs.paddingLeft) - parseFloat(bs.paddingRight);
      if (!(w > 0)) return;
      setAuto(Math.max(1, Math.floor((w + gap) / (Math.min(22 * rem, w) + gap))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el.parentElement ?? el);
    return () => ro.disconnect();
  }, [columns, viewKey]);
  return columns || auto;
}

function useFitHeight(ref: { current: HTMLElement | null }, viewKey: unknown, editing: boolean) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // The editor scrolls instead, at full size.
    if (editing) {
      el.style.zoom = "1";
      return;
    }
    const fit = () => {
      el.style.zoom = "1";
      const top = el.getBoundingClientRect().top;
      // Room down to where the board itself must end (its max-height, minus its own padding and border).
      const board = el.closest<HTMLElement>(".board");
      const bs = board ? getComputedStyle(board) : null;
      const max = bs ? parseFloat(bs.maxHeight) : NaN;
      const limit = board && bs && Number.isFinite(max) ? board.getBoundingClientRect().top + max - parseFloat(bs.paddingBottom) - parseFloat(bs.borderBottomWidth) : window.innerHeight * 0.93;
      const room = limit - top - 2;
      const need = el.scrollHeight;
      el.style.zoom = need > room && room > 0 ? String(Math.max(0.5, room / need)) : "1";
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    for (const c of Array.from(el.children)) ro.observe(c);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [viewKey, editing]);
}

function SectionView(props: { view: string; section: Section; index: number; place: Placed; count: number; maxSpan: number; editSpan: number; tileCols: number; readOnly: boolean; editing: boolean }) {
  const span = Math.min(props.section.span, props.maxSpan);
  const { view, section, index, editing } = props;
  const over = drag.value?.over;
  const dropEnd = over?.section === section.id && over.before === null;
  return (
    <section
      class={"section" + (dropEnd ? " is-drop-end" : "")}
      data-section={section.id}
      style={{ gridColumn: `${props.place.col + 1} / span ${props.place.span}`, gridRow: `${props.place.row + 1} / span ${props.place.rows}`, "--n": index }}
    >
      {editing ? (
        <div class="section-head ed-section-head">
          <button
            class="ed-section-title"
            onClick={async () => {
              const title = await askText(t("editor.section_title"), section.title ?? "");
              if (title !== null) updateSection(view, section.id, s => (s.title = title || undefined));
            }}
          >
            {section.title || t("editor.untitled")}
          </button>
          <span class="ed-tools">
            <button class={"ed-btn ed-popup" + (section.popup ? " is-active" : "")} title={t("popup.edit")} onClick={() => openPanel({ kind: "popup", view, section: section.id })}>
              {t("popup.button")}
            </button>
            <button class="ed-btn ed-icon" title={t("editor.span")} disabled={span <= 1} onClick={() => updateSection(view, section.id, s => (s.span = Math.max(1, span - 1)))}>
              ◂
            </button>
            <button class="ed-btn ed-icon" title={t("editor.span")} disabled={span >= props.editSpan} onClick={() => updateSection(view, section.id, s => (s.span = Math.min(props.editSpan, span + 1)))}>
              ▸
            </button>
            <button class="ed-btn ed-icon" title={t("editor.move_up")} disabled={index === 0} onClick={() => moveSection(view, section.id, -1)}>
              ▴
            </button>
            <button class="ed-btn ed-icon" title={t("editor.move_down")} disabled={index === props.count - 1} onClick={() => moveSection(view, section.id, 1)}>
              ▾
            </button>
            <button class="ed-btn ed-icon ed-danger" title={t("editor.delete")} onClick={() => deleteSection(view, section.id)}>
              ×
            </button>
          </span>
        </div>
      ) : (
        section.title && (
          <div class="section-head">
            <span>{section.title}</span>
          </div>
        )
      )}
      <div class="section-tiles" style={{ "--tile-cols": props.tileCols }}>
        {section.tiles.map((tile, i) => (
          <TileSlot key={tile.id} view={view} section={section.id} tile={tile} next={section.tiles[i + 1]?.id ?? null} index={i} cols={props.tileCols} readOnly={props.readOnly} editing={editing} />
        ))}
        {editing && (
          <button class="ed-add-tile" onClick={() => openPanel({ kind: "tile", view, section: section.id })} aria-label={t("editor.tile_add")}>
            +
          </button>
        )}
      </div>
    </section>
  );
}

/** A tile being dragged in the editor and where it would land. */
const drag = signal<{ path: TilePath; x: number; y: number; name: string; over: { section: string; before: string | null } | null } | null>(null);

function dropTarget(x: number, y: number): { section: string; before: string | null } | null {
  const el = document.elementFromPoint(x, y);
  const slot = el?.closest<HTMLElement>(".tile-slot[data-tile]");
  if (slot) {
    const r = slot.getBoundingClientRect();
    const after = x > r.left + r.width / 2;
    return { section: slot.dataset.section!, before: after ? slot.dataset.next || null : slot.dataset.tile! };
  }
  const sec = el?.closest<HTMLElement>(".section[data-section]");
  return sec ? { section: sec.dataset.section!, before: null } : null;
}

function TileSlot(props: { view: string; section: string; tile: Tile; next: string | null; index: number; cols: number; readOnly: boolean; editing: boolean }) {
  const { view, section, tile, index, readOnly, editing } = props;
  const { Component } = tileType(tile.type);
  const ent = tile.entity ? entity(tile.entity).value : undefined;
  const path: TilePath = { view, section, tile: tile.id };
  const sel = selected.value;
  const isSelected = editing && sel?.view === view && sel.section === section && sel.tile === tile.id;
  const d = drag.value;
  const isDragged = d?.path.tile === tile.id && d.path.section === section;
  const isDrop = d && !isDragged && d.over?.section === section && d.over.before === tile.id;
  const active = useRef<(() => void) | null>(null);
  useEffect(() => () => active.current?.(), []);

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || active.current) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const name = (e.currentTarget as HTMLElement).parentElement?.querySelector(".tile-name")?.textContent ?? "";
    // The board scrolls under a held tile (edge scrolling): the slot under the pointer changes without a move.
    const scroller = (e.currentTarget as HTMLElement).closest<HTMLElement>(".board-sections");
    const onScroll = () => {
      const dv = drag.value;
      if (dv) drag.value = { ...dv, over: dropTarget(dv.x, dv.y) };
    };
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    const unhook = () => scroller?.removeEventListener("scroll", onScroll);
    active.current = trackDrag(e, {
      move: (x, y) => {
        if (!drag.value && Math.hypot(x - x0, y - y0) < 6) return;
        drag.value = { path, x, y, name, over: dropTarget(x, y) };
      },
      up: (x, y) => {
        unhook();
        active.current = null;
        const dd = drag.value;
        drag.value = null;
        if (dd) {
          // Where it is dropped now, not where the last move saw it; a release on no slot drops nothing.
          const over = dropTarget(x, y);
          if (over) {
            play("select");
            moveTile(path, over.section, over.before);
          }
          return;
        }
        play("cursor");
        selected.value = isSelected ? null : path;
      },
      cancel: () => {
        unhook();
        active.current = null;
        drag.value = null;
      },
    });
  };

  return (
    <div
      class={"tile-slot" + (isSelected ? " is-selected" : "") + (isDragged ? " is-dragging" : "") + (isDrop ? " is-drop" : "")}
      data-tile={tile.id}
      data-section={section}
      data-next={props.next ?? ""}
      style={{ gridColumn: `span ${Math.min(tile.size.w, props.cols)}`, gridRow: `span ${tile.size.h}`, "--n": index }}
    >
      {/* Keyed by what it controls: a tile pointed at another entity starts fresh (history, drags, holds). */}
      <Component
        key={`${tile.type}:${tile.entity}`}
        tile={tile}
        ent={ent}
        ctx={tileCtx(
          tile,
          readOnly || editing,
          () => {
            play("open");
            openTile.value = { view, section, tile: tile.id, type: tile.type, entity: tile.entity };
          },
          navigate,
        )}
      />
      {editing && (
        <div class="ed-tile" onPointerDown={onDown}>
          {isSelected && (
            <div class="ed-tile-tools" onPointerDown={e => e.stopPropagation()}>
              <button class="ed-btn" onClick={() => openPanel({ kind: "tile", view, section, tile: tile.id })}>
                {t("editor.change")}
              </button>
              <button class="ed-btn ed-icon" title={t("editor.width")} disabled={tile.size.w <= 1} onClick={() => resizeTile(path, -1, 0)}>
                ◂
              </button>
              <button class="ed-btn ed-icon" title={t("editor.width")} disabled={tile.size.w >= props.cols} onClick={() => resizeTile(path, 1, 0)}>
                ▸
              </button>
              <button class="ed-btn ed-icon" title={t("editor.height")} disabled={tile.size.h <= 1} onClick={() => resizeTile(path, 0, -1)}>
                ▴
              </button>
              <button class="ed-btn ed-icon" title={t("editor.height")} disabled={tile.size.h >= MAX_TILE_ROWS} onClick={() => resizeTile(path, 0, 1)}>
                ▾
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
