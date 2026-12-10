import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { board } from "../app";
import type { Board, Tile } from "../config/model";
import { entity } from "../ha/store";
import { t } from "../i18n";
import { entityName, LastChanged, stateLabel } from "../tiles/common";
import { tileCtx, tileType } from "../tiles/registry";
import type { TileProps } from "../tiles/types";

/** Id of the tile whose details window is open; resolved against the current board on every render. */
export const openTile = signal<string | null>(null);

function findTile(b: Board | null, id: string | null): Tile | null {
  if (!b || !id) return null;
  for (const v of b.views) for (const s of v.sections) for (const t of s.tiles) if (t.id === id) return t;
  return null;
}

const IDLE_CLOSE_MS = 30000;

/** Details window over the board. No keyboard in wallpapers: closes by clicking outside, the close button or after 30 s idle. */
export function DetailsWindow({ readOnly }: { readOnly: boolean }) {
  // A tile removed or replaced by a live config change closes its window instead of keeping old controls.
  const tile = findTile(board.value, openTile.value);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const close = () => (openTile.value = null);
  const poke = () => {
    clearTimeout(idle.current);
    idle.current = setTimeout(close, IDLE_CLOSE_MS);
  };
  useEffect(() => {
    if (!tile) return;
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
      <div class={`details details--${tile.type}`} key={tile.id}>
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
