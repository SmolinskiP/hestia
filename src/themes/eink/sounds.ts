// E-ink's sounds: almost nothing - the soft tick of a page and a paper rustle.
import type { SoundPack } from "../../sound";
import { noise, tone } from "../../sound/synth";

const tick = (ctx: AudioContext, out: AudioNode, t: number, a = 0.03) => noise(ctx, out, { t, dur: 0.012, a, filter: "lowpass", f0: 1200 });

export const einkSounds: SoundPack = {
  recipes: {
    cursor(ctx, out, t) {
      tick(ctx, out, t, 0.015);
    },
    tab(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.12, a: 0.03, filter: "bandpass", f0: 2400 });
    },
    select(ctx, out, t) {
      tick(ctx, out, t, 0.04);
    },
    confirm(ctx, out, t) {
      tick(ctx, out, t, 0.04);
      tick(ctx, out, t + 0.07, 0.04);
    },
    back(ctx, out, t) {
      tick(ctx, out, t, 0.03);
    },
    open(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.16, a: 0.025, filter: "bandpass", f0: 2000 });
    },
    close(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.1, a: 0.02, filter: "bandpass", f0: 1600 });
    },
    error(ctx, out, t) {
      tone(ctx, out, { t, f0: 300, dur: 0.12, a: 0.04, type: "sine" });
    },
    key(ctx, out, t) {
      tick(ctx, out, t, 0.035);
    },
    boot(ctx, out, t) {
      noise(ctx, out, { t, dur: 0.4, a: 0.03, filter: "bandpass", f0: 1800 });
    },
    bootline(ctx, out, t) {
      tick(ctx, out, t, 0.02);
    },
  },
  trim: { back: 2, boot: 2, bootline: 4, close: 2, confirm: 2, cursor: 2, error: 0, key: 6, open: 2, select: 3, tab: 2 },
};
