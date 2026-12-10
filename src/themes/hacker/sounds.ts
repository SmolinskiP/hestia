// Hacker's sounds: short square-wave blips and key clicks, like an old terminal.
import type { SoundPack } from "../../sound";
import { noise, tone } from "../../sound/synth";

const blip = (ctx: AudioContext, out: AudioNode, t: number, f: number, dur = 0.03, a = 0.08) =>
  tone(ctx, out, { t, f0: f, dur, a, type: "square", lp: 3200, hold: dur * 0.4 });

export const hackerSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      blip(ctx, out, t, 1760, 0.02, 0.05);
    },
    tab(ctx, out, t) {
      blip(ctx, out, t, 1319, 0.025);
      blip(ctx, out, t + 0.035, 1976, 0.025);
    },
    select(ctx, out, t) {
      blip(ctx, out, t, 988, 0.03);
      blip(ctx, out, t + 0.04, 1480, 0.035);
    },
    confirm(ctx, out, t) {
      [988, 1319, 1976].forEach((f, i) => blip(ctx, out, t + i * 0.045, f, 0.035));
    },
    back(ctx, out, t) {
      tone(ctx, out, { t, f0: 1480, f1: 740, glide: 0.07, dur: 0.09, a: 0.07, type: "square", lp: 2800 });
    },
    open(ctx, out, t) {
      // A short burst of data.
      [1760, 1319, 2093, 1568, 2349, 1976].forEach((f, i) => blip(ctx, out, t + i * 0.022, f, 0.018, 0.05));
      noise(ctx, out, { t, dur: 0.16, a: 0.025, filter: "highpass", f0: 4000 });
    },
    close(ctx, out, t) {
      [2349, 1760, 1319].forEach((f, i) => blip(ctx, out, t + i * 0.025, f, 0.02, 0.05));
    },
    error(ctx, out, t) {
      tone(ctx, out, { t, f0: 110, dur: 0.14, a: 0.14, type: "square", lp: 900, hold: 0.08 });
      tone(ctx, out, { t: t + 0.18, f0: 98, dur: 0.18, a: 0.14, type: "square", lp: 900, hold: 0.1 });
    },
    key(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.014, a: 0.1, filter: "highpass", f0: 2500 });
      tone(ctx, out, { t, f0: 180, dur: 0.025, a: 0.05, type: "triangle" });
    },
    boot(ctx, out, t) {
      tone(ctx, out, { t, f0: 55, dur: 1.5, a: 0.08, type: "sawtooth", lp: 380, atk: 0.3, hold: 0.7 });
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => blip(ctx, out, t + 0.25 + i * 0.07, f, 0.06, 0.06));
      noise(ctx, out, { t, dur: 0.9, a: 0.02, f0: 1500, f1: 6000, q: 1, peak: 0.6 });
    },
    bootline(ctx, out, t) {
      blip(ctx, out, t, 2637, 0.015, 0.03);
    },
  },
  trim: { back: 4, boot: 8, bootline: 8, close: 5, confirm: 5, cursor: 2, error: -2, key: 8, open: 5, select: 6, tab: 3 },
};
