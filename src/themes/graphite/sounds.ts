// Graphite's sounds: soft, short sine taps with a little body, nothing that calls attention to itself.
import type { SoundPack } from "../../sound";
import { bell, noise, tone } from "../../sound/synth";

const tap = (ctx: AudioContext, out: AudioNode, t: number, f: number, a = 0.06, dur = 0.06) => tone(ctx, out, { t, f0: f, dur, a, type: "sine" });

export const graphiteSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      tap(ctx, out, t, 1400, 0.025, 0.03);
    },
    tab(ctx, out, t) {
      tap(ctx, out, t, 880, 0.05, 0.08);
    },
    select(ctx, out, t) {
      tap(ctx, out, t, 660, 0.06, 0.07);
      tap(ctx, out, t + 0.012, 1320, 0.02, 0.05);
    },
    confirm(ctx, out, t) {
      tap(ctx, out, t, 660, 0.05, 0.1);
      tap(ctx, out, t + 0.07, 990, 0.05, 0.14);
    },
    back(ctx, out, t) {
      tone(ctx, out, { t, f0: 880, f1: 620, glide: 0.08, dur: 0.1, a: 0.05, type: "sine" });
    },
    open(ctx, out, t) {
      tone(ctx, out, { t, f0: 520, f1: 780, glide: 0.12, dur: 0.16, a: 0.05, type: "sine" });
      noise(ctx, out, { t, dur: 0.12, a: 0.01, filter: "lowpass", f0: 1800 });
    },
    close(ctx, out, t) {
      tone(ctx, out, { t, f0: 780, f1: 520, glide: 0.1, dur: 0.14, a: 0.045, type: "sine" });
    },
    error(ctx, out, t) {
      tap(ctx, out, t, 330, 0.08, 0.14);
      tap(ctx, out, t + 0.16, 294, 0.08, 0.18);
    },
    key(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.01, a: 0.05, filter: "bandpass", f0: 2200 });
    },
    boot(ctx, out, t) {
      bell(ctx, out, t, 523, 0.05, 1.6);
      bell(ctx, out, t + 0.12, 784, 0.04, 1.6);
      bell(ctx, out, t + 0.24, 1047, 0.03, 1.8);
    },
    bootline(ctx, out, t) {
      tap(ctx, out, t, 1760, 0.02, 0.03);
    },
  },
  trim: { back: 2, boot: 2, bootline: 4, close: 2, confirm: 2, cursor: 2, error: 0, key: 6, open: 2, select: 3, tab: 2 },
};
