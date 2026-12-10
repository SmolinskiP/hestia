import { useEffect, useRef, useState } from "preact/hooks";
import { t } from "../i18n";
import { hasAudio, media, mediaPosition, levels, stepAudio } from "../we-media";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Spectrum bars in the tile's text colour, drawn while the tile is on screen. */
/**
 * The audio as one mirrored wave: the left channel from the middle out to the left edge, the right one
 * to the right edge, drawn above and below a centre line (YoRHa Terminal's NOW PLAYING visualizer).
 */
function Visualizer() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    let color = "";
    let raf = 0;
    let frame = 0;
    let k = 1;
    // Left channel reversed (low notes meet in the middle), then the right one.
    const val = (i: number) => Math.min(1, levels[i < 64 ? 63 - i : i] * 1.2);
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      if (frame++ % 30 === 0) {
        color = getComputedStyle(c).color;
        k = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.round(c.clientWidth * k);
        const h = Math.round(c.clientHeight * k);
        if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h });
      }
      stepAudio();
      const W = c.width;
      const H = c.height;
      const mid = H / 2;
      g.clearRect(0, 0, W, H);
      g.strokeStyle = g.fillStyle = color;
      g.lineWidth = k;
      g.globalAlpha = 0.18;
      g.beginPath();
      g.moveTo(0, mid);
      g.lineTo(W, mid);
      g.stroke();
      g.beginPath();
      for (let i = 0; i < 128; i++) {
        const x = (i / 127) * W;
        const y = mid - val(i) * H * 0.45;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      for (let i = 127; i >= 0; i--) g.lineTo((i / 127) * W, mid + val(i) * H * 0.45);
      g.closePath();
      g.globalAlpha = 0.12;
      g.fill();
      g.globalAlpha = 0.7;
      g.stroke();
      g.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas class="tile-media-viz" ref={ref} aria-hidden="true" />;
}

/** What is playing on this PC, from Wallpaper Engine. Read-only: WE gives wallpapers no media controls. */
function MediaTile({ tile, ent, ctx }: TileProps) {
  const m = media.value;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!m.playing) return;
    const timer = setInterval(() => tick(n => n + 1), 1000);
    return () => clearInterval(timer);
  }, [m.playing]);
  const o = tile.options;
  const pos = mediaPosition(m);
  const has = !!m.title;
  const state = m.playing ? t("media.playing") : m.paused ? t("media.paused") : t("media.stopped");
  return (
    <TileFrame tile={tile} ent={ent} ctx={ctx} name={typeof o.name === "string" && o.name ? o.name : t("media.now_playing")} class={"tile--media" + (m.playing ? " is-playing" : "")}>
      <div class="tile-media">
        {o.cover !== false && (
          <div class={"tile-media-thumb" + (m.thumb ? " has-img" : "")}>
            {m.thumb && <img src={m.thumb} alt="" draggable={false} />}
            <i class="duo-hi" />
            <i class="duo-lo" />
          </div>
        )}
        <div class="tile-media-info">
          {has ? (
            <>
              <div class="tile-media-title">{m.title}</div>
              <div class="tile-media-artist">{[m.artist, o.album !== false ? m.album : ""].filter(Boolean).join(" // ")}</div>
              <div class="tile-media-state">{state}</div>
            </>
          ) : (
            <div class="tile-media-empty">{m.enabled === false ? t("media.disabled") : t("media.nothing")}</div>
          )}
          {o.timeline !== false && has && m.dur > 0 && (
            <div class="tile-media-time">
              <div class="tile-bar tile-gauge is-segmented">
                <div class="tile-bar-fill" style={{ width: `${((pos / m.dur) * 100).toFixed(1)}%` }} />
              </div>
              <span>
                {clock(pos)} / {clock(m.dur)}
              </span>
            </div>
          )}
        </div>
      </div>
      {o.visualizer !== false && <Visualizer />}
    </TileFrame>
  );
}

export const mediaTile: TileType = {
  type: "we_media",
  label: "tile.type.we_media",
  description: "tile.desc.we_media",
  domains: [],
  needsEntity: false,
  defaultSize: { w: 4, h: 3 },
  services: [],
  options: [
    { key: "cover", label: "editor.opt.cover", kind: "bool", default: true },
    { key: "album", label: "editor.opt.album", kind: "bool", default: true },
    { key: "timeline", label: "editor.opt.timeline", kind: "bool", default: true },
    { key: "visualizer", label: "editor.opt.visualizer", kind: "bool", default: true },
  ],
  Component: MediaTile,
};
