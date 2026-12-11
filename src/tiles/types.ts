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
  /** Presses a button entity the tile type names for this tile (a camera's move buttons). */
  press(buttonId: string): Promise<unknown>;
}

/**
 * One field of a tile type's options, shown in the tile editor. The tile name is common to all types.
 * - bool, choice: chips; number: stepper or typed on the keyboard; text: typed on the keyboard
 * - target: a view or board (navigation); entities: more entities (charts)
 * - attrs: several of the entity's attributes; attr: one of them (or its state)
 * - action: one of the services the tile type allows for the entity's domain
 * - labels: an own name for the main entity and each of "entities" (chart series)
 */
export interface OptionField {
  key: string;
  label: MsgKey;
  kind: "bool" | "choice" | "target" | "number" | "text" | "entities" | "attrs" | "attr" | "action" | "labels";
  default?: unknown;
  /** For "choice". */
  choices?: { value: string; label: MsgKey }[];
  /** For "number". */
  min?: number;
  max?: number;
  step?: number;
  /** For "number": no value means "automatic" (e.g. the entity's own maximum). */
  optional?: boolean;
  /** For "entities": how many more. */
  count?: number;
  /** For "attr": numeric attributes only. */
  numeric?: boolean;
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
  /** False for tiles that do not show an entity (navigation, text, the Wallpaper Engine player). */
  needsEntity?: boolean;
  /** Button entities, besides its own entity, a tile of this type may press. */
  buttonsFor?(tile: Tile): string[];
  options?: OptionField[];
  /** Domains this tile is meant for; null = any. */
  domains: string[] | null;
  defaultSize: { w: number; h: number };
  /** The only services the wallpaper may call for this tile; per domain where they differ. */
  services: string[] | Record<string, string[]>;
  /** Options a newly added tile starts with (saved ones without them keep the old behaviour). */
  newOptions?: Record<string, unknown>;
  /** Narrows `services` for one entity (features it lacks, devices that need a confirmation). */
  servicesFor?(ent: HassEntity | undefined, services: string[]): string[];
  Component: ComponentType<TileProps>;
  /** Content of the details window; a generic view is used when absent. */
  Details?: ComponentType<TileProps>;
}
