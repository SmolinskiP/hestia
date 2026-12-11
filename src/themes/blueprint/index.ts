// "Blueprint": a technical drawing - white lines on blueprint blue (or blue on white by day), a grid,
// dimension lines with drawing numbers over the panels, hatching for what is on, and a title block.
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import { parseHex, rgbVar, withLightness } from "../color";
import "./blueprint.css";
import { blueprintSounds } from "./sounds";

function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const paper = parseHex(v.paper) ?? [29, 79, 145];
  return {
    "--bp-paper": dark ? `rgb(${rgbVar(paper)})` : "#f4f6f8",
    "--bp-ink-rgb": dark ? "236, 244, 255" : rgbVar(withLightness(paper, 32)),
    "--bp-grid": `${Number(v.grid) / 16}rem`,
    "--notes": v.notes ? "1" : "0",
  };
}

export const blueprint: Theme = {
  id: "blueprint",
  label: "Blueprint",
  typeCps: 90,
  switchCoverMs: 280,
  backdrop: ["bd-paper", "bd-grid", "bd-frame", "bd-block"],
  bootTitle: "DWG HA-01 · HOME ASSISTANT",
  sounds: blueprintSounds,
  vars,
  weatherStyle: "cross",
  options: [
    { key: "paper", label: "theme.opt.paper", kind: "color", default: "#1d4f91", swatches: ["#1d4f91", "#0f2a4f", "#0b6a8a", "#2b3a55", "#3a2f6b"] },
    { key: "grid", label: "theme.opt.grid", kind: "range", default: 24, min: 12, max: 48, step: 4, unit: " px" },
    { key: "notes", label: "theme.opt.notes", kind: "bool", default: true },
  ],
};
