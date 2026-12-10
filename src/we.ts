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

export const props = signal<WallpaperProps>({ ...defaults, ...window.HAW_DEV });
/** True once Wallpaper Engine (or the fallback timer outside it) delivered the properties. */
export const propsReady = signal(false);
export const insideWallpaperEngine = signal(false);

export function listenToWallpaperEngine() {
  window.wallpaperPropertyListener = {
    applyUserProperties(p) {
      insideWallpaperEngine.value = true;
      const next: Record<string, unknown> = { ...props.value };
      for (const [k, v] of Object.entries(p)) {
        if (!(k in defaults)) continue;
        let value = v.value;
        if (typeof value === "string") value = value.trim();
        // An empty property must not wipe a value the dev file provided.
        if (value === "" && window.HAW_DEV && (window.HAW_DEV as Record<string, unknown>)[k]) continue;
        next[k] = value;
      }
      props.value = next as unknown as WallpaperProps;
      propsReady.value = true;
    },
  };
  // In a normal browser no properties ever arrive.
  setTimeout(() => (propsReady.value = true), 400);
}
