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

/**
 * Audio from Wallpaper Engine: 64 bands for the left channel, then 64 for the right. WE's values are
 * small and depend on the system volume, so they are scaled by the sensitivity and, when on, by an
 * automatic boost that follows the recent peak (as in YoRHa Terminal).
 */
const AUDIO_GATE = 0.004;
const raw = new Float32Array(128);
/** Smoothed levels, 0-1: fast attack, slower release. Advanced by `stepAudio` once per frame. */
export const levels = new Float32Array(128);
const audio = { peak: 0, auto: 1, lastIn: 0, lastSignal: 0, lastStep: 0 };
/** Set from the wallpaper properties: sensitivity in percent and the automatic boost. */
export const audioOptions = { gain: 100, auto: true };
export const hasAudio = () => performance.now() - audio.lastSignal < 2000;

/** Values past 0.7 are pressed toward 1 instead of cut off, so loud bands still differ at high gain. */
const softClip = (x: number) => (x <= 0.7 ? x : 0.7 + 0.3 * (1 - Math.exp(-(x - 0.7) / 0.3)));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function onAudio(arr: ArrayLike<number>) {
  const now = performance.now();
  const dt = audio.lastIn ? Math.min(0.5, (now - audio.lastIn) / 1000) : 0.033;
  audio.lastIn = now;
  let max = 0;
  for (let i = 0; i < 128; i++) max = Math.max(max, arr[i] || 0);
  audio.peak = Math.max(max, audio.peak * Math.pow(0.5, dt / 5));
  const want = audioOptions.auto && audio.peak > AUDIO_GATE ? clamp(0.7 / audio.peak, 1, 12) : 1;
  // Drop the boost quickly when it gets louder, raise it slowly when it gets quieter.
  audio.auto += (want - audio.auto) * Math.min(1, dt * (want < audio.auto ? 8 : 0.6));
  const g = (clamp(audioOptions.gain || 100, 10, 1000) / 100) * audio.auto;
  for (let i = 0; i < 128; i++) raw[i] = softClip(Math.max(0, arr[i] || 0) * g);
  if (max > AUDIO_GATE && max * g > 0.015) audio.lastSignal = now;
}

/** Moves the smoothed levels toward the latest audio; call once per animation frame (several callers are fine). */
export function stepAudio(now = performance.now()) {
  const dt = audio.lastStep ? Math.min(0.1, (now - audio.lastStep) / 1000) : 1 / 60;
  if (dt <= 0) return;
  audio.lastStep = now;
  const up = 1 - Math.pow(0.5, dt * 60);
  const down = 1 - Math.pow(0.88, dt * 60);
  // No audio for a moment (WE stopped sending it): fall back to silence instead of freezing.
  const stale = now - audio.lastIn > 300;
  for (let i = 0; i < 128; i++) {
    const r = stale ? 0 : raw[i];
    levels[i] += (r - levels[i]) * (r > levels[i] ? up : down);
  }
}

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
  w.wallpaperRegisterAudioListener?.((arr: number[]) => onAudio(arr));
}

/** Outside Wallpaper Engine (browser preview): a pretend track and a gentle spectrum. */
function fakeMedia() {
  const t0 = performance.now();
  media.value = { enabled: true, title: "Weightless Signal", artist: "Demo Artist", album: "Preview", thumb: "", playing: true, paused: false, pos: 42, dur: 214, at: t0 };
  // A quiet pretend signal, sent through the same gain as real audio so the sensitivity shows here too.
  const arr = new Float32Array(128);
  setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    for (let ch = 0; ch < 2; ch++)
      for (let i = 0; i < 64; i++) {
        const f = i / 64;
        const beat = Math.pow(Math.max(0, Math.sin(t * 3.1)), 8) * (1 - f) * 0.55;
        arr[ch * 64 + i] = 0.05 * clamp((0.22 + 0.18 * Math.sin(t * 1.7 + i * 0.35 + ch)) * (1 - f * 0.75) + beat + 0.06 * Math.sin(t * 7 + i), 0, 1);
      }
    onAudio(arr);
  }, 33);
}
