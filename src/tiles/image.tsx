import { useEffect, useState } from "preact/hooks";
import { domainOf } from "../ha/entities";
import { entityRegistry, haUrl } from "../ha/store";
import type { Tile } from "../config/model";
import { t } from "../i18n";
import { LastChanged, TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const DIRS = ["up", "down", "left", "right"] as const;
type Dir = (typeof DIRS)[number];
const GLYPH: Record<Dir, string> = { up: "▲", down: "▼", left: "◀", right: "▶" };

/** A camera's move buttons from its own device in HA (Tapo, ONVIF and others name them move_up, pan_left, ptz_right…). */
export function ptzButtons(cameraId: string | undefined): Partial<Record<Dir, string>> {
  if (!cameraId || domainOf(cameraId) !== "camera") return {};
  const reg = entityRegistry.value;
  const device = reg.find(e => e.ei === cameraId)?.di;
  if (!device) return {};
  const out: Partial<Record<Dir, string>> = {};
  for (const e of reg) {
    if (e.di !== device || domainOf(e.ei) !== "button") continue;
    const m = /_(?:move|pan|tilt|ptz)_?(up|down|left|right)$/.exec(e.ei);
    if (m) out[m[1] as Dir] ??= e.ei;
  }
  return out;
}

function ptzFor(tile: Tile): Partial<Record<Dir, string>> {
  return tile.options.ptz === false ? {} : ptzButtons(tile.entity);
}

/** Arrows over the picture that turn the camera; the picture refreshes soon after, to show where it looks. */
function Ptz({ tile, ctx, onMoved }: { tile: Tile; ctx: TileProps["ctx"]; onMoved: () => void }) {
  const b = ptzFor(tile);
  if (ctx.readOnly || !Object.keys(b).length) return null;
  return (
    <div class="ptz">
      {DIRS.filter(d => b[d]).map(d => (
        <button
          key={d}
          class={`ptz-btn ptz-${d}`}
          aria-label={t(`ptz.${d}`)}
          onPointerDown={e => e.stopPropagation()}
          onClick={e => {
            e.stopPropagation();
            ctx
              .press(b[d]!)
              .then(onMoved)
              .catch(() => {});
          }}
        >
          {GLYPH[d]}
        </button>
      ))}
    </div>
  );
}

/** How long a tile shows the live picture after its camera was moved. */
const LIVE_AFTER_MOVE_MS = 30000;

/** Whether the wallpaper is on screen; a hidden one stops its live pictures. */
function useVisible(): boolean {
  const [v, setV] = useState(!document.hidden);
  useEffect(() => {
    const on = () => setV(!document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return v;
}

/**
 * The picture's URL: HA's entity_picture, refreshed for cameras every `refresh` s and for images when
 * they change. A live camera uses HA's MJPEG stream of the same picture instead. `moved` keeps it live
 * for a while after the camera turns.
 */
function usePicture(ent: TileProps["ent"], refresh: number, alwaysLive = false): [string, () => void, () => boolean] {
  const [tick, setTick] = useState(0);
  const [liveUntil, setLiveUntil] = useState(0);
  // A stream that fails falls back to snapshots, and is tried again a minute later.
  const [streamBroken, setStreamBroken] = useState(false);
  useEffect(() => {
    if (!streamBroken) return;
    const t = setTimeout(() => setStreamBroken(false), 60000);
    return () => clearTimeout(t);
  }, [streamBroken]);
  const visible = useVisible();
  useEffect(() => {
    if (!liveUntil) return;
    const t = setTimeout(() => setLiveUntil(0), Math.max(0, liveUntil - Date.now()));
    return () => clearTimeout(t);
  }, [liveUntil]);
  const camera = !!ent && domainOf(ent.entity_id) === "camera";
  useEffect(() => {
    if (!camera || refresh <= 0) return;
    const timer = setInterval(() => !document.hidden && setTick(n => n + 1), refresh * 1000);
    return () => clearInterval(timer);
  }, [camera, refresh]);
  const moved = () => setLiveUntil(Date.now() + LIVE_AFTER_MOVE_MS);
  const pic = typeof ent?.attributes.entity_picture === "string" ? ent.attributes.entity_picture : "";
  const url = pic && !pic.startsWith("data:") ? haUrl(pic) : "";
  const live = camera && visible && !streamBroken && (alwaysLive || !!liveUntil) && url.includes("/api/camera_proxy/");
  /** For the picture's onError: true when it was the stream (now replaced by snapshots), false when the picture itself failed. */
  const failed = () => {
    if (!live) return false;
    setStreamBroken(true);
    return true;
  };
  if (!pic) return ["", moved, failed];
  if (pic.startsWith("data:")) return [pic, moved, failed];
  if (live) return [url.replace("/api/camera_proxy/", "/api/camera_proxy_stream/"), moved, failed];
  return [url + (url.includes("?") ? "&" : "?") + "_=" + (camera ? tick : ent!.state), moved, failed];
}

/** A picture from HA: a camera, or an image entity such as a vacuum's map. */
function ImageTile({ tile, ent, ctx }: TileProps) {
  const refresh = typeof tile.options.refresh === "number" ? tile.options.refresh : 10;
  const [src, kick, streamFailed] = usePicture(ent, refresh, tile.options.live === true);
  const fit = tile.options.fit === "cover" ? "cover" : "contain";
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} class={"tile--image" + (tile.options.showName === true ? "" : " no-name")}>
      <div class="tile-image">
        {src && !failed ? <img src={src} alt="" style={{ objectFit: fit }} draggable={false} onError={() => streamFailed() || setFailed(true)} /> : <span class="tile-empty">{t("tile.no_picture")}</span>}
        {/* Up and down need two rows; a one-row tile keeps the arrows for its enlarged view. */}
        {tile.size.h >= 2 && <Ptz tile={tile} ctx={ctx} onMoved={kick} />}
      </div>
    </TileFrame>
  );
}

function ImageDetails({ tile, ent, ctx }: TileProps) {
  const refresh = typeof tile.options.refresh === "number" ? tile.options.refresh : 10;
  // The enlarged picture of a camera is always live.
  const [src, kick, streamFailed] = usePicture(ent, refresh, true);
  return (
    <div class="details-image">
      <div class="details-image-frame">
        {src ? <img src={src} alt="" draggable={false} onError={streamFailed} /> : <span class="tile-empty">{t("tile.no_picture")}</span>}
        <Ptz tile={tile} ctx={ctx} onMoved={kick} />
      </div>
      <LastChanged ts={ent?.last_changed} />
    </div>
  );
}

export const imageTile: TileType = {
  type: "image",
  label: "tile.type.image",
  description: "tile.desc.image",
  domains: ["image", "camera"],
  defaultSize: { w: 4, h: 4 },
  services: [],
  options: [
    {
      key: "fit",
      label: "editor.opt.fit",
      kind: "choice",
      default: "contain",
      choices: [
        { value: "contain", label: "editor.opt.fit_contain" },
        { value: "cover", label: "editor.opt.fit_cover" },
      ],
    },
    { key: "refresh", label: "editor.opt.refresh", kind: "number", default: 10, min: 0, max: 600, step: 5 },
    { key: "showName", label: "editor.opt.show_name", kind: "bool", default: false },
    { key: "live", label: "editor.opt.live", kind: "bool", default: false },
    { key: "ptz", label: "editor.opt.ptz", kind: "bool", default: true },
  ],
  buttonsFor: tile => Object.values(ptzFor(tile)),
  Component: ImageTile,
  Details: ImageDetails,
};
