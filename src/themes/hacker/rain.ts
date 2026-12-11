// Falling-glyph rain for the Hacker theme, drawn on a canvas in the backdrop.
//
// Two layers give depth: a far one (small, dim, slow) and a near one. Each layer is a grid of cells;
// a drop lights the cell under its head and every lit cell fades, so the trail is crisp glyphs
// rather than a smeared canvas. Lit glyphs flicker to other glyphs now and then.
// Colours come from the theme's CSS (--rain-rgb, --rain-head), so the variants recolour it.

const GLYPHS = (() => {
  let s = "";
  for (let c = 0xff66; c <= 0xff9d; c++) s += String.fromCharCode(c);
  return [...(s + "0123456789ABCDEFZ:.=*+-<>|¦╌")];
})();
import { activeValues } from "../values";

const FPS = 30;
const GLYPH_SETS: Record<string, string[]> = {
  katakana: GLYPHS,
  digits: [..."0123456789"],
  binary: ["0", "1"],
  hex: [..."0123456789ABCDEF"],
};
const pct = (v: unknown, d = 100) => (typeof v === "number" ? v : d) / 100;
const SHADES = 8;

interface Layer {
  size: number;
  speed: [number, number];
  trail: [number, number];
  alpha: number;
  cols: number;
  rows: number;
  bright: Float32Array;
  glyph: Uint16Array;
  /** Per column: head row (may be above the screen while waiting), rows/s, fade per second. */
  head: Float32Array;
  rate: Float32Array;
  fade: Float32Array;
  /** Last row lit per column, so a fast drop leaves no gaps. */
  lit: Int32Array;
}

function makeLayer(w: number, h: number, size: number, speed: [number, number], trail: [number, number], alpha: number): Layer {
  const cols = Math.ceil(w / size);
  const rows = Math.ceil(h / size) + 1;
  const l: Layer = {
    size,
    speed,
    trail,
    alpha,
    cols,
    rows,
    bright: new Float32Array(cols * rows),
    glyph: new Uint16Array(cols * rows),
    head: new Float32Array(cols),
    rate: new Float32Array(cols),
    fade: new Float32Array(cols),
    lit: new Int32Array(cols),
  };
  for (let i = 0; i < l.glyph.length; i++) l.glyph[i] = (Math.random() * 512) | 0;
  // Start mid-fall, so the screen is already raining instead of filling from the top.
  for (let c = 0; c < cols; c++) respawn(l, c, Math.random() * rows * 1.6 - rows * 0.6);
  return l;
}

function rand([a, b]: [number, number]) {
  return a + Math.random() * (b - a);
}

function respawn(l: Layer, c: number, at?: number) {
  l.rate[c] = rand(l.speed);
  const trail = rand(l.trail);
  l.fade[c] = l.rate[c] / trail;
  l.head[c] = at ?? -Math.random() * l.rows * 0.8;
  l.lit[c] = Math.floor(l.head[c]) - 1;
}

/** Options from the settings panel, read once per frame. */
const opts = { speed: 1, density: 1, trail: 1, glyphs: GLYPHS };
function readOpts() {
  const v = activeValues.value;
  opts.speed = pct(v.rainSpeed);
  opts.density = pct(v.rainDensity);
  opts.trail = pct(v.rainTrail);
  opts.glyphs = GLYPH_SETS[String(v.glyphs)] ?? GLYPHS;
}

