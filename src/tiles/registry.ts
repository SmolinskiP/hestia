import { rssTile } from "./rss";
import { play } from "../sound";
import { isEntityId, type Tile } from "../config/model";
import { domainOf, type HassEntity } from "../ha/entities";
import { callService, entity } from "../ha/store";
import { buttonTile } from "./button";
import { calendarTile } from "./calendar";
import { weatherTile } from "./weather";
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
import { coverTile } from "./cover";
import { playerTile } from "./player";
import { selectTile } from "./select";
import { numberTile } from "./number";
import { todoTile } from "./todo";
import { listTile } from "./list";
import { logbookTile } from "./logbook";
import { shareTile } from "./share";
import type { TileCtx, TileType } from "./types";

export const tileTypes = new Map<string, TileType>([lightTile, switchTile, coverTile, playerTile, selectTile, numberTile, sensorTile, entityTile, buttonTile, gaugeTile, rowsTile, listTile, chartTile, calendarTile, todoTile, logbookTile, rssTile, shareTile, weatherTile, imageTile, mediaTile, textTile, navTile].map(t => [t.type, t]));

export function allowedServices(type: TileType, domain: string, ent?: HassEntity): string[] {
  const all = Array.isArray(type.services) ? type.services : (type.services[domain] ?? []);
  return type.servicesFor ? type.servicesFor(ent, all) : all;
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
      if (!allowedServices(type, domain, entity(id).value).includes(service)) return Promise.reject(new Error(`not allowed: ${service}`));
      play("select");
      return callService(domain, service, id, data).catch(e => {
        play("error");
        throw e;
      });
    },
    press(buttonId) {
      if (readOnly) return Promise.reject(new Error("read-only"));
      if (!isEntityId(buttonId) || domainOf(buttonId) !== "button" || !type.buttonsFor?.(tile).includes(buttonId)) return Promise.reject(new Error(`not allowed: ${buttonId}`));
      play("select");
      return callService("button", "press", buttonId).catch(e => {
        play("error");
        throw e;
      });
    },
  };
}
