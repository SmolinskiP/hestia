// "Weather": the sky outside as the background - its colour from the sun's height and the cloud
// cover, the sun and moon where they are, clouds drifting with the wind, rain and snow over it all.
import { effect } from "@preact/signals";
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import { activeValues } from "../values";
import { mix, parseHex, readableOn, rgbVar, type RGB } from "../color";
import { weather, type Wx } from "../../weather";
import "./sky.css";
import { skySounds } from "./sounds";

// Sky colours, top and bottom, at a few heights of the sun.
const NIGHT: [RGB, RGB] = [[8, 12, 32], [26, 38, 70]];
const TWILIGHT: [RGB, RGB] = [[38, 44, 92], [236, 132, 104]];
const GOLDEN: [RGB, RGB] = [[72, 120, 190], [248, 196, 128]];
const DAY: [RGB, RGB] = [[52, 124, 214], [164, 206, 242]];
const OVERCAST_DAY: [RGB, RGB] = [[132, 144, 158], [196, 203, 210]];
const OVERCAST_NIGHT: [RGB, RGB] = [[22, 25, 32], [40, 44, 52]];

function lerp(a: [RGB, RGB], b: [RGB, RGB], k: number): [RGB, RGB] {
  const t = Math.min(1, Math.max(0, k));
  return [mix(a[0], b[0], t), mix(a[1], b[1], t)];
}

/** Clear-sky colours for a height of the sun (degrees). */
export function clearSky(e: number): [RGB, RGB] {
  if (e < -12) return NIGHT;
  if (e < -2) return lerp(NIGHT, TWILIGHT, (e + 12) / 10);
  if (e < 6) return lerp(TWILIGHT, GOLDEN, (e + 2) / 8);
  if (e < 20) return lerp(GOLDEN, DAY, (e - 6) / 14);
  return DAY;
}

function vars(v: ThemeValues, dark: boolean, wx: Wx | null): Record<string, string> {
  const e = wx?.elevation ?? (dark ? -20 : 35);
  const clouds = wx?.clouds ?? 0.25;
  const wet = wx ? (wx.precip > 0 || wx.kind === "fog" ? 0.2 : 0) + (wx.lightning ? 0.15 : 0) : 0;
  const grey = Math.min(1, Math.pow(clouds, 1.4) * 0.85 + wet);
  const day = Math.min(1, Math.max(0, (e + 6) / 12));
  const [top, bottom] = lerp(clearSky(e), lerp(OVERCAST_NIGHT, OVERCAST_DAY, day), grey);
  const accent = parseHex(v.accent) ?? [255, 200, 87];
  // Sun across the screen from east (left) to west (right), higher as it climbs.
  const az = wx?.azimuth ?? 180;
  const sunX = Math.min(92, Math.max(8, ((az - 90) / 180) * 100));
  const sunY = Math.min(88, Math.max(10, 72 - e * 1.6));
  const show = v.sunMoon !== false;
  const sunOp = show ? Math.max(0, Math.min(1, (e + 3) / 6)) * (1 - clouds * 0.85) : 0;
  const moonOp = show ? Math.max(0, Math.min(1, (-e - 2) / 8)) * (1 - clouds * 0.9) : 0;
  const sunColor = mix([255, 244, 214], [255, 150, 80], Math.max(0, Math.min(1, (10 - e) / 14)));
  const storm = wx?.lightning || wx?.kind === "pour";
  return {
    "--sky-top": `rgb(${rgbVar(top)})`,
    "--sky-bottom": `rgb(${rgbVar(bottom)})`,
    "--dusk-op": String(Math.max(0, 1 - Math.abs(e) / 10) * (1 - grey)),
    "--sun-x": `${sunX}%`,
    "--sun-y": `${sunY}%`,
    "--sun-op": sunOp.toFixed(2),
    "--sun-rgb": rgbVar(sunColor),
    "--moon-op": moonOp.toFixed(2),
    "--star-op": (Math.max(0, Math.min(1, (-e - 4) / 8)) * (1 - clouds)).toFixed(2),
    "--cloud-rgb": storm ? "70, 76, 88" : day > 0.5 ? (grey > 0.5 ? "214, 220, 228" : "255, 255, 255") : "60, 68, 88",
    "--cloud-k": String(Number(v.clouds) / 100),
    "--fog-op": wx?.kind === "fog" ? "0.55" : "0",
    "--accent-rgb": rgbVar(accent),
    "--accent-fg": readableOn(accent),
    "--glass-k": String(Number(v.glass) / 100),
  };
}

/** Clouds as soft puffs that drift across with the wind; how many follows the cloud cover. */
function ambient(backdrop: HTMLElement): () => void {
  const layer = backdrop.querySelector<HTMLElement>(".bd-clouds");
  if (!layer) return () => {};
  let key = "";
  const stop = effect(() => {
    const wx = weather.value;
    const k = Number(activeValues.value.clouds ?? 100) / 100;
    const n = Math.round((2 + (wx?.clouds ?? 0.25) * 12) * k);
    const speed = 1 + Math.round((wx?.wind ?? 8) / 5) / 3;
    // A sun update (elevation, azimuth) must not reshuffle clouds already drifting.
    if (`${n}/${speed}` === key) return;
    key = `${n}/${speed}`;
    layer.replaceChildren(
      ...Array.from({ length: n }, (_, i) => {
        const c = document.createElement("div");
        c.className = "cloud";
        const dur = (140 + Math.random() * 120) / speed;
        c.style.cssText = `top:${(Math.random() * 48 - 6).toFixed(1)}%;--s:${(0.6 + Math.random() * 1.1).toFixed(2)};--o:${(0.45 + Math.random() * 0.5).toFixed(2)};animation-duration:${dur.toFixed(0)}s;animation-delay:${(-Math.random() * dur).toFixed(0)}s;z-index:${i}`;
        return c;
      }),
    );
  });
  return () => {
    stop();
    layer.replaceChildren();
  };
}

export const sky: Theme = {
  id: "sky",
  label: "Weather",
  typeCps: 0,
  switchCoverMs: 200,
  backdrop: ["bd-sky", "bd-stars", "bd-horizon", "bd-moon", "bd-sun", "bd-clouds", "bd-fog"],
  bootTitle: "Home Assistant",
  sounds: skySounds,
  ambient,
  vars,
  weatherStyle: "soft",
  weatherDefault: "full",
  options: [
    { key: "accent", label: "theme.opt.accent", kind: "color", default: "#ffc857", swatches: ["#ffc857", "#7cc6fe", "#ff8a65", "#a5d6a7", "#ffffff"] },
    { key: "glass", label: "theme.opt.glass", kind: "range", default: 40, min: 10, max: 85, step: 5, unit: "%" },
    { key: "clouds", label: "theme.opt.clouds", kind: "range", default: 100, min: 0, max: 150, step: 10, unit: "%" },
    { key: "sunMoon", label: "theme.opt.sun_moon", kind: "bool", default: true },
  ],
};
