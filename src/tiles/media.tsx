import { useEffect, useRef, useState } from "preact/hooks";
import { t } from "../i18n";
import { hasAudio, media, mediaPosition, spectrum } from "../we-media";
import { TileFrame } from "./common";
import type { TileProps, TileType } from "./types";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Spectrum bars in the tile's text colour, drawn while the tile is on screen. */
function Visualizer() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    const bars = 32;
    const level = new Float32Array(bars);
    let color = "";
    let raf = 0;
    let frame = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      if (frame++ % 30 === 0) {
        color = getComputedStyle(c).color;
        const w = Math.round(c.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
        const h = Math.round(c.clientHeight * Math.min(window.devicePixelRatio || 1, 2));
        if (c.width !== w || c.height !== h) Object.assign(c, { width: w, height: h });
      }
      const live = hasAudio();
      for (let i = 0; i < bars; i++) {
        const v = live ? Math.max(spectrum[i * 2], spectrum[i * 2 + 1]) : 0;
        level[i] = v > level[i] ? v : level[i] * 0.86;
      }
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = color;
      const bw = c.width / bars;
      for (let i = 0; i < bars; i++) {
        const h = Math.max(1, Math.min(1, level[i]) * c.height);
        g.fillRect(i * bw + bw * 0.15, c.height - h, bw * 0.7, h);
      }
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
