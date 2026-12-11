// Onyx's sounds: glassy, rounded blips - a triangle body with a faint high sine on top.
import type { SoundPack } from "../../sound";
import { bell, noise, tone } from "../../sound/synth";

const blip = (ctx: AudioContext, out: AudioNode, t: number, f: number, a = 0.05, dur = 0.06) => {
  tone(ctx, out, { t, f0: f, dur, a, type: "triangle" });
  tone(ctx, out, { t, f0: f * 2, dur: dur * 0.7, a: a * 0.25, type: "sine" });
};

export const onyxSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      blip(ctx, out, t, 1500, 0.02, 0.025);
    },
    tab(ctx, out, t) {
      tone(ctx, out, { t, f0: 700, f1: 940, glide: 0.05, dur: 0.08, a: 0.045, type: "triangle" });
    },
    select(ctx, out, t) {
      blip(ctx, out, t, 880, 0.05, 0.06);
    },
    confirm(ctx, out, t) {
      blip(ctx, out, t, 740, 0.045, 0.07);
      blip(ctx, out, t + 0.06, 1110, 0.045, 0.1);
    },
    back(ctx, out, t) {
      tone(ctx, out, { t, f0: 940, f1: 660, glide: 0.07, dur: 0.09, a: 0.045, type: "triangle" });
    },
    open(ctx, out, t) {
      tone(ctx, out, { t, f0: 600, f1: 1000, glide: 0.1, dur: 0.14, a: 0.045, type: "triangle" });
      noise(ctx, out, { t, dur: 0.1, a: 0.008, filter: "highpass", f0: 4000 });
    },
    close(ctx, out, t) {
      tone(ctx, out, { t, f0: 1000, f1: 600, glide: 0.09, dur: 0.12, a: 0.04, type: "triangle" });
    },
    error(ctx, out, t) {
      blip(ctx, out, t, 392, 0.07, 0.12);
      blip(ctx, out, t + 0.14, 330, 0.07, 0.16);
    },
    key(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.012, a: 0.045, filter: "bandpass", f0: 3000 });
    },
    boot(ctx, out, t) {
      bell(ctx, out, t, 587, 0.045, 1.4);
      bell(ctx, out, t + 0.1, 880, 0.04, 1.5);
      bell(ctx, out, t + 0.2, 1175, 0.03, 1.8);
    },
    bootline(ctx, out, t) {
      blip(ctx, out, t, 1980, 0.015, 0.025);
    },
  },
  trim: { back: 2, boot: 2, bootline: 4, close: 2, confirm: 2, cursor: 2, error: 0, key: 6, open: 2, select: 3, tab: 2 },
};
