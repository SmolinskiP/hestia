// "E-ink": an electronic-paper display - black ink on grey-white paper, no glow, no motion; a view
// change does a full refresh (the screen flashes black and back), and weather is a still stipple.
import type { Theme } from "..";
import type { ThemeValues } from "../values";
import "./eink.css";
import { einkSounds } from "./sounds";

const PAPERS: Record<string, [string, string]> = {
  warm: ["#ebe7dc", "#1b1a17"],
  grey: ["#e3e3e0", "#151515"],
  white: ["#f6f6f3", "#111111"],
};

function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const [paper, ink] = PAPERS[String(v.paper)] ?? PAPERS.warm;
  return {
    "--paper": dark ? "#1a1a19" : paper,
    "--ink": dark ? "#d9d7d0" : ink,
    "--stroke": `${Number(v.stroke)}px`,
    "--flash": v.flash ? "1" : "0",
  };
}

export const eink: Theme = {
  id: "eink",
  label: "E-ink",
  typeCps: 0,
  switchCoverMs: 300,
  backdrop: ["bd-paper", "bd-ghost"],
  bootTitle: "Home Assistant",
  sounds: einkSounds,
  vars,
  weatherStyle: "ink",
  options: [
    {
      key: "paper",
      label: "theme.opt.paper",
      kind: "choice",
      default: "warm",
      choices: [
        { value: "warm", label: "theme.opt.paper_warm" },
        { value: "grey", label: "theme.opt.paper_grey" },
        { value: "white", label: "theme.opt.paper_white" },
      ],
    },
    { key: "stroke", label: "theme.opt.stroke", kind: "range", default: 2, min: 1, max: 4, step: 1, unit: " px" },
    { key: "flash", label: "theme.opt.refresh_flash", kind: "bool", default: true },
  ],
};
