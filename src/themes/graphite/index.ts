// "Graphite": quiet and precise - dark grey or warm paper, hairlines, one accent, no effects for show.
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import { mix, parseHex, readableOn, rgbVar, toHsl, withLightness } from "../color";
import "./graphite.css";
import { graphiteSounds } from "./sounds";

function grain(): string {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const img = g.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return `url(${c.toDataURL()})`;
}

/** A static fine texture: depth without movement. */
function ambient(backdrop: HTMLElement): () => void {
  const el = backdrop.querySelector<HTMLElement>(".bd-texture");
  if (el) el.style.backgroundImage = grain();
  return () => {
    if (el) el.style.backgroundImage = "";
  };
}

/** The accent (softened by day so it reads on light paper), corner rounding, background and tile style. */
function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const raw = parseHex(v.accent) ?? [200, 164, 106];
  const accent = dark ? raw : withLightness(raw, Math.min(42, toHsl(raw)[2]));
  return {
    "--accent-rgb": rgbVar(accent),
    "--accent-fg": readableOn(accent),
    "--accent-soft": `rgb(${rgbVar(mix(dark ? [34, 35, 39] : [251, 250, 248], accent, dark ? 0.22 : 0.14))})`,
    "--r": `${Number(v.radius) / 16}rem`,
    "--texture": v.texture ? "1" : "0",
    "--tile-style": String(v.tileStyle),
  };
}

export const graphite: Theme = {
  weatherStyle: "soft",
  id: "graphite",
  label: "Graphite",
  typeCps: 0,
  switchCoverMs: 170,
  backdrop: ["bd-base", "bd-light", "bd-texture"],
  bootTitle: "Home Assistant",
  sounds: graphiteSounds,
  ambient,
  vars,
  options: [
    { key: "accent", label: "theme.opt.accent", kind: "color", default: "#c8a46a", swatches: ["#c8a46a", "#8fb3d9", "#9fc29a", "#d98f8f", "#b6a3d9", "#e8e6e3"] },
    { key: "radius", label: "theme.opt.radius", kind: "range", default: 12, min: 0, max: 24, step: 2, unit: " px" },
    {
      key: "tileStyle",
      label: "theme.opt.tile_style",
      kind: "choice",
      default: "filled",
      choices: [
        { value: "filled", label: "theme.opt.tile_filled" },
        { value: "outline", label: "theme.opt.tile_outline" },
      ],
    },
    { key: "texture", label: "theme.opt.texture", kind: "bool", default: true },
  ],
};
