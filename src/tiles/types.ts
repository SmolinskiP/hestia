import type { ComponentType } from "preact";
import type { Tile } from "../config/model";
import type { HassEntity } from "../ha/entities";
import type { MsgKey } from "../i18n";

export interface TileCtx {
  readOnly: boolean;
  /** Calls a service on the tile's own entity; only services the tile type declares are allowed. */
  act(service: string, data?: Record<string, unknown>): Promise<unknown>;
  /** Opens the tile's details window. */
  openDetails(): void;
  /** Navigation tiles: "view:<id>" or "board:<id>". */
  navigate(target: string): void;
}

/** One field of a tile type's options, shown in the tile editor. The tile name is common to all types. */
export interface OptionField {
  key: string;
  label: MsgKey;
  kind: "bool" | "choice" | "target";
  default?: unknown;
  /** For "choice". */
  choices?: { value: string; label: MsgKey }[];
}

export interface TileProps {
  tile: Tile;
  ent: HassEntity | undefined;
  ctx: TileCtx;
}

export interface TileType {
  type: string;
  label: MsgKey;
  description: MsgKey;
  /** False for tiles that do not show an entity (navigation). */
  needsEntity?: boolean;
  options?: OptionField[];
  /** Domains this tile is meant for; null = any. */
  domains: string[] | null;
  defaultSize: { w: number; h: number };
  /** The only services the wallpaper may call for this tile. */
  services: string[];
  Component: ComponentType<TileProps>;
  /** Content of the details window; a generic view is used when absent. */
  Details?: ComponentType<TileProps>;
}