function step(l: Layer, dt: number) {
  const { cols, rows, bright, glyph, head, rate, fade, lit } = l;
  // Speed scales time; a longer trail fades slower; density leaves some columns dark.
  const sdt = dt * opts.speed;
  const keep = 1 / opts.trail;
  const shown = Math.ceil(cols * opts.density);
  for (let c = 0; c < cols; c++) {
    const f = fade[c] * sdt * keep;
    for (let r = 0, i = c; r < rows; r++, i += cols) if (bright[i] > 0) bright[i] = Math.max(0, bright[i] - f);
    head[c] += rate[c] * sdt;
    const to = Math.floor(head[c]);
    // Columns past the density share keep falling, unseen, so raising it brings them back mid-fall.
    const on = (c * 7919) % cols < shown;
    for (let r = lit[c] + 1; r <= to; r++) {
      if (r < 0 || r >= rows) continue;
      const i = r * cols + c;
      bright[i] = on ? 1 : 0;
      glyph[i] = (Math.random() * 512) | 0;
    }
    lit[c] = Math.max(lit[c], to);
    // The trail has faded off the bottom: start a new drop somewhere above the screen.
    if (head[c] - (rate[c] / fade[c]) * opts.trail > rows) respawn(l, c);
  }
  const flips = (bright.length * 0.004) | 0;
  for (let n = 0; n < flips; n++) {
    const i = (Math.random() * bright.length) | 0;
    if (bright[i] > 0.05) glyph[i] = (Math.random() * 512) | 0;
  }
}

const buckets: number[][] = Array.from({ length: SHADES }, () => []);

function draw(g: CanvasRenderingContext2D, l: Layer, rgb: string, headColor: string) {
  const { cols, rows, bright, glyph, head, size } = l;
  const set = opts.glyphs;
  for (const b of buckets) b.length = 0;
  for (let i = 0; i < bright.length; i++) {
    const v = bright[i];
    if (v > 0.03) buckets[Math.min(SHADES - 1, (v * SHADES) | 0)].push(i);
  }
  g.font = `${size * 0.92}px "Cascadia Mono", Consolas, "MS Gothic", monospace`;
  g.shadowBlur = 0;
  for (let s = 0; s < SHADES; s++) {
    const list = buckets[s];
    if (!list.length) continue;
    const v = (s + 0.5) / SHADES;
    g.fillStyle = `rgba(${rgb}, ${(l.alpha * v * v).toFixed(3)})`;
    for (const i of list) g.fillText(set[glyph[i] % set.length], (i % cols) * size + size / 2, ((i / cols) | 0) * size);
  }
  // Heads: the brightest glyph of each drop, near white, with a glow.
  g.fillStyle = headColor;
  g.shadowColor = `rgba(${rgb}, 0.9)`;
  g.shadowBlur = size * 0.6;
  g.globalAlpha = Math.min(1, l.alpha * 1.15);
  for (let c = 0; c < cols; c++) {
    const r = Math.floor(head[c]);
    if (r < 0 || r >= rows) continue;
    if (bright[r * cols + c] > 0) g.fillText(set[glyph[r * cols + c] % set.length], c * size + size / 2, r * size);
  }
  g.globalAlpha = 1;
}

export function startRain(host: HTMLElement): () => void {
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  const g = canvas.getContext("2d")!;
  let layers: Layer[] = [];
  let rgb = "70, 255, 120";
  let headColor = "#e6ffec";

  const readColors = () => {
    const css = getComputedStyle(document.body);
    rgb = css.getPropertyValue("--rain-rgb").trim() || rgb;
    headColor = css.getPropertyValue("--rain-head").trim() || headColor;
  };
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textAlign = "center";
    g.textBaseline = "top";
    const unit = Math.max(10, Math.min(w, h) / 52);
    layers = [makeLayer(w, h, unit * 0.62, [4, 9], [10, 22], 0.38), makeLayer(w, h, unit, [7, 17], [8, 26], 1)];
  };
  readColors();
  resize();

  const classes = new MutationObserver(readColors);
  classes.observe(document.body, { attributes: true, attributeFilter: ["class", "style"] });
  window.addEventListener("resize", resize);

  let raf = 0;
  let last = performance.now();
  let acc = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc < 1 / FPS || document.hidden) return;
    readOpts();
    for (const l of layers) step(l, acc);
    acc = 0;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const l of layers) draw(g, l, rgb, headColor);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    classes.disconnect();
    window.removeEventListener("resize", resize);
    canvas.remove();
  };
}
