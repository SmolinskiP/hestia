import type { ComponentChildren } from "preact";
import { domainOf, isUnavailable, type HassEntity } from "../ha/entities";
import { entityRegistry, haStrings } from "../ha/store";
import { lang, t } from "../i18n";
import type { Tile } from "../config/model";

export function entityName(tile: Tile, ent: HassEntity | undefined): string {
  const custom = tile.options.name;
  if (typeof custom === "string" && custom) return custom;
  return ent?.attributes.friendly_name ?? tile.entity ?? "";
}

/** State in the user's language, using Home Assistant's own translations. */
export function stateLabel(ent: HassEntity | undefined): string {
  if (!ent) return "—";
  if (ent.state === "unavailable") return t("tile.unavailable");
  const d = domainOf(ent.entity_id);
  const strings = haStrings.value;
  const dc = ent.attributes.device_class;
  return (
    (dc && strings[`component.${d}.entity_component.${dc}.state.${ent.state}`]) ||
    strings[`component.${d}.entity_component._.state.${ent.state}`] ||
    ent.state
  );
}

export function displayPrecision(entityId: string): number | undefined {
  const r = entityRegistry.value.find(e => e.ei === entityId) as { dp?: number } | undefined;
  return r?.dp;
}

export function formatNumber(value: number, precision?: number): string {
  const opts: Intl.NumberFormatOptions =
    precision === undefined ? { maximumFractionDigits: Math.abs(value) < 10 ? 1 : value >= 1000 ? 0 : 1 } : { minimumFractionDigits: precision, maximumFractionDigits: precision };
  return new Intl.NumberFormat(lang.value, opts).format(value);
}

export function TileFrame(props: {
  tile: Tile;
  ent: HassEntity | undefined;
  on?: boolean;
  onClick?: () => void;
  class?: string;
  style?: Record<string, string>;
  children: ComponentChildren;
}) {
  const { tile, ent } = props;
  const cls = [
    "tile",
    `tile--${tile.type}`,
    props.on === true ? "is-on" : props.on === false ? "is-off" : "",
    isUnavailable(ent) ? "is-unavailable" : "",
    props.onClick ? "is-clickable" : "",
    props.class ?? "",
  ].join(" ");
  return (
    <div
      class={cls}
      style={props.style}
      data-entity={tile.entity}
      onClick={props.onClick}
    >
      {/* Keyed on the last change so themes can animate every state change. */}
      <div class="tile-pulse" key={ent?.last_changed} />
      <div class="tile-marker" />
      <div class="tile-name">{entityName(tile, ent)}</div>
      {props.children}
    </div>
  );
}
