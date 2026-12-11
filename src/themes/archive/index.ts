import { archiveSounds } from "./sounds";
// "Archive": warm paper terminal. Look and effects adapted from YoRHa Terminal
// (https://github.com/CalebFrums/yorha-terminal, MIT, (c) 2026 CalebFrums) - see THIRD_PARTY_NOTICES.md.
import type { Theme } from "..";
import { activeValues, type ThemeValues } from "../values";
import { contrast, fromHsl, parseHex, rgbVar, toHex, withLightness, toHsl } from "../color";
import "./archive.css";

function grainTexture(): string {
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const g = c.getContext("2d")!;
  const img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return `url(${c.toDataURL()})`;
}

function ambient(backdrop: HTMLElement): () => void {
  const grain = backdrop.querySelector<HTMLElement>(".bd-grain");
  if (grain) grain.style.backgroundImage = grainTexture();
  const layer = backdrop.querySelector<HTMLElement>(".bd-glitch")!;
  let timer: ReturnType<typeof setTimeout>;
  let clear: ReturnType<typeof setTimeout>;

  const glitch = () => {
    schedule();
    if (document.hidden || activeValues.value.glitch === false) return;
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const s = document.createElement("div");
      s.className = "slice " + (Math.random() < 0.6 ? "inv" : "shift");
      s.style.top = (Math.random() * 95).toFixed(2) + "%";
      s.style.height = (0.3 + Math.random() * 3.5).toFixed(2) + "vh";
      layer.appendChild(s);
    }
    document.body.classList.add("glitching");
    clear = setTimeout(() => {
      layer.textContent = "";
      document.body.classList.remove("glitching");
    }, 120 + Math.random() * 220);
  };
  const schedule = () => (timer = setTimeout(glitch, 18000 + Math.random() * 42000));
  schedule();

  return () => {
    clearTimeout(timer);
    clearTimeout(clear);
    layer.textContent = "";
    document.body.classList.remove("glitching");
  };
}

/** Paper tone and accent; at night the paper colour becomes the ink. Grain and scanline strength. */
function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const paper = parseHex(v.paper) ?? [218, 212, 187];
  const accent = parseHex(v.accent) ?? [185, 83, 59];
  const l = toHsl(paper)[2];
  const out: Record<string, string> = {
    "--grain-k": String(Number(v.grain) / 100),
    "--shade": `rgba(0, 0, 0, ${((dark ? 0.12 : 0.035) * Number(v.scanlines)) / 100})`,
  };
  if (dark) {
    out["--ink-rgb"] = rgbVar(paper);
    out["--dust-rgb"] = rgbVar(paper);
    out["--accent-rgb"] = rgbVar(withLightness(accent, Math.max(60, toHsl(accent)[2])));
  } else {
    out["--paper-rgb"] = rgbVar(paper);
    out["--head-rgb"] = rgbVar(withLightness(paper, l - 10));
    out["--bg"] = toHex(withLightness(paper, l - 5));
    out["--hl-text"] = toHex(paper);
    out["--accent-rgb"] = rgbVar(accent);
    // Warnings stay red but always contrast with the paper: deep or pale, whichever reads better on it.
    const deep = fromHsl(6, 65, 34);
    const pale = fromHsl(6, 65, 82);
    out["--warn-rgb"] = rgbVar(contrast(deep, paper) >= contrast(pale, paper) ? deep : pale);
  }
  return out;
}

export const archive: Theme = {
  weatherStyle: "streak",
  id: "archive",
  label: "Archive",
  typeCps: 60,
  switchCoverMs: 360,
  backdrop: ["bd-grid", "bd-band", "bd-glitch", "bd-grain", "bd-lines", "bd-vignette"],
  bootTitle: "HOME ASSISTANT // WALLPAPER",
  sounds: archiveSounds,
  ambient,
  vars,
  options: [
    { key: "accent", label: "theme.opt.accent", kind: "color", default: "#b9533b", swatches: ["#b9533b", "#c08a2e", "#4f7a5a", "#3f6c8f", "#7a4f8f", "#4e4b42"] },
    { key: "paper", label: "theme.opt.paper", kind: "color", default: "#dad4bb", swatches: ["#dad4bb", "#e3dcc8", "#d6d8d6", "#cfd8c8", "#dcd0c4", "#d2d6de"] },
    { key: "grain", label: "theme.opt.grain", kind: "range", default: 100, min: 0, max: 250, step: 10 },
    { key: "scanlines", label: "theme.opt.scanlines", kind: "range", default: 100, min: 0, max: 250, step: 10 },
    { key: "glitch", label: "theme.opt.glitch", kind: "bool", default: true },
  ],
};
