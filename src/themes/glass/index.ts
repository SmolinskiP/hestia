// "Glass": frosted panels over a soft colour field, rounded and quiet.
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import { parseHex, readableOn, rgbVar, withLightness, type RGB } from "../color";
import "./glass.css";

/** Accent, the three colour clouds behind the glass (deepened at night), blur and how frosted the glass is. */
function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const accent = parseHex(v.accent) ?? [10, 132, 255];
  const blob = (k: string, d: RGB) => {
    const c = parseHex(v[k]) ?? d;
    return `rgb(${rgbVar(dark ? withLightness(c, 32) : c)})`;
  };
  const frost = Number(v.frost) / 100;
  const a = (x: number) => Math.min(0.97, x * frost).toFixed(3);
  return {
    "--accent": `rgb(${rgbVar(accent)})`,
    "--accent-fg": readableOn(accent),
    "--blob-a": blob("blobA", [142, 197, 255]),
    "--blob-b": blob("blobB", [255, 179, 209]),
    "--blob-c": blob("blobC", [184, 242, 216]),
    "--blur-k": String(Number(v.blur) / 100),
    "--glass": dark ? `rgba(30, 32, 44, ${a(0.48)})` : `rgba(255, 255, 255, ${a(0.52)})`,
    "--glass-strong": dark ? `rgba(36, 38, 52, ${a(0.82)})` : `rgba(255, 255, 255, ${a(0.78)})`,
  };
}

const CLOUDS = ["#8ec5ff", "#ffb3d1", "#b8f2d8", "#ffd59e", "#c7b8ff", "#9ee7ff", "#ffadad"];

export const glass: Theme = {
  weatherStyle: "soft",
  id: "glass",
  label: "Glass",
  typeCps: 0,
  switchCoverMs: 160,
  backdrop: ["bd-field", "bd-blob-a", "bd-blob-b", "bd-blob-c", "bd-veil"],
  bootTitle: "Home Assistant",
  vars,
  options: [
    { key: "accent", label: "theme.opt.accent", kind: "color", default: "#0a84ff", swatches: ["#0a84ff", "#30d158", "#ff9f0a", "#ff375f", "#bf5af2", "#64d2ff"] },
    { key: "blobA", label: "theme.opt.cloud_1", kind: "color", default: "#8ec5ff", swatches: CLOUDS },
    { key: "blobB", label: "theme.opt.cloud_2", kind: "color", default: "#ffb3d1", swatches: CLOUDS },
    { key: "blobC", label: "theme.opt.cloud_3", kind: "color", default: "#b8f2d8", swatches: CLOUDS },
    { key: "blur", label: "theme.opt.blur", kind: "range", default: 100, min: 0, max: 200, step: 10 },
    { key: "frost", label: "theme.opt.frost", kind: "range", default: 100, min: 40, max: 160, step: 10 },
  ],
};
