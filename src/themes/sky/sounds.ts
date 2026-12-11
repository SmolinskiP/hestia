// Weather's sounds: airy, rounded chimes, like small drops on glass.
import type { SoundPack } from "../../sound";
import { bell, noise, tone } from "../../sound/synth";

const drop = (ctx: AudioContext, out: AudioNode, t: number, f: number, a = 0.05) => tone(ctx, out, { t, f0: f * 1.25, f1: f, glide: 0.04, dur: 0.09, a, type: "sine" });

export const skySounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      drop(ctx, out, t, 1600, 0.02);
    },
    tab(ctx, out, t) {
      drop(ctx, out, t, 1000, 0.045);
    },
    select(ctx, out, t) {
      drop(ctx, out, t, 880, 0.05);
      drop(ctx, out, t + 0.03, 1320, 0.02);
    },
    confirm(ctx, out, t) {
      drop(ctx, out, t, 784, 0.045);
      drop(ctx, out, t + 0.08, 1175, 0.045);
    },
    back(ctx, out, t) {
      tone(ctx, out, { t, f0: 1000, f1: 700, glide: 0.08, dur: 0.1, a: 0.04, type: "sine" });
    },
    open(ctx, out, t) {
      tone(ctx, out, { t, f0: 560, f1: 940, glide: 0.14, dur: 0.18, a: 0.045, type: "sine" });
      noise(ctx, out, { t, dur: 0.16, a: 0.008, filter: "bandpass", f0: 3000 });
    },
    close(ctx, out, t) {
      tone(ctx, out, { t, f0: 940, f1: 560, glide: 0.12, dur: 0.15, a: 0.04, type: "sine" });
    },
    error(ctx, out, t) {
      drop(ctx, out, t, 392, 0.07);
      drop(ctx, out, t + 0.16, 330, 0.07);
    },
    key(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.012, a: 0.04, filter: "bandpass", f0: 2600 });
    },
    boot(ctx, out, t) {
      bell(ctx, out, t, 659, 0.04, 1.8);
      bell(ctx, out, t + 0.15, 988, 0.035, 1.8);
      bell(ctx, out, t + 0.3, 1319, 0.025, 2);
    },
    bootline(ctx, out, t) {
      drop(ctx, out, t, 2100, 0.015);
    },
  },
  trim: { back: 2, boot: 2, bootline: 4, close: 2, confirm: 2, cursor: 2, error: 0, key: 6, open: 2, select: 3, tab: 2 },
};
