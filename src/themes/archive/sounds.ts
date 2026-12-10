// Archive's sounds: the original synthesized set of YoRHa Terminal's sfx.js (MIT, (c) 2026 CalebFrums).
import type { SoundPack } from "../../sound";
import { bell, noise, tone } from "../../sound/synth";

export const archiveSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      tone(ctx, out, { t, f0: 2093, f1: 1568, glide: 0.03, dur: 0.07, a: 0.11 });
      noise(ctx, out, { t, dur: 0.02, a: 0.05, filter: "highpass", f0: 5000 });
    },
    tab(ctx, out, t) {
      tone(ctx, out, { t, f0: 1568, dur: 0.05, a: 0.1 });
      tone(ctx, out, { t: t + 0.045, f0: 2093, dur: 0.07, a: 0.1 });
    },
    select(ctx, out, t) {
      tone(ctx, out, { t, f0: 1175, f1: 1760, glide: 0.04, dur: 0.09, a: 0.13 });
      bell(ctx, out, t + 0.05, 1760, 0.08, 0.35);
    },
    confirm(ctx, out, t) {
      [1319, 1661, 1976].forEach((f, i) => bell(ctx, out, t + i * 0.035, f, 0.08, 0.7));
      noise(ctx, out, { t, dur: 0.5, a: 0.025, f0: 6000, f1: 9000, q: 0.8 });
    },
    back(ctx, out, t) {
      tone(ctx, out, { t, f0: 1568, f1: 880, glide: 0.09, dur: 0.14, a: 0.12 });
    },
    open(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.6, a: 0.05, f0: 500, f1: 5000, q: 1.6, peak: 0.3 });
      tone(ctx, out, { t: t + 0.32, f0: 1319, dur: 0.5, a: 0.06 });
      tone(ctx, out, { t: t + 0.32, f0: 1976, dur: 0.4, a: 0.03 });
    },
    close(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.5, a: 0.05, f0: 4000, f1: 500, q: 1.6, peak: 0.2 });
      tone(ctx, out, { t: t + 0.25, f0: 988, dur: 0.4, a: 0.05 });
    },
    error(ctx, out, t) {
      tone(ctx, out, { t, f0: 233, dur: 0.09, a: 0.16, type: "square", lp: 1400, hold: 0.05 });
      tone(ctx, out, { t: t + 0.12, f0: 196, dur: 0.12, a: 0.16, type: "square", lp: 1400, hold: 0.07 });
    },
    key(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.018, a: 0.09, filter: "highpass", f0: 3000 });
      tone(ctx, out, { t, f0: 2637, dur: 0.03, a: 0.04 });
    },
    boot(ctx, out, t) {
      tone(ctx, out, { t, f0: 55, f1: 110, glide: 1.2, dur: 1.6, a: 0.12, type: "sawtooth", lp: 900, atk: 0.4, hold: 0.6 });
      tone(ctx, out, { t, f0: 110, f1: 220, glide: 1.2, dur: 1.6, a: 0.06, type: "sawtooth", lp: 1200, atk: 0.4, hold: 0.6 });
      noise(ctx, out, { t, dur: 1.4, a: 0.03, f0: 300, f1: 3000, q: 1.2, peak: 1.0 });
      bell(ctx, out, t + 1.15, 1319, 0.07, 1.2);
    },
    bootline(ctx, out, t) {
      tone(ctx, out, { t, f0: 3136, dur: 0.025, a: 0.035 });
    },
  },
  trim: { back: 6.5, boot: 10, bootline: 12, close: 8.5, confirm: 9, cursor: 0.5, error: -4, key: 10, open: 10, select: 10, tab: 1.5 },
};
