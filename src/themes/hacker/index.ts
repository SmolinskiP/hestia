// "Hacker": green phosphor terminal over falling glyphs.
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import { mix, parseHex, rgbVar, withLightness } from "../color";
import "./hacker.css";
import { startRain } from "./rain";
import { hackerSounds } from "./sounds";

function ambient(backdrop: HTMLElement): () => void {
  return startRain(backdrop.querySelector<HTMLElement>(".bd-rain")!);
}

/** One phosphor colour drives text, lines, glow and rain; the light variant prints it as dark ink. */
function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const c = parseHex(v.color) ?? [72, 255, 128];
  const glow = Number(v.glow) / 100;
  const out: Record<string, string> = {
    "--glow-k": String(glow),
    "--scan-k": v.scanlines ? "1" : "0",
  };
  if (dark) {
    const fg = withLightness(c, 64);
    out["--fg-rgb"] = rgbVar(fg);
    out["--rain-rgb"] = rgbVar(withLightness(c, 55));
    out["--rain-head"] = `rgb(${rgbVar(mix(fg, [255, 255, 255], 0.85))})`;
    out["--bg-rgb"] = rgbVar(withLightness(c, 2.5, 60));
    out["--panel"] = `rgba(${rgbVar(withLightness(c, 4, 60))}, 0.86)`;
    out["--panel-solid"] = `rgb(${rgbVar(withLightness(c, 5, 60))})`;
  } else {
    out["--fg-rgb"] = rgbVar(withLightness(c, 22));
    out["--rain-rgb"] = rgbVar(withLightness(c, 32));
    out["--rain-head"] = `rgb(${rgbVar(withLightness(c, 20))})`;
    out["--bg-rgb"] = rgbVar(withLightness(c, 91, 30));
    out["--panel"] = `rgba(${rgbVar(withLightness(c, 94, 35))}, 0.9)`;
    out["--panel-solid"] = `rgb(${rgbVar(withLightness(c, 94, 35))})`;
  }
  return out;
}

export const hacker: Theme = {
  weatherStyle: "glyph",
  id: "hacker",
  label: "Hacker",
  typeCps: 110,
  switchCoverMs: 220,
  backdrop: ["bd-void", "bd-rain", "bd-glow", "bd-scan", "bd-lines", "bd-vignette"],
  bootTitle: "root@homeassistant:~# ./wallpaper --connect",
  sounds: hackerSounds,
  ambient,
  vars,
  options: [
    { key: "color", label: "theme.opt.phosphor", kind: "color", default: "#48ff80", swatches: ["#48ff80", "#ffb000", "#3ef0ff", "#ff4060", "#c08cff", "#e8f0ff"] },
    { key: "rainSpeed", label: "theme.opt.rain_speed", kind: "range", default: 100, min: 25, max: 300, step: 5 },
    { key: "rainDensity", label: "theme.opt.rain_density", kind: "range", default: 100, min: 10, max: 100, step: 5 },
    { key: "rainTrail", label: "theme.opt.rain_trail", kind: "range", default: 100, min: 40, max: 250, step: 10 },
    {
      key: "glyphs",
      label: "theme.opt.glyphs",
      kind: "choice",
      default: "katakana",
      choices: [
        { value: "katakana", label: "theme.opt.glyphs_katakana" },
        { value: "digits", label: "theme.opt.glyphs_digits" },
        { value: "binary", label: "theme.opt.glyphs_binary" },
        { value: "hex", label: "theme.opt.glyphs_hex" },
      ],
    },
    { key: "glow", label: "theme.opt.glow", kind: "range", default: 100, min: 0, max: 200, step: 10 },
    { key: "scanlines", label: "theme.opt.scanlines", kind: "bool", default: true },
    { key: "typeSpeed", label: "theme.opt.type_speed", kind: "range", default: 100, min: 25, max: 400, step: 25 },
  ],
};
