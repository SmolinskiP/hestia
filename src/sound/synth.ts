// Synthesis helpers ported from YoRHa Terminal's sfx.js (MIT, (c) 2026 CalebFrums, see THIRD_PARTY_NOTICES.md).

/** Schedules one sound into `out`, starting at `t` (AudioContext time). */
export type Recipe = (ctx: AudioContext, out: AudioNode, t: number) => void;

let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

export interface ToneOpts {
  t: number;
  f0: number;
  f1?: number;
  glide?: number;
  dur: number;
  a?: number;
  atk?: number;
  hold?: number;
  type?: OscillatorType;
  lp?: number;
  vib?: number;
}

/** A tone: frequency f0 -> f1 over `glide`, attack then exponential fall to silence. */
export function tone(ctx: AudioContext, out: AudioNode, o: ToneOpts) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const { t, dur } = o;
  const a = o.a || 0.2;
  const atk = o.atk || 0.004;
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(o.f0, t);
  if (o.f1 && o.f1 !== o.f0) osc.frequency.exponentialRampToValueAtTime(o.f1, t + (o.glide || dur));
  if (o.vib) {
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = o.vib;
    lg.gain.value = o.f0 * 0.012;
    lfo.connect(lg);
    lg.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(a, t + atk);
  if (o.hold) g.gain.setValueAtTime(a, t + atk + o.hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = osc;
  if (o.lp) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = o.lp;
    osc.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export interface NoiseOpts {
  t: number;
  dur: number;
  f0: number;
  f1?: number;
  a?: number;
  q?: number;
  atk?: number;
  peak?: number;
  filter?: BiquadFilterType;
}

/** Filtered noise: a band that moves from f0 to f1 (whooshes, clicks, air). */
export function noise(ctx: AudioContext, out: AudioNode, o: NoiseOpts) {
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const { t, dur } = o;
  const a = o.a || 0.1;
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  f.type = o.filter || "bandpass";
  f.Q.value = o.q || 1.2;
  f.frequency.setValueAtTime(o.f0, t);
  if (o.f1 && o.f1 !== o.f0) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(a, t + (o.atk || 0.003));
  if (o.peak) g.gain.exponentialRampToValueAtTime(a * 1.6, t + o.peak);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

export function bell(ctx: AudioContext, out: AudioNode, t: number, f: number, a: number, dur: number) {
  tone(ctx, out, { t, f0: f, dur, a, atk: 0.003 });
  tone(ctx, out, { t, f0: f * 2.01, dur: dur * 0.5, a: a * 0.3, atk: 0.003 });
}
