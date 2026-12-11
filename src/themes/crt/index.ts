// "Retro CRT": an old phosphor monitor - amber (or green, white) characters with afterglow, scanlines,
// a curved glass with a dark rim, a faint flicker and a BIOS-style memory test at start.
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import { parseHex, rgbVar, withLightness } from "../color";
import "./crt.css";
import { crtSounds } from "./sounds";

/** Now and then the picture rolls a little, like a tired vertical hold. */
function ambient(backdrop: HTMLElement): () => void {
  const roll = backdrop.querySelector<HTMLElement>(".bd-roll");
  let t: ReturnType<typeof setTimeout>;
  const next = () => {
    t = setTimeout(() => {
      if (roll) {
        roll.classList.remove("is-rolling");
        void roll.offsetWidth;
        roll.classList.add("is-rolling");
      }
      next();
    }, 9000 + Math.random() * 16000);
  };
  next();
  return () => clearTimeout(t);
}

function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const c = parseHex(v.color) ?? [255, 176, 0];
  return {
    "--ph-rgb": rgbVar(dark ? withLightness(c, 58) : withLightness(c, 26)),
    "--ph-dim-rgb": rgbVar(dark ? withLightness(c, 30, 80) : withLightness(c, 45, 50)),
    "--bg-rgb": rgbVar(dark ? withLightness(c, 3, 50) : withLightness(c, 90, 35)),
    "--curve-k": String(Number(v.curve) / 100),
    "--scan-k": String(Number(v.scanlines) / 100),
    "--flicker": v.flicker ? "1" : "0",
  };
}

export const crt: Theme = {
  id: "crt",
  label: "Retro CRT",
  typeCps: 220,
  switchCoverMs: 260,
  backdrop: ["bd-screen", "bd-roll", "bd-scan", "bd-glass", "bd-rim"],
  bootTitle: "HA-BIOS v2.04  (C) HOME ASSISTANT",
  sounds: crtSounds,
  ambient,
  vars,
  weatherStyle: "pixel",
  options: [
    { key: "color", label: "theme.opt.phosphor", kind: "color", default: "#ffb000", swatches: ["#ffb000", "#ff8c1a", "#33ff66", "#e6f0ff", "#66ccff"] },
    { key: "curve", label: "theme.opt.curve", kind: "range", default: 70, min: 0, max: 100, step: 5, unit: "%" },
    { key: "scanlines", label: "theme.opt.scan_strength", kind: "range", default: 60, min: 0, max: 100, step: 5, unit: "%" },
    { key: "flicker", label: "theme.opt.flicker", kind: "bool", default: true },
  ],
};
