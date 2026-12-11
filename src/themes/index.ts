import type { MsgKey } from "../i18n";
import type { SoundPack } from "../sound";
import { parseHex } from "./color";
import { archive } from "./archive";
import { cyber } from "./cyber";
import { glass } from "./glass";
import { graphite } from "./graphite";
import { onyx } from "./onyx";
import { sky } from "./sky";
import { crt } from "./crt";
import { eink } from "./eink";
import { blueprint } from "./blueprint";
import { hacker } from "./hacker";

/** One setting a theme offers (shown in the settings panel under the theme picker). */
export interface ThemeOption {
  key: string;
  label: MsgKey;
  kind: "color" | "range" | "bool" | "choice";
  default: string | number | boolean;
  /** color: ready-made colours. */
  swatches?: string[];
  /** range: bounds and step; shown as a percent unless `unit` says otherwise. */
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** choice: values and their labels. */
  choices?: { value: string; label: MsgKey }[];
}

import type { Wx } from "../weather";
import type { WeatherLevel, WeatherStyle } from "../weather/layer";
export type { ThemeValues } from "./values";
import type { ThemeValues } from "./values";
export { activeValues } from "./values";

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
  /** Starts ambient effects (glitches, noise) in the backdrop; returns a cleanup. Options in `activeValues`. */
  ambient?(backdrop: HTMLElement): () => void;
  /** Settings of this theme alone (colours, effect strength), saved per theme. */
  options?: ThemeOption[];
  /** CSS variables set on <body> from the option values, for the light or dark variant. */
  vars?(v: ThemeValues, dark: boolean, wx: Wx | null): Record<string, string>;
  /** How rain, snow and fog are drawn over this theme (colour from `--wx-rgb`, else `--fg-rgb`). */
  weatherStyle?: WeatherStyle;
  /** Starting strength of the weather effects; every theme gets the option. */
  weatherDefault?: WeatherLevel;
}

/** A saved value checked against its option; anything invalid falls back to the default. */
function validValue(o: ThemeOption, v: unknown): string | number | boolean {
  switch (o.kind) {
    case "color":
      return parseHex(v) ? String(v) : o.default;
    case "bool":
      return typeof v === "boolean" ? v : o.default;
    case "choice":
      return o.choices?.some(c => c.value === v) ? (v as string) : o.default;
    case "range": {
      const n = typeof v === "number" && Number.isFinite(v) ? v : Number(o.default);
      return Math.min(o.max ?? n, Math.max(o.min ?? n, n));
    }
  }
}

/** The theme's option values: saved ones where valid, defaults for the rest. */
export function themeValues(theme: Theme, saved: Record<string, unknown> | undefined): ThemeValues {
  const out: ThemeValues = {};
  for (const o of theme.options ?? []) out[o.key] = validValue(o, saved?.[o.key]);
  return out;
}



export const themes: Record<string, Theme> = { archive, glass, graphite, onyx, sky, hacker, cyber, crt, eink, blueprint };

// Every theme reacts to the weather, each in its own style; how strongly is one of its options.
for (const th of Object.values(themes)) {
  if (th.options?.some(o => o.key === "weather")) continue;
  th.options = [
    ...(th.options ?? []),
    {
      key: "weather",
      label: "theme.opt.weather",
      kind: "choice",
      default: th.weatherDefault ?? "subtle",
      choices: [
        { value: "off", label: "theme.opt.wx_off" },
        { value: "subtle", label: "theme.opt.wx_subtle" },
        { value: "full", label: "theme.opt.wx_full" },
      ],
    },
  ];
}

export function getTheme(id: string): Theme {
  return Object.hasOwn(themes, id) ? themes[id] : archive;
}

/** "auto" follows the sun when HA knows it (sun.sun), else the clock. */
export function isDarkNow(variant: string, now = new Date(), sunUp?: boolean): boolean {
  if (variant === "dark") return true;
  if (variant === "light") return false;
  if (sunUp !== undefined) return !sunUp;
  const h = now.getHours();
  return h < 7 || h >= 19;
}
