import { useEffect, useState } from "preact/hooks";
import { domainOf, type HassEntity } from "../ha/entities";
import { t } from "../i18n";
import { actionLabel, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const TOGGLES = ["toggle", "turn_on", "turn_off"];

/**
 * What a button may do, per domain. Locks, alarms and sirens are left out on purpose: they get
 * their own tile with a confirmation step.
 */
const SERVICES: Record<string, string[]> = {
  button: ["press"],
  input_button: ["press"],
  script: ["turn_on"],
  scene: ["turn_on"],
  automation: ["trigger", "toggle"],
  vacuum: ["start", "pause", "stop", "return_to_base", "locate", "clean_spot"],
  lawn_mower: ["start_mowing", "pause", "dock"],
  cover: ["open_cover", "close_cover", "stop_cover", "toggle"],
  valve: ["open_valve", "close_valve", "toggle"],
  media_player: ["media_play_pause", "media_next_track", "media_previous_track", "volume_up", "volume_down", "turn_on", "turn_off"],
  light: TOGGLES,
  switch: TOGGLES,
  fan: TOGGLES,
  input_boolean: TOGGLES,
  humidifier: TOGGLES,
};

/** Services that need a feature bit in the entity's supported_features (HA's entity feature flags). */
/** Per service: the feature masks that allow it (any one of them), each needing all of its bits. */
const FEATURES: Record<string, Record<string, number | number[]>> = {
  vacuum: { pause: 4, stop: 8, return_to_base: 16, locate: 512, clean_spot: 1024, start: 8192 },
  lawn_mower: { start_mowing: 1, pause: 2, dock: 4 },
  cover: { open_cover: 1, close_cover: 2, stop_cover: 8 },
  valve: { open_valve: 1, close_valve: 2 },
  // PAUSE 1, VOLUME_SET 4, PREVIOUS 16, NEXT 32, TURN_ON 128, TURN_OFF 256, VOLUME_STEP 1024, PLAY 16384
  media_player: { media_play_pause: 16385, media_previous_track: 16, media_next_track: 32, turn_on: 128, turn_off: 256, volume_up: [4, 1024], volume_down: [4, 1024] },
};

/** Gates, garage doors and doors open with a confirmation only, so never from a plain button. */
const CONFIRM_COVERS = new Set(["gate", "garage", "door"]);

export function buttonServices(ent: HassEntity | undefined, services: string[]): string[] {
  if (!ent) return services;
  const domain = domainOf(ent.entity_id);
  if (domain === "cover" && CONFIRM_COVERS.has(String(ent.attributes.device_class))) return [];
  const bits = ent.attributes.supported_features;
  const need = FEATURES[domain];
  if (typeof bits !== "number" || !need) return services;
  const ok = (mask: number) => (bits & mask) === mask;
  return services.filter(s => {
    const m = need[s];
    return m === undefined || (Array.isArray(m) ? m.some(ok) : ok(m));
  });
}

/** The action a button without a saved one runs: the first the device supports, else the domain's first. */
export function defaultAction(entityId: string | undefined, ent: HassEntity | undefined): string | undefined {
  if (!entityId) return undefined;
  const all = SERVICES[domainOf(entityId)] ?? [];
  return buttonServices(ent, all)[0] ?? all[0];
}

/** One action on one entity: start the vacuum, run a script, press a button. */
function ButtonTile({ tile, ent, ctx }: TileProps) {
  const services = tile.entity ? buttonServices(ent, SERVICES[domainOf(tile.entity)] ?? []) : [];
  // A saved action the device no longer supports stays as it is, unusable; never swap in another one.
  // A saved action is kept as it is (unsupported means unusable, never another action). Tiles saved
  // before actions were stored use the first supported one, as they always did; the editor stores it.
  const saved = typeof tile.options.action === "string" && tile.options.action ? tile.options.action : undefined;
  const action = saved ?? defaultAction(tile.entity, ent);
  const usable = !!action && services.includes(action);
  const custom = typeof tile.options.name === "string" && tile.options.name ? tile.options.name : undefined;
  // With a confirmation the first click only arms the button; a second one within 4 s runs it.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(id);
  }, [armed]);
  const confirm = tile.options.confirm === true;
  const label = armed ? t("button.confirm") : custom ?? (action ? actionLabel(action) : "—");
  const run = () => {
    if (confirm && !armed) return setArmed(true);
    setArmed(false);
    void ctx.act(action!).catch(() => {});
  };
  return (
    <TileFrame
      tile={tile}
      ent={ent}
      ctx={ctx}
      name={label}
      class={"tile--button" + (usable ? "" : " is-unsupported") + (armed ? " is-armed" : "")}
      onClick={usable && !ctx.readOnly ? run : undefined}
    >
      {tile.options.showState === true && <div class="tile-state tile-sub">{stateLabel(ent)}</div>}
    </TileFrame>
  );
}

export const buttonTile: TileType = {
  type: "button",
  label: "tile.type.button",
  description: "tile.desc.button",
  domains: Object.keys(SERVICES),
  defaultSize: { w: 2, h: 1 },
  services: SERVICES,
  servicesFor: buttonServices,
  options: [
    { key: "action", label: "editor.opt.action", kind: "action" },
    { key: "showState", label: "editor.opt.show_state", kind: "bool", default: false },
    { key: "confirm", label: "editor.opt.confirm", kind: "bool", default: false },
  ],
  Component: ButtonTile,
};
