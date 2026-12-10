import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Board, Section, Tile } from "../config/model";
import { TILE_COLUMNS } from "../config/model";
import { entity } from "../ha/store";
import type { Theme } from "../themes";
import { tileCtx, tileType } from "../tiles/registry";
import { play } from "../sound";
import { Clock } from "./Clock";
import { openTile } from "./Details";

export function BoardView({ board, theme, readOnly, starter }: { board: Board; theme: Theme; readOnly: boolean; starter: boolean }) {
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
    clearTimeout(timer.current);
    if (!theme.switchCoverMs) return setShownId(id);
    setSwitching(true);
    timer.current = setTimeout(() => {
      setShownId(id);
      timer.current = setTimeout(() => setSwitching(false), theme.switchCoverMs + 60);
    }, theme.switchCoverMs);
  };

  const view = board.views.find(v => v.id === shownId) ?? board.views[0];
  const sectionsRef = useRef<HTMLDivElement>(null);
  useFitHeight(sectionsRef, view?.id);
  return (
    <div class={"board" + (starter ? " is-starter" : "")} style={{ "--cols": board.columns }}>
      <header class="board-head">
        <div class="board-title">
          <span class="sq" />
          {board.name}
        </div>
        {board.views.length > 1 && (
          <nav class="board-views">
            {board.views.map(v => (
              <button key={v.id} class={"board-view" + (v.id === viewId ? " is-active" : "")} onClick={() => go(v.id)}>
                {v.name}
              </button>
            ))}
          </nav>
        )}
        <Clock />
      </header>
      <div class="board-sections" key={view?.id} ref={sectionsRef}>
        {view?.sections.map((s, i) => (
          <SectionView key={s.id} view={view.id} section={s} index={i} readOnly={readOnly} />
        ))}
      </div>
      <div class={"transit" + (switching ? " is-running" : "")} aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ "--i": i }} />
        ))}
      </div>
    </div>
  );
}

/** Shrinks the sections (CSS zoom) when they would not fit the screen height; wallpapers cannot scroll. */
function useFitHeight(ref: { current: HTMLElement | null }, viewKey: unknown) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.zoom = "1";
      const top = el.getBoundingClientRect().top;
      const room = window.innerHeight * 0.93 - top;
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
  }, [viewKey]);
}

function SectionView({ view, section, index, readOnly }: { view: string; section: Section; index: number; readOnly: boolean }) {
  return (
    <section class="section" style={{ gridColumn: `span ${section.span}`, "--n": index }}>
      {section.title && (
        <div class="section-head">
          <span>{section.title}</span>
        </div>
      )}
      <div class="section-tiles" style={{ "--tile-cols": TILE_COLUMNS }}>
        {section.tiles.map((tile, i) => (
          <TileSlot key={tile.id} view={view} section={section.id} tile={tile} index={i} readOnly={readOnly} />
        ))}
      </div>
    </section>
  );
}

function TileSlot(props: { view: string; section: string; tile: Tile; index: number; readOnly: boolean }) {
  const { view, section, tile, index, readOnly } = props;
  const { Component } = tileType(tile.type);
  const ent = tile.entity ? entity(tile.entity).value : undefined;
  return (
    <div class="tile-slot" style={{ gridColumn: `span ${tile.size.w}`, gridRow: `span ${tile.size.h}`, "--n": index }}>
      {/* Keyed by what it controls: a tile pointed at another entity starts fresh (history, drags, holds). */}
      <Component
        key={`${tile.type}:${tile.entity}`}
        tile={tile}
        ent={ent}
        ctx={tileCtx(tile, readOnly, () => {
          play("open");
          openTile.value = { view, section, tile: tile.id, type: tile.type, entity: tile.entity };
        })}
      />
    </div>
  );
}
