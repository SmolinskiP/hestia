// The weather outside, read from a HA weather entity and sun.sun, reduced to what themes need:
// a kind of sky, how hard it falls, wind, cloud cover and where the sun is.
import { computed, signal } from "@preact/signals";
import { settings } from "../editor/state";
import { entity, entityRegistry, weatherIds } from "../ha/store";

export type WxKind = "clear" | "partly" | "cloudy" | "fog" | "rain" | "pour" | "snow" | "sleet" | "hail" | "storm" | "wind";

export interface Wx {
  kind: WxKind;
  /** HA's own condition, e.g. "lightning-rainy". */
  condition: string;
  /** Lightning flashes (storms). */
  lightning: boolean;
  /** 0-1: how much falls (0 for dry skies). */
  precip: number;
  /** 0-1 */
  clouds: number;
  /** km/h */
  wind: number;
  /** Degrees above the horizon; negative at night. */
  elevation: number;
  /** Degrees, 90 = east, 270 = west. */
  azimuth: number;
  night: boolean;
  temperature?: number;
}

const KINDS: Record<string, { kind: WxKind; precip: number; clouds: number; lightning?: boolean }> = {
  sunny: { kind: "clear", precip: 0, clouds: 0.05 },
  "clear-night": { kind: "clear", precip: 0, clouds: 0.05 },
  partlycloudy: { kind: "partly", precip: 0, clouds: 0.45 },
  cloudy: { kind: "cloudy", precip: 0, clouds: 0.9 },
  fog: { kind: "fog", precip: 0, clouds: 0.8 },
  rainy: { kind: "rain", precip: 0.5, clouds: 0.9 },
  pouring: { kind: "pour", precip: 1, clouds: 1 },
  snowy: { kind: "snow", precip: 0.6, clouds: 0.9 },
  "snowy-rainy": { kind: "sleet", precip: 0.6, clouds: 0.95 },
  hail: { kind: "hail", precip: 0.7, clouds: 1 },
  lightning: { kind: "storm", precip: 0, clouds: 1, lightning: true },
  "lightning-rainy": { kind: "storm", precip: 0.8, clouds: 1, lightning: true },
  windy: { kind: "wind", precip: 0, clouds: 0.3 },
  "windy-variant": { kind: "wind", precip: 0, clouds: 0.7 },
  exceptional: { kind: "cloudy", precip: 0, clouds: 0.9 },
};

export function readWeather(w: { state: string; attributes: Record<string, unknown> } | undefined, sun: { state: string; attributes: Record<string, unknown> } | undefined): Wx | null {
  if (!w || !KINDS[w.state]) return null;
  const k = KINDS[w.state];
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  const cover = num(w.attributes.cloud_coverage);
  const sunKnown = sun?.state === "above_horizon" || sun?.state === "below_horizon";
  const hour = new Date().getHours();
  const elevation = (sunKnown ? num(sun?.attributes.elevation) : undefined) ?? (sunKnown ? (sun!.state === "above_horizon" ? 30 : -20) : hour >= 7 && hour < 19 ? 30 : -20);
  // Wind in km/h whatever the entity reports (m/s, mph, kn).
  const unit = String(w.attributes.wind_speed_unit ?? "km/h");
  const factor = unit === "m/s" ? 3.6 : unit === "mph" ? 1.609 : unit === "kn" ? 1.852 : 1;
  return {
    kind: k.kind,
    condition: w.state,
    lightning: !!k.lightning,
    precip: k.precip,
    // Whatever the reported cover, rain, snow and storms come from a closed sky.
    clouds: Math.max(cover !== undefined ? Math.min(1, Math.max(0, cover / 100)) : k.clouds, k.precip > 0 || k.lightning ? 0.85 : 0),
    wind: (num(w.attributes.wind_speed) ?? 0) * factor,
    elevation,
    azimuth: (sunKnown ? num(sun?.attributes.azimuth) : undefined) ?? 180,
    night: w.state === "clear-night" || (sunKnown ? sun!.state === "below_horizon" : elevation < 0),
    temperature: num(w.attributes.temperature),
  };
}

/** The weather entity in use: the one chosen in the settings, else the first one HA has. */
export const weatherEntityId = computed(() => {
  const chosen = settings.value.weather;
  if (chosen) return chosen;
  if (weatherIds.value.length) return weatherIds.value[0];
  // None had a state at connect: take the first registered one that has published since.
  const pending = registeredWeather();
  return pending.find(id => entity(id).value) ?? pending[0] ?? "";
});

/** The hour, ticking each minute: without a sun entity day and night come from the clock. */
const hour = signal(new Date().getHours());
setInterval(() => (hour.value = new Date().getHours()), 60000);

export const weather = computed<Wx | null>(() => {
  const id = weatherEntityId.value;
  const sun = entity("sun.sun").value;
  if (sun?.state !== "above_horizon" && sun?.state !== "below_horizon") void hour.value;
  return id ? readWeather(entity(id).value, sun) : null;
});

/** Entities the wallpaper subscribes to besides the board's own, so the sky stays current. */
export function weatherEntities(): string[] {
  // While no weather entity has a state, watch every registered candidate to see which publishes.
  if (!settings.value.weather && !weatherIds.value.length) return [...registeredWeather(), "sun.sun"];
  const id = weatherEntityId.value;
  return id ? [id, "sun.sun"] : ["sun.sun"];
}

function registeredWeather(): string[] {
  return entityRegistry.value.filter(e => e.ei.startsWith("weather.")).map(e => e.ei);
}

/** Body classes for theme CSS: `wx-rain`, `wx-night`, `wx-dusk`, `wx-storm`... */
export function weatherClasses(w: Wx | null): string {
  if (!w) return "";
  return ` wx wx-${w.kind}` + (w.night ? " wx-night" : " wx-day") + (Math.abs(w.elevation) < 8 ? " wx-dusk" : "") + (w.lightning ? " wx-lightning" : "") + (w.wind > 35 ? " wx-windy" : "");
}
