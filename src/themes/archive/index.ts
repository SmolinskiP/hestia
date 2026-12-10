import { archiveSounds } from "./sounds";
// "Archive": warm paper terminal. Look and effects adapted from YoRHa Terminal
// (https://github.com/CalebFrums/yorha-terminal, MIT, (c) 2026 CalebFrums) - see THIRD_PARTY_NOTICES.md.
import type { Theme } from "..";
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
    if (document.hidden) return;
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

export const archive: Theme = {
  id: "archive",
  label: "Archive",
  typeCps: 60,
  switchCoverMs: 360,
  backdrop: ["bd-grid", "bd-band", "bd-glitch", "bd-grain", "bd-lines", "bd-vignette"],
  bootTitle: "HOME ASSISTANT // WALLPAPER",
  sounds: archiveSounds,
  ambient,
};
