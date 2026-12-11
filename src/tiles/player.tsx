import type { HassEntity } from "../ha/entities";
import { isUnavailable } from "../ha/entities";
import { haUrl } from "../ha/store";
import { t } from "../i18n";
import { Slider } from "../ui/Slider";
import { TileBar, TileButtons } from "./bar";
import { actionLabel, LastChanged, stateLabel, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

// HA's MediaPlayerEntityFeature bits; a service needs every bit of one of its masks.
const NEEDS: Record<string, number[]> = {
  media_play_pause: [16385],
  media_play: [16384],
  media_pause: [1],
  media_previous_track: [16],
  media_next_track: [32],
  volume_set: [4],
  volume_mute: [8],
  turn_on: [128],
  turn_off: [256],
  select_source: [2048],
};

function playerServices(ent: HassEntity | undefined, services: string[]): string[] {
  const bits = ent?.attributes.supported_features;
  if (typeof bits !== "number") return services;
  return services.filter(s => !NEEDS[s] || NEEDS[s].some(m => (bits & m) === m));
}

const ACTIVE = new Set(["playing", "paused", "buffering"]);

function cover(ent: HassEntity | undefined): string {
  const p = ent?.attributes.entity_picture;
  return typeof p === "string" && p ? haUrl(p) : "";
}

function transport(ent: HassEntity | undefined, run: (s: string) => void, usable: boolean) {
  const playing = ent?.state === "playing";
  // The combined action needs both bits; a player that can only play or only pause gets that one.
  const toggle = playerServices(ent, ["media_play_pause"]).length ? "media_play_pause" : playing ? "media_pause" : "media_play";
  const can = playerServices(ent, ["media_previous_track", toggle, "media_next_track"]);
  return [
    { key: "media_previous_track", glyph: "⏮" },
    { key: toggle, glyph: playing ? "⏸" : "▶" },
    { key: "media_next_track", glyph: "⏭" },
  ]
    .filter(b => can.includes(b.key))
    .map(b => ({ ...b, label: actionLabel(b.key), disabled: !usable, run: () => run(b.key) }));
}

/** A Home Assistant media player: cover, what plays, play/pause and skip, volume. */
function PlayerTile({ tile, ent, ctx }: TileProps) {
  const o = tile.options;
  const usable = !ctx.readOnly && !isUnavailable(ent);
  const run = (s: string, d?: Record<string, unknown>) => void ctx.act(s, d).catch(() => {});
  const a = ent?.attributes ?? {};
  const active = ACTIVE.has(String(ent?.state));
  const pic = o.cover !== false ? cover(ent) : "";
  const title = active ? a.media_title || a.app_name || "" : "";
  const artist = active ? [a.media_artist, a.media_album_name].filter(Boolean).join(" // ") : "";
  const vol = typeof a.volume_level === "number" ? Math.round(a.volume_level * 100) : undefined;
  const canVol = vol !== undefined && o.volume !== false && playerServices(ent, ["volume_set"]).length > 0;
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} on={ent?.state === "playing"} class={"tile--player" + (pic ? " has-cover" : "")}>
      <div class="tile-player">
        {pic && (
          <div class="tile-media-thumb has-img">
            <img src={pic} alt="" draggable={false} />
          </div>
        )}
        <div class="tile-media-info">
          <div class="tile-media-title">{title || stateLabel(ent)}</div>
          {artist && <div class="tile-media-artist">{artist}</div>}
          <TileButtons items={transport(ent, run, usable)} />
        </div>
      </div>
      {canVol && <TileBar value={vol} min={0} max={100} usable={usable} commit={v => run("volume_set", { volume_level: v / 100 })} />}
    </TileFrame>
  );
}

function PlayerDetails({ ent, ctx }: TileProps) {
  if (!ent) return null;
  const usable = !ctx.readOnly && !isUnavailable(ent);
  const run = (s: string, d?: Record<string, unknown>) => void ctx.act(s, d).catch(() => {});
  const a = ent.attributes;
  const off = ent.state === "off" || ent.state === "standby";
  const power = playerServices(ent, [off ? "turn_on" : "turn_off"]);
  const sources: string[] = Array.isArray(a.source_list) && playerServices(ent, ["select_source"]).length ? a.source_list : [];
  const pic = cover(ent);
  return (
    <div class="details-player">
      {pic && <img class="details-player-cover" src={pic} alt="" draggable={false} />}
      {ACTIVE.has(ent.state) && (a.media_title || a.media_artist) && (
        <div class="details-row">
          <span>{a.media_artist || ""}</span>
          <span>{a.media_title || ""}</span>
        </div>
      )}
      {power.length > 0 && (
        <button class={"details-power" + (off ? "" : " is-on")} disabled={!usable} onClick={() => run(power[0])}>
          <i />
          {off ? t("details.turn_on") : t("details.turn_off")}
        </button>
      )}
      <div class="details-chips">
        {transport(ent, run, usable).map(b => (
          <button key={b.key} class="chip" disabled={b.disabled} onClick={b.run}>
            {b.glyph} {b.label}
          </button>
        ))}
        {typeof a.is_volume_muted === "boolean" && playerServices(ent, ["volume_mute"]).length > 0 && (
          <button class={"chip" + (a.is_volume_muted ? " is-active" : "")} disabled={!usable} onClick={() => run("volume_mute", { is_volume_muted: !a.is_volume_muted })}>
            {t("details.mute")}
          </button>
        )}
      </div>
      {typeof a.volume_level === "number" && playerServices(ent, ["volume_set"]).length > 0 && (
        <Slider label={t("details.volume")} value={Math.round(a.volume_level * 100)} min={0} max={100} format={v => `${v}%`} disabled={!usable} onChange={v => run("volume_set", { volume_level: v / 100 })} />
      )}
      {sources.length > 0 && (
        <div class="details-chips">
          <span class="details-label">{t("details.source")}</span>
          {sources.slice(0, 24).map(s => (
            <button key={s} class={"chip" + (s === a.source ? " is-active" : "")} disabled={!usable} onClick={() => run("select_source", { source: s })}>
              {s}
            </button>
          ))}
        </div>
      )}
      <LastChanged ts={ent.last_changed} />
    </div>
  );
}

export const playerTile: TileType = {
  type: "media_player",
  label: "tile.type.media_player",
  description: "tile.desc.media_player",
  domains: ["media_player"],
  defaultSize: { w: 4, h: 2 },
  options: [
    { key: "cover", label: "editor.opt.cover", kind: "bool", default: true },
    { key: "volume", label: "editor.opt.volume", kind: "bool", default: true },
  ],
  services: ["media_play_pause", "media_play", "media_pause", "media_previous_track", "media_next_track", "volume_set", "volume_mute", "turn_on", "turn_off", "select_source"],
  servicesFor: playerServices,
  Component: PlayerTile,
  Details: PlayerDetails,
};
