// "Cyber": neon on a night city grid - two glowing colours, cut corners, glitches.
import type { Theme } from "..";
import { activeValues, type ThemeValues } from "../values";
import { parseHex, readableOn, rgbVar, withLightness } from "../color";
import "./cyber.css";
import { cyberSounds } from "./sounds";

/** Now and then a split-second RGB tear across the screen (off in the settings or with effects off). */
function ambient(backdrop: HTMLElement): () => void {
  const layer = backdrop.querySelector<HTMLElement>(".bd-tear")!;
  let timer: ReturnType<typeof setTimeout>;
  let clear: ReturnType<typeof setTimeout>;
  const tear = () => {
    schedule();
    if (document.hidden || activeValues.value.glitch === false) return;
    for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
      const s = document.createElement("div");
      s.className = "tear";
      s.style.top = (Math.random() * 96).toFixed(2) + "%";
      s.style.height = (0.4 + Math.random() * 2.6).toFixed(2) + "vh";
      s.style.setProperty("--dx", ((Math.random() - 0.5) * 3).toFixed(2) + "vw");
      layer.appendChild(s);
    }
    document.body.classList.add("tearing");
    clear = setTimeout(() => {
      layer.textContent = "";
      document.body.classList.remove("tearing");
    }, 90 + Math.random() * 160);
  };
  const schedule = () => (timer = setTimeout(tear, 9000 + Math.random() * 24000));
  schedule();
  return () => {
    clearTimeout(timer);
    clearTimeout(clear);
    layer.textContent = "";
    document.body.classList.remove("tearing");
  };
}

/** Two neon colours (by day printed darker), glow strength, grid speed and scanlines. */
function vars(v: ThemeValues, dark: boolean): Record<string, string> {
  const c1 = parseHex(v.primary) ?? [255, 43, 214];
  const c2 = parseHex(v.secondary) ?? [34, 243, 255];
  const day = (c: [number, number, number]) => (dark ? c : withLightness(c, 40));
  const speed = Number(v.gridSpeed);
  return {
    "--c1-rgb": rgbVar(day(c1)),
    "--c2-rgb": rgbVar(day(c2)),
    "--c1-fg": readableOn(day(c1)),
    "--glow-k": String(Number(v.glow) / 100),
    "--grid-s": speed > 0 ? `${(6 * 100) / speed}s` : "0s",
    "--grid-run": speed > 0 ? "running" : "paused",
    "--scan-k": v.scanlines ? "1" : "0",
  };
}

export const cyber: Theme = {
  weatherStyle: "streak",
  id: "cyber",
  label: "Cyber",
  typeCps: 140,
  switchCoverMs: 240,
  backdrop: ["bd-sky", "bd-sun", "bd-floor", "bd-haze", "bd-tear", "bd-lines", "bd-vignette"],
  bootTitle: "> NEURAL LINK :: HOME ASSISTANT",
  sounds: cyberSounds,
  ambient,
  vars,
  options: [
    { key: "primary", label: "theme.opt.primary", kind: "color", default: "#ff2bd6", swatches: ["#ff2bd6", "#ff3b3b", "#ffe600", "#ff8a00", "#9d4dff", "#00ff9c"] },
    { key: "secondary", label: "theme.opt.secondary", kind: "color", default: "#22f3ff", swatches: ["#22f3ff", "#00ff9c", "#ffe600", "#ff2bd6", "#5b7cff", "#ffffff"] },
    { key: "glow", label: "theme.opt.glow", kind: "range", default: 100, min: 0, max: 200, step: 10 },
    { key: "gridSpeed", label: "theme.opt.grid_speed", kind: "range", default: 100, min: 0, max: 300, step: 10 },
    { key: "glitch", label: "theme.opt.glitch", kind: "bool", default: true },
    { key: "scanlines", label: "theme.opt.scanlines", kind: "bool", default: true },
    { key: "typeSpeed", label: "theme.opt.type_speed", kind: "range", default: 100, min: 25, max: 400, step: 25 },
  ],
};
