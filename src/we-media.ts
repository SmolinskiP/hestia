// What is playing on this PC, from Wallpaper Engine's media integration (read-only: WE lets a wallpaper
// see the media, never control it), and the audio spectrum for the visualizer.
// Adapted from YoRHa Terminal's media panel (MIT, (c) 2026 CalebFrums, see THIRD_PARTY_NOTICES.md).
import { signal } from "@preact/signals";

export interface MediaState {
  /** WE reports whether its media integration is on (Settings > General > Media integration). */
  enabled: boolean | null;
  title: string;
  artist: string;
  album: string;
  thumb: string;
  playing: boolean;
  paused: boolean;
  /** Position at `at` (performance.now ms) and duration, seconds. */
  pos: number;
  dur: number;
  at: number;
}

export const media = signal<MediaState>({ enabled: null, title: "", artist: "", album: "", thumb: "", playing: false, paused: false, pos: 0, dur: 0, at: 0 });

/** 64 bands, 0-1, averaged over both channels; read by the visualizer each frame. */
export const spectrum = new Float32Array(64);
let lastAudio = 0;
export const hasAudio = () => performance.now() - lastAudio < 2000;

/** Current position in seconds, moving on while playing. */
export function mediaPosition(m: MediaState, now = performance.now()): number {
  const p = m.playing && m.at ? m.pos + (now - m.at) / 1000 : m.pos;
  return m.dur ? Math.min(p, m.dur) : p;
}

type Fn = (cb: (e: any) => void) => void;
type WeWindow = Record<string, Fn | undefined> & { wallpaperMediaIntegration?: Record<string, any> };
const we = () => window as unknown as WeWindow;

function playback(name: string, fallback: number): number {
  const mi = we().wallpaperMediaIntegration;
  return mi?.["PLAYBACK_" + name] ?? mi?.playback?.[name] ?? fallback;
}

function patch(p: Partial<MediaState>) {
  media.value = { ...media.value, ...p };
}

let started = false;

export function listenToMedia() {
  if (started) return;
  started = true;
  const w = we();
  const has = typeof w.wallpaperRegisterMediaPropertiesListener === "function";
  if (!has) {
    if (!("wallpaperRegisterAudioListener" in w)) fakeMedia();
    return;
  }
  w.wallpaperRegisterMediaStatusListener?.(e => patch({ enabled: !!e?.enabled }));
  w.wallpaperRegisterMediaPropertiesListener!(e =>
    patch({ title: e?.title || "", artist: e?.artist || e?.albumArtist || "", album: e?.albumTitle || "", ...(e?.title ? {} : { thumb: "" }) }),
  );
  w.wallpaperRegisterMediaThumbnailListener?.(e => patch({ thumb: e?.thumbnail || "" }));
  w.wallpaperRegisterMediaPlaybackListener?.(e => {
    const m = media.value;
    const state = e ? e.state : -1;
    patch({ pos: mediaPosition(m), at: performance.now(), playing: state === playback("PLAYING", 1), paused: state === playback("PAUSED", 2) });
  });
  w.wallpaperRegisterMediaTimelineListener?.(e => patch({ pos: e?.position || 0, dur: e?.duration || 0, at: performance.now() }));
  w.wallpaperRegisterAudioListener?.((arr: number[]) => {
    lastAudio = performance.now();
    for (let i = 0; i < 64; i++) spectrum[i] = Math.min(1, ((arr[i] || 0) + (arr[i + 64] || 0)) / 2);
  });
}

/** Outside Wallpaper Engine (browser preview): a pretend track and a gentle spectrum. */
function fakeMedia() {
  const t0 = performance.now();
  media.value = { enabled: true, title: "Weightless Signal", artist: "Demo Artist", album: "Preview", thumb: "", playing: true, paused: false, pos: 42, dur: 214, at: t0 };
  setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    lastAudio = performance.now();
    for (let i = 0; i < 64; i++) {
      const f = i / 64;
      const beat = Math.pow(Math.max(0, Math.sin(t * 3.1)), 8) * (1 - f) * 0.55;
      spectrum[i] = Math.max(0, (0.22 + 0.18 * Math.sin(t * 1.7 + i * 0.35)) * (1 - f * 0.75) + beat + 0.05 * Math.sin(t * 7 + i));
    }
  }, 33);
}
