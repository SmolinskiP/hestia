// "Onyx": a modern analytics dashboard - near-black cards, one bright accent with a soft glow,
// fading area charts, ring gauges and large light numerals.
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import { mix, parseHex, readableOn, rgbVar, toHsl, withLightness } from "../color";
import "./onyx.css";
import { onyxSounds } from "./sounds";

/** Slow drift of the two background glows; only transforms, so it costs next to nothing. */
function ambient(backdrop: HTMLElement): () => void {
  const glows = [...backdrop.querySelectorAll<HTMLElement>(".bd-glow")];
  glows.forEach(g => g.classList.add("is-drifting"));
  return () => glows.forEach(g => g.classList.remove("is-drifting"));
}

/** Both accents (deepened by day so they read on white), card rounding, glow strength and background. */
function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const fix = (hex: unknown, fallback: [number, number, number]) => {
    const raw = parseHex(hex) ?? fallback;
    return dark ? raw : withLightness(raw, Math.min(40, toHsl(raw)[2]));
  };
  const a = fix(v.accent, [46, 196, 182]);
  const b = fix(v.accent2, [59, 130, 246]);
  return {
    "--accent-rgb": rgbVar(a),
    "--accent-fg": readableOn(a),
    "--accent2-rgb": rgbVar(b),
    "--accent-soft": `rgb(${rgbVar(mix(dark ? [26, 27, 31] : [255, 255, 255], a, dark ? 0.2 : 0.12))})`,
    "--r": `${Number(v.radius) / 16}rem`,
    "--glow-k": String(Number(v.glow) / 100),
    "--bg": String(v.background),
  };
}

export const onyx: Theme = {
  weatherStyle: "soft",
  id: "onyx",
  label: "Onyx",
  typeCps: 0,
  switchCoverMs: 180,
  backdrop: ["bd-base", "bd-glow bd-glow-a", "bd-glow bd-glow-b", "bd-silk"],
  bootTitle: "Home Assistant",
  sounds: onyxSounds,
  ambient,
  vars,
  options: [
    { key: "accent", label: "theme.opt.accent", kind: "color", default: "#2ec4b6", swatches: ["#2ec4b6", "#3ddc84", "#3b82f6", "#8b5cf6", "#f5a524", "#ec4899"] },
    { key: "accent2", label: "theme.opt.accent2", kind: "color", default: "#3b82f6", swatches: ["#3b82f6", "#2ec4b6", "#f5a524", "#ec4899", "#a3a3a3"] },
    { key: "radius", label: "theme.opt.radius", kind: "range", default: 18, min: 6, max: 28, step: 2, unit: " px" },
    { key: "glow", label: "theme.opt.glow", kind: "range", default: 60, min: 0, max: 100, step: 5, unit: "%" },
    {
      key: "background",
      label: "theme.opt.background",
      kind: "choice",
      default: "glow",
      choices: [
        { value: "glow", label: "theme.opt.bg_glow" },
        { value: "silk", label: "theme.opt.bg_silk" },
        { value: "plain", label: "theme.opt.bg_plain" },
      ],
    },
  ],
};
