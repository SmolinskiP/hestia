import { signal } from "@preact/signals";

export interface WallpaperProps {
  haurl: string;
  hatoken: string;
  readonly: boolean;
  /** Hides the edit button on this PC (the board can still be edited elsewhere). */
  lockedit: boolean;
  board: string;
  soundfolder: string;
  anchor: "full" | "left" | "center" | "right";
  width: number;
  /** Gap above the board, % of the screen height. */
  top: number;
  /** Height of the Windows taskbar in px: nothing important is drawn under it. */
  taskbar: number;
  scale: number;
  language: string;
  /** Audio sensitivity in percent, for the music visualizer. */
  audiogain: number;
  /** Raise quiet audio automatically (on top of the sensitivity). */
  audioauto: boolean;
  glasssist: "off" | "animation" | "text";
  glasssistport: string;
}

const defaults: WallpaperProps = {
  haurl: "",
  hatoken: "",
  readonly: false,
  lockedit: false,
  board: "",
  soundfolder: "",
  anchor: "full",
  width: 55,
  top: 2,
  taskbar: 48,
  scale: 100,
  language: "auto",
  audiogain: 100,
  audioauto: true,
  glasssist: "off",
  glasssistport: "8765",
};

declare global {
  interface Window {
    wallpaperPropertyListener?: {
      applyUserProperties?: (p: Record<string, { value: unknown }>) => void;
      setPaused?: (paused: boolean) => void;
      userDirectoryFilesAddedOrChanged?: (property: string, files: string[]) => void;
      userDirectoryFilesRemoved?: (property: string, files: string[]) => void;
    };
    /** Set by dev.local.js in development builds only. */
    HAW_DEV?: Partial<WallpaperProps>;
  }
}

const devPreset = import.meta.env.DEV ? window.HAW_DEV : undefined;

export const props = signal<WallpaperProps>({ ...defaults, ...devPreset });
/** True once Wallpaper Engine (or the fallback timer outside it) delivered the properties. */
export const propsReady = signal(false);
export const wallpaperPaused = signal(false);
/** Files in the Sound folder, as Wallpaper Engine reports them (local paths). */
export const soundFiles = signal<string[]>([]);

const normPath = (p: string) => p.replace(/\\/g, "/").toLowerCase();

export function listenToWallpaperEngine() {
  window.wallpaperPropertyListener = {
    setPaused(paused) {
      wallpaperPaused.value = paused;
    },
    applyUserProperties(p) {
      const next: Record<string, unknown> = { ...props.value };
      if (p.soundfolder) {
        // Files arrive through the directory events; a new folder drops the old one's files.
        const folder = String(p.soundfolder.value ?? "").trim();
        const prefix = normPath(folder).replace(/\/+$/, "") + "/";
        soundFiles.value = folder ? soundFiles.value.filter(f => normPath(f).startsWith(prefix)) : [];
      }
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
    userDirectoryFilesAddedOrChanged(property, files) {
      if (property !== "soundfolder" || !Array.isArray(files)) return;
      const seen = new Set(soundFiles.value.map(normPath));
      soundFiles.value = [...soundFiles.value, ...files.filter(f => !seen.has(normPath(f)))];
    },
    userDirectoryFilesRemoved(property, files) {
      if (property !== "soundfolder" || !Array.isArray(files)) return;
      const gone = new Set(files.map(normPath));
      soundFiles.value = soundFiles.value.filter(f => !gone.has(normPath(f)));
    },
  };
  // In a normal browser no properties ever arrive. Inside WE (its APIs exist before our script runs)
  // wait much longer, so a slow start does not flash demo mode before the real settings.
  const inWE = typeof (window as unknown as Record<string, unknown>).wallpaperRegisterAudioListener === "function";
  setTimeout(() => (propsReady.value = true), inWE ? 5000 : 400);
}
