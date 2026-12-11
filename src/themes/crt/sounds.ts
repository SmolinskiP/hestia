// Retro CRT's sounds: PC-speaker beeps and the click of a mechanical keyboard.
import type { SoundPack } from "../../sound";
import { noise, tone } from "../../sound/synth";

const beep = (ctx: AudioContext, out: AudioNode, t: number, f: number, dur = 0.05, a = 0.035) => tone(ctx, out, { t, f0: f, dur, a, type: "square" });

export const crtSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.008, a: 0.03, filter: "highpass", f0: 3000 });
    },
    tab(ctx, out, t) {
      beep(ctx, out, t, 1200, 0.04);
    },
    select(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.02, a: 0.06, filter: "bandpass", f0: 1800 });
      beep(ctx, out, t + 0.005, 1000, 0.03, 0.02);
    },
    confirm(ctx, out, t) {
      beep(ctx, out, t, 880, 0.06);
      beep(ctx, out, t + 0.08, 1320, 0.08);
    },
    back(ctx, out, t) {
      beep(ctx, out, t, 660, 0.05);
    },
    open(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.18, a: 0.02, filter: "highpass", f0: 6000 });
      beep(ctx, out, t, 1500, 0.03, 0.02);
    },
    close(ctx, out, t) {
      beep(ctx, out, t, 900, 0.03, 0.02);
    },
    error(ctx, out, t) {
      beep(ctx, out, t, 220, 0.18, 0.05);
    },
    key(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.02, a: 0.07, filter: "bandpass", f0: 1500 });
    },
    boot(ctx, out, t) {
      // POST beep, then the whine of the flyback.
      beep(ctx, out, t, 1000, 0.18, 0.05);
      tone(ctx, out, { t: t + 0.25, f0: 15000, dur: 1.2, a: 0.004, type: "sine" });
    },
    bootline(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.015, a: 0.05, filter: "bandpass", f0: 1400 });
    },
  },
  trim: { back: 2, boot: 2, bootline: 4, close: 2, confirm: 2, cursor: 2, error: 0, key: 6, open: 2, select: 3, tab: 2 },
};
