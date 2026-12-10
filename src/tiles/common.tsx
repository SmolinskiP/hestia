import { computed } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { TileCtx } from "./types";
import { domainOf, isUnavailable, type HassEntity } from "../ha/entities";
import { entityRegistry, haStrings } from "../ha/store";
import { lang, t, type MsgKey } from "../i18n";
import type { Tile } from "../config/model";

export function entityName(tile: Tile, ent: HassEntity | undefined): string {
  const custom = tile.options.name;
  if (typeof custom === "string" && custom) return custom;
  return ent?.attributes.friendly_name ?? tile.entity ?? "";
}

/** A state as a number; dates and other text that merely start with digits are not numbers. */
export function numericState(state: unknown): number {
  if (typeof state === "number") return state;
  if (typeof state !== "string" || state.trim() === "") return NaN;
  return Number(state);
}

/** State in the user's language, using Home Assistant's own translations. */
export function stateLabel(ent: HassEntity | undefined): string {
  if (!ent) return "—";
  if (ent.state === "unavailable") return t("tile.unavailable");
  if (ent.attributes.device_class === "timestamp" && ent.state !== "unknown") return attrValue(ent.state);
  const d = domainOf(ent.entity_id);
  const strings = haStrings.value;
  const dc = ent.attributes.device_class;
  return (
    (dc && strings[`component.${d}.entity_component.${dc}.state.${ent.state}`]) ||
    strings[`component.${d}.entity_component._.state.${ent.state}`] ||
    ent.state
  );
}

/** Attributes that are internal or shown elsewhere; never offered as rows. */
export const HIDDEN_ATTRS = new Set(["friendly_name", "icon", "entity_picture", "supported_features", "supported_color_modes", "access_token", "attribution", "entity_id"]);

/** An attribute's name: HA's own translation where it has one, else the key made readable. */
export function attrLabel(key: string, domain?: string): string {
  const s = haStrings.value;
  const tr = (domain && s[`component.${domain}.entity_component._.state_attributes.${key}.name`]) || "";
  if (tr) return tr;
  const k = key.replace(/_/g, " ");
  return k.charAt(0).toUpperCase() + k.slice(1);
}

/** An attribute's value as text: numbers in the user's format, lists joined, times as local time. */
export function attrValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") return formatNumber(v);
  if (typeof v === "boolean") return v ? t("editor.on") : t("editor.off");
  if (Array.isArray(v)) return v.map(x => (typeof x === "object" ? "…" : String(x))).join(", ");
  if (typeof v === "object") return "…";
  const str = String(v);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str)) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) return new Intl.DateTimeFormat(lang.value, { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(d);
  }
  return str;
}

/** A service's name for buttons: our own label for the common ones, else the service id made readable. */
export function actionLabel(service: string): string {
  const key = `action.${service}` as MsgKey;
  const tr = t(key);
  return tr !== key ? tr : service.replace(/_/g, " ");
}

const precisions = computed(() => {
  const m = new Map<string, number>();
  for (const e of entityRegistry.value as (typeof entityRegistry.value[number] & { dp?: number })[]) if (e.dp !== undefined) m.set(e.ei, e.dp);
  return m;
});

export function displayPrecision(entityId: string): number | undefined {
  return precisions.value.get(entityId);
}

export function formatNumber(value: number, precision?: number): string {
  const opts: Intl.NumberFormatOptions =
    precision === undefined ? { maximumFractionDigits: Math.abs(value) < 10 ? 1 : value >= 1000 ? 0 : 1 } : { minimumFractionDigits: precision, maximumFractionDigits: precision };
  return new Intl.NumberFormat(lang.value, opts).format(value);
}

const HOLD_MS = 450;

export function TileFrame(props: {
  tile: Tile;
  ent: HassEntity | undefined;
  ctx: TileCtx;
  on?: boolean;
  onClick?: () => void;
  class?: string;
  style?: Record<string, string>;
  /** Shown instead of the entity's name (tiles without an entity). */
  name?: string;
  children: ComponentChildren;
}) {
  const { tile, ent, ctx } = props;
  const bound = !!tile.entity;
  // The hold timer reads the latest ctx, and dies with the tile.
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number; fired: boolean } | null>(null);
  const cancelHold = () => {
    if (hold.current) clearTimeout(hold.current.timer);
  };
  // Hold opens details; a plain click runs the tile's action (or opens details if it has none).
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || !bound) return;
    cancelHold();
    const h = { x: e.clientX, y: e.clientY, fired: false, timer: setTimeout(() => {
      h.fired = true;
      ctxRef.current.openDetails();
    }, HOLD_MS) };
    hold.current = h;
  };
  useEffect(() => cancelHold, [tile.id, tile.entity]);
  const onPointerMove = (e: PointerEvent) => {
    const h = hold.current;
    if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8) cancelHold();
  };
  const onClick = () => {
    cancelHold();
    if (hold.current?.fired) return;
    if (props.onClick) props.onClick();
    else if (bound) ctx.openDetails();
  };
  const cls = [
    "tile",
    `tile--${tile.type}`,
    props.on === true ? "is-on" : props.on === false ? "is-off" : "",
    bound && isUnavailable(ent) ? "is-unavailable" : "",
    bound || props.onClick ? "is-clickable" : "",
    props.class ?? "",
  ].join(" ");
  return (
    <div
      class={cls}
      style={props.style}
      data-entity={tile.entity}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
    >
      {/* Keyed on the last change so themes can animate every state change. */}
      <div class="tile-pulse" key={ent?.last_changed} />
      <div class="tile-marker" />
      <div class="tile-name">{props.name ?? entityName(tile, ent)}</div>
      {props.children}
      {bound && <button
        class="tile-more"
        aria-label="details"
        onPointerDown={e => e.stopPropagation()}
        onClick={e => {
          e.stopPropagation();
          ctx.openDetails();
        }}
      />}
    </div>
  );
}

export function LastChanged({ ts }: { ts: number | undefined }) {
  if (!ts) return null;
  const d = new Date(ts * 1000);
  const fmt = new Intl.DateTimeFormat(lang.value, { weekday: "short", hour: "2-digit", minute: "2-digit" }).format(d);
  return (
    <div class="details-row">
      <span>{t("details.changed")}</span>
      <span>{fmt}</span>
    </div>
  );
}
