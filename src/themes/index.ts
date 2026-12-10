import type { SoundPack } from "../sound";
import { archive } from "./archive";
import { glass } from "./glass";
import { hacker } from "./hacker";

/**
 * A theme is CSS scoped under `body.theme-<id>` plus this object. Tiles and layout never know
 * which theme is active: they render the same semantic markup and the theme restyles it.
 */
export interface Theme {
  id: string;
  label: string;
  /** Characters per second for typed text (boot lines, view titles); 0 = show at once. */
  typeCps: number;
  /** How long a view switch keeps the old view covered before swapping, in ms (0 = instant). */
  switchCoverMs: number;
  /** Class names of the backdrop layers, back to front; the theme's CSS draws them. */
  backdrop: string[];
  /** Heading of the start-up sequence. */
  bootTitle: string;
  /** Interface sounds; a theme without its own pack uses Archive's. */
  sounds?: SoundPack;
  /** Starts ambient effects (glitches, noise) in the backdrop; returns a cleanup. */
  ambient?(backdrop: HTMLElement): () => void;
}

export const themes: Record<string, Theme> = { archive, glass, hacker };

export function getTheme(id: string): Theme {
  return Object.hasOwn(themes, id) ? themes[id] : archive;
}

export function isDarkNow(variant: string, now = new Date()): boolean {
  if (variant === "dark") return true;
  if (variant === "light") return false;
  const h = now.getHours();
  return h < 7 || h >= 19;
}
