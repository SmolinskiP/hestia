import { signal } from "@preact/signals";

export interface WallpaperProps {
  haurl: string;
  hatoken: string;
  readonly: boolean;
  board: string;
  theme: string;
  variant: "auto" | "light" | "dark";
  effects: boolean;
  boot: boolean;
  anchor: "left" | "center" | "right";
  width: number;
  scale: number;
  language: string;
}

const defaults: WallpaperProps = {
  haurl: "",
  hatoken: "",
  readonly: false,
  board: "",
  theme: "archive",
  variant: "auto",
  effects: true,
  boot: true,
  anchor: "right",
  width: 55,
  scale: 100,
  language: "auto",
};

declare global {
  interface Window {
    wallpaperPropertyListener?: { applyUserProperties?: (p: Record<string, { value: unknown }>) => void };
    /** Set by dev.local.js in development builds only. */
    HAW_DEV?: Partial<WallpaperProps>;
  }
}

const devPreset = import.meta.env.DEV ? window.HAW_DEV : undefined;

export const props = signal<WallpaperProps>({ ...defaults, ...devPreset });
/** True once Wallpaper Engine (or the fallback timer outside it) delivered the properties. */
export const propsReady = signal(false);

export function listenToWallpaperEngine() {
  window.wallpaperPropertyListener = {
    applyUserProperties(p) {
      const next: Record<string, unknown> = { ...props.value };
      for (const [k, v] of Object.entries(p)) {
        if (!(k in defaults)) continue;
        let value = v.value;
        if (typeof value === "string") value = value.trim();
        // An empty property must not wipe a value the dev file provided.
        if (value === "" && devPreset && (devPreset as Record<string, unknown>)[k]) continue;
        next[k] = value;
      }
      props.value = next as unknown as WallpaperProps;
      propsReady.value = true;
    },
  };
  // In a normal browser no properties ever arrive. Inside WE (its APIs exist before our script runs)
  // wait much longer, so a slow start does not flash demo mode before the real settings.
  const inWE = typeof (window as unknown as Record<string, unknown>).wallpaperRegisterAudioListener === "function";
  setTimeout(() => (propsReady.value = true), inWE ? 5000 : 400);
}
