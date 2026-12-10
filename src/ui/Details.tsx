import { effect, signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { board } from "../app";
import type { Board, Tile } from "../config/model";
import { entity } from "../ha/store";
import { t } from "../i18n";
import { play } from "../sound";
import { entityName, LastChanged, stateLabel } from "../tiles/common";
import { tileCtx, tileType } from "../tiles/registry";
import type { TileProps } from "../tiles/types";

/** The tile whose details window is open, by its place on the board and what it controlled when opened. */
export interface OpenTile {
  view: string;
  section: string;
  tile: string;
  type: string;
  entity?: string;
}
export const openTile = signal<OpenTile | null>(null);

// No board on screen (restart, auth notice): nothing stays selected for the next one.
effect(() => {
  if (!board.value) openTile.value = null;
});

/** Resolved against the current board on every render; a tile that moved, vanished or now controls something else is gone. */
function findTile(b: Board | null, sel: OpenTile | null): Tile | null {
  const t = b?.views.find(v => v.id === sel?.view)?.sections.find(s => s.id === sel?.section)?.tiles.find(t => t.id === sel?.tile);
  return t && t.type === sel!.type && t.entity === sel!.entity ? t : null;
}

const IDLE_CLOSE_MS = 30000;

/** Details window over the board. No keyboard in wallpapers: closes by clicking outside, the close button or after 30 s idle. */
export function DetailsWindow({ readOnly }: { readOnly: boolean }) {
  // A tile removed or replaced by a live config change closes its window instead of keeping old controls.
  const tile = findTile(board.value, openTile.value);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const close = () => {
    play("close");
    openTile.value = null;
  };
  const poke = () => {
    clearTimeout(idle.current);
    idle.current = setTimeout(() => (openTile.value = null), IDLE_CLOSE_MS);
  };
  useEffect(() => {
    if (!tile) {
      if (openTile.value) openTile.value = null;
      return;
    }
    poke();
    return () => clearTimeout(idle.current);
  }, [tile]);

  if (!tile) return null;
  const type = tileType(tile.type);
  const ent = tile.entity ? entity(tile.entity).value : undefined;
  const ctx = tileCtx(tile, readOnly);
  const Body = type.Details ?? GenericDetails;
  return (
    <div class="details-scrim" onPointerDown={e => e.target === e.currentTarget && close()} onPointerMove={poke}>
      <div class={`details details--${tile.type}`} key={`${openTile.value!.view}/${openTile.value!.section}/${tile.id}/${tile.entity}`}>
        <div class="details-head">
          <span class="sq" />
          <span class="details-title">{entityName(tile, ent)}</span>
          <span class="details-state">{stateLabel(ent)}</span>
          <button class="details-close" onClick={close} aria-label={t("details.close")} />
        </div>
        <div class="details-body" onPointerDown={poke}>
          <Body tile={tile} ent={ent} ctx={ctx} />
          {readOnly && <p class="details-note">{t("tile.readonly")}</p>}
        </div>
      </div>
    </div>
  );
}

const HIDDEN_ATTRS = new Set(["friendly_name", "icon", "entity_picture", "supported_features", "supported_color_modes"]);

function GenericDetails({ ent }: TileProps) {
  if (!ent) return null;
  const attrs = Object.entries(ent.attributes).filter(([k, v]) => !HIDDEN_ATTRS.has(k) && v !== null && typeof v !== "object");
  return (
    <div class="details-list">
      <LastChanged ts={ent.last_changed} />
      {attrs.slice(0, 12).map(([k, v]) => (
        <div class="details-row" key={k}>
          <span>{k.replace(/_/g, " ")}</span>
          <span>{String(v)}</span>
        </div>
      ))}
    </div>
  );
}
