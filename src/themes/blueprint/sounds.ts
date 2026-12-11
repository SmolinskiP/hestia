// Blueprint's sounds: drafting tools - a pencil tick, a ruler click, the scratch of a line.
import type { SoundPack } from "../../sound";
import { noise, tone } from "../../sound/synth";

const pencil = (ctx: AudioContext, out: AudioNode, t: number, dur = 0.03, a = 0.04) => noise(ctx, out, { t, dur, a, filter: "bandpass", f0: 4200 });
const click = (ctx: AudioContext, out: AudioNode, t: number, f = 1800, a = 0.04) => tone(ctx, out, { t, f0: f, dur: 0.02, a, type: "triangle" });

export const blueprintSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      pencil(ctx, out, t, 0.012, 0.02);
    },
    tab(ctx, out, t) {
      pencil(ctx, out, t, 0.14, 0.03);
    },
    select(ctx, out, t) {
      click(ctx, out, t, 1600);
      pencil(ctx, out, t, 0.02, 0.025);
    },
    confirm(ctx, out, t) {
      click(ctx, out, t, 1400);
      click(ctx, out, t + 0.07, 2100);
    },
    back(ctx, out, t) {
      click(ctx, out, t, 1200);
    },
    open(ctx, out, t) {
      pencil(ctx, out, t, 0.2, 0.03);
      click(ctx, out, t + 0.18, 1900, 0.03);
    },
    close(ctx, out, t) {
      click(ctx, out, t, 1300, 0.03);
    },
    error(ctx, out, t) {
      tone(ctx, out, { t, f0: 280, dur: 0.14, a: 0.05, type: "triangle" });
    },
    key(ctx, out, t) {
      pencil(ctx, out, t, 0.015, 0.04);
    },
    boot(ctx, out, t) {
      pencil(ctx, out, t, 0.5, 0.03);
      click(ctx, out, t + 0.5, 1600, 0.04);
    },
    bootline(ctx, out, t) {
      pencil(ctx, out, t, 0.05, 0.02);
    },
  },
  trim: { back: 2, boot: 2, bootline: 4, close: 2, confirm: 2, cursor: 2, error: 0, key: 6, open: 2, select: 3, tab: 2 },
};
