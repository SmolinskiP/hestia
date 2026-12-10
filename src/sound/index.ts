// Interface sounds. Each sound ("slot") comes from, first found wins:
//   1. the user's own file in the Sound folder property, named after the slot (select.ogg, boot.wav, ...);
//      the names match YoRHa Terminal's, so a folder made for it works here too
//   2. the theme's synthesized pack.
// The engine is ported from YoRHa Terminal's sfx.js (MIT, (c) 2026 CalebFrums, see THIRD_PARTY_NOTICES.md).
import type { Recipe } from "./synth";

export const SLOTS = ["cursor", "select", "confirm", "back", "open", "close", "tab", "error", "key", "boot", "bootline"] as const;
export type Slot = (typeof SLOTS)[number];

export interface SoundPack {
  recipes: Partial<Record<Slot, Recipe>>;
  /** dB added per slot, so the pack's sounds sit at one loudness. */
  trim?: Partial<Record<Slot, number>>;
}

/** Shortest gap between two plays of one sound (ms): a sweep gives ticks, not a buzz. */
const GAP: Partial<Record<Slot, number>> = { cursor: 45, tab: 60, key: 20, bootline: 35 };
const MAX_VOICES = 10;
const AUDIO_EXT = /\.(ogg|oga|opus|wav|mp3|m4a|aac|flac|webm)$/i;

let on = false;
let volume = 0.5;
let pack: SoundPack | undefined;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let voices = 0;
const last: Partial<Record<Slot, number>> = {};
const user: Partial<Record<Slot, { url: string; pool: HTMLAudioElement[] }>> = {};

function context(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

let unlockHooked = false;

export function configureSound(opts: { on: boolean; volume: number; pack?: SoundPack }) {
  // Browsers start audio only after a press; the first one anywhere unlocks it (Wallpaper Engine needs none).
  if (!unlockHooked) {
    unlockHooked = true;
    document.addEventListener("pointerdown", () => on && context(), true);
  }
  on = opts.on;
  volume = Math.max(0, Math.min(1, opts.volume));
  pack = opts.pack;
  if (master) master.gain.value = volume;
  if (on) context();
}

function playFile(u: { url: string; pool: HTMLAudioElement[] }) {
  let el = u.pool.find(a => a.paused || a.ended);
  if (!el) {
    if (u.pool.length >= 3) el = u.pool[0];
    else {
      el = new Audio(u.url);
      el.preload = "auto";
      u.pool.push(el);
    }
  }
  el.volume = volume;
  el.currentTime = 0;
  el.play().catch(() => {});
}

export function play(slot: Slot) {
  if (!on || document.hidden) return;
  const now = performance.now();
  if (now - (last[slot] ?? 0) < (GAP[slot] ?? 70)) return;
  last[slot] = now;
  const file = user[slot];
  if (file) return playFile(file);
  const recipe = pack?.recipes[slot];
  const c = context();
  if (!recipe || !c || c.state !== "running" || !master || voices >= MAX_VOICES) return;
  const out = c.createGain();
  out.gain.value = Math.pow(10, (pack!.trim?.[slot] ?? 0) / 20);
  out.connect(master);
  voices++;
  recipe(c, out, c.currentTime + 0.005);
  setTimeout(() => {
    voices--;
    out.disconnect();
  }, 2100);
}

/** Files from the Sound folder (file URLs); one named after a slot replaces that sound. */
export function setSoundFiles(urls: string[]) {
  const want: Partial<Record<Slot, string>> = {};
  for (const url of urls) {
    const name = url.split(/[\\/]/).pop() ?? "";
    if (!AUDIO_EXT.test(name)) continue;
    let base = name.replace(AUDIO_EXT, "");
    try {
      base = decodeURIComponent(base);
    } catch {}
    base = base.trim().toLowerCase();
    if ((SLOTS as readonly string[]).includes(base) && !want[base as Slot]) want[base as Slot] = url;
  }
  for (const s of SLOTS) {
    if (user[s]?.url === want[s]) continue;
    for (const a of user[s]?.pool ?? []) a.removeAttribute("src");
    if (want[s]) user[s] = { url: want[s]!, pool: [] };
    else delete user[s];
  }
}

/** A local path from Wallpaper Engine as a file:// URL. */
export function fileUrl(p: string): string {
  if (/^(https?|file):/i.test(p)) return p;
  let plain = p;
  if (/%[0-9a-f]{2}/i.test(p)) {
    try {
      plain = decodeURIComponent(p);
    } catch {}
  }
  const norm = plain.replace(/\\/g, "/").replace(/^\/+/, "");
  return "file:///" + encodeURI(norm).replace(/#/g, "%23");
}
