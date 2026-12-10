import { domainOf } from "../ha/entities";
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

/** One action on one entity: start the vacuum, run a script, press a button. */
function ButtonTile({ tile, ent, ctx }: TileProps) {
  const services = tile.entity ? (SERVICES[domainOf(tile.entity)] ?? []) : [];
  const action = typeof tile.options.action === "string" && services.includes(tile.options.action) ? tile.options.action : services[0];
  const custom = typeof tile.options.name === "string" && tile.options.name ? tile.options.name : undefined;
  const label = custom ?? (action ? actionLabel(action) : "—");
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} name={label} class="tile--button" onClick={action && !ctx.readOnly ? () => void ctx.act(action).catch(() => {}) : undefined}>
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
  options: [
    { key: "action", label: "editor.opt.action", kind: "action" },
    { key: "showState", label: "editor.opt.show_state", kind: "bool", default: false },
  ],
  Component: ButtonTile,
};
