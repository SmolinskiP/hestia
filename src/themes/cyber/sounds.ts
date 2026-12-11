// Cyber's sounds: bright detuned saw chirps and a filtered sweep, like a synth interface.
import type { SoundPack } from "../../sound";
import { noise, tone } from "../../sound/synth";

const chirp = (ctx: AudioContext, out: AudioNode, t: number, f0: number, f1: number, dur = 0.06, a = 0.07) => {
  tone(ctx, out, { t, f0, f1, glide: dur * 0.8, dur, a, type: "sawtooth", lp: 4200 });
  tone(ctx, out, { t, f0: f0 * 1.006, f1: f1 * 1.006, glide: dur * 0.8, dur, a: a * 0.6, type: "sawtooth", lp: 4200 });
};

export const cyberSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      chirp(ctx, out, t, 2200, 2600, 0.025, 0.04);
    },
    tab(ctx, out, t) {
      chirp(ctx, out, t, 900, 1800, 0.07);
    },
    select(ctx, out, t) {
      chirp(ctx, out, t, 1200, 2400, 0.05);
      tone(ctx, out, { t: t + 0.05, f0: 2400, dur: 0.05, a: 0.04, type: "triangle" });
    },
    confirm(ctx, out, t) {
      [880, 1320, 1760].forEach((f, i) => chirp(ctx, out, t + i * 0.05, f, f * 1.5, 0.05, 0.05));
    },
    back(ctx, out, t) {
      chirp(ctx, out, t, 1800, 700, 0.1);
    },
    open(ctx, out, t) {
      chirp(ctx, out, t, 400, 2400, 0.16, 0.06);
      noise(ctx, out, { t, dur: 0.18, a: 0.03, f0: 800, f1: 7000, q: 2, peak: 0.6 });
    },
    close(ctx, out, t) {
      chirp(ctx, out, t, 2400, 500, 0.14, 0.05);
    },
    error(ctx, out, t) {
      tone(ctx, out, { t, f0: 160, f1: 120, glide: 0.2, dur: 0.24, a: 0.13, type: "sawtooth", lp: 1100 });
      noise(ctx, out, { t, dur: 0.12, a: 0.05, filter: "bandpass", f0: 1800 });
    },
    key(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.012, a: 0.08, filter: "highpass", f0: 3500 });
      tone(ctx, out, { t, f0: 1600, dur: 0.02, a: 0.03, type: "square", lp: 3000 });
    },
    boot(ctx, out, t) {
      tone(ctx, out, { t, f0: 45, f1: 90, glide: 1.2, dur: 1.6, a: 0.09, type: "sawtooth", lp: 600, atk: 0.2, hold: 0.8 });
      [440, 554, 659, 880, 1109, 1319].forEach((f, i) => chirp(ctx, out, t + 0.3 + i * 0.08, f, f * 2, 0.08, 0.045));
      noise(ctx, out, { t, dur: 1.2, a: 0.025, f0: 400, f1: 9000, q: 3, peak: 0.7 });
    },
    bootline(ctx, out, t) {
      chirp(ctx, out, t, 1800, 3000, 0.02, 0.03);
    },
  },
  trim: { back: 3, boot: 6, bootline: 8, close: 4, confirm: 4, cursor: 3, error: -2, key: 8, open: 3, select: 4, tab: 3 },
};
