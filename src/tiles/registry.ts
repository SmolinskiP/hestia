import { play } from "../sound";
import { isEntityId, type Tile } from "../config/model";
import { domainOf } from "../ha/entities";
import { callService } from "../ha/store";
import { buttonTile } from "./button";
import { chartTile } from "./chart";
import { entityTile } from "./entity";
import { gaugeTile } from "./gauge";
import { imageTile } from "./image";
import { mediaTile } from "./media";
import { rowsTile } from "./rows";
import { textTile } from "./text";
import { lightTile } from "./light";
import { sensorTile } from "./sensor";
import { navTile } from "./nav";
import { switchTile } from "./switch";
import type { TileCtx, TileType } from "./types";

export const tileTypes = new Map<string, TileType>([lightTile, switchTile, sensorTile, entityTile, buttonTile, gaugeTile, rowsTile, chartTile, imageTile, mediaTile, textTile, navTile].map(t => [t.type, t]));

export function allowedServices(type: TileType, domain: string): string[] {
  return Array.isArray(type.services) ? type.services : (type.services[domain] ?? []);
}

export function tileType(type: string): TileType {
  return tileTypes.get(type) ?? entityTile;
}

/**
 * The action allowlist: a tile can only call the services its type declares, only on its own
 * entity, and only for domains the type is meant for. View-only mode blocks everything.
 */
export function tileCtx(tile: Tile, readOnly: boolean, openDetails: () => void = () => {}, navigate: (target: string) => void = () => {}): TileCtx {
  const type = tileType(tile.type);
  return {
    readOnly,
    openDetails,
    navigate,
    act(service, data) {
      const id = tile.entity;
      if (readOnly) return Promise.reject(new Error("read-only"));
      if (!isEntityId(id)) return Promise.reject(new Error(`not allowed: ${service}`));
      const domain = domainOf(id);
      if (type.domains && !type.domains.includes(domain)) return Promise.reject(new Error(`not allowed: ${domain}`));
      if (!allowedServices(type, domain).includes(service)) return Promise.reject(new Error(`not allowed: ${service}`));
      play("select");
      return callService(domain, service, id, data).catch(e => {
        play("error");
        throw e;
      });
    },
  };
}
