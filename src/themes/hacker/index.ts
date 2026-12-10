// "Hacker": green phosphor terminal over falling glyphs.
import type { Theme } from "..";
import "./hacker.css";
import { startRain } from "./rain";
import { hackerSounds } from "./sounds";

function ambient(backdrop: HTMLElement): () => void {
  return startRain(backdrop.querySelector<HTMLElement>(".bd-rain")!);
}

export const hacker: Theme = {
  id: "hacker",
  label: "Hacker",
  typeCps: 110,
  switchCoverMs: 220,
  backdrop: ["bd-void", "bd-rain", "bd-glow", "bd-scan", "bd-lines", "bd-vignette"],
  bootTitle: "root@homeassistant:~# ./wallpaper --connect",
  sounds: hackerSounds,
  ambient,
};
