// Rain, snow, fog, wind and lightning over the backdrop, drawn the way the theme asks (soft drops,
// crisp streaks, glyphs, pixels, drafting marks or static ink). Colour comes from the theme's CSS.
import { useEffect, useRef } from "preact/hooks";
import type { Wx } from ".";

export type WeatherStyle = "soft" | "streak" | "glyph" | "pixel" | "cross" | "ink";
export type WeatherLevel = "off" | "subtle" | "full";

interface Drop {
  x: number;
  y: number;
  z: number;
  /** "r" rain, "s" snow, "h" hail */
  k: "r" | "s" | "h";
  phase: number;
}

interface Band {
  y: number;
  h: number;
  x: number;
  v: number;
}

const FPS = 30;

/** How many of each falls for this sky, per million pixels of screen. */
export function amounts(w: Wx, level: WeatherLevel): { rain: number; snow: number; hail: number; fog: number; wind: number } {
  const k = level === "full" ? 1 : level === "subtle" ? 0.35 : 0;
  const p = w.precip * k;
  const rain = w.kind === "rain" || w.kind === "pour" || w.kind === "storm" ? 340 * p : w.kind === "sleet" ? 170 * p : 0;
  const snow = w.kind === "snow" ? 260 * p : w.kind === "sleet" ? 110 * p : 0;
  const hail = w.kind === "hail" ? 220 * p : 0;
  const fog = w.kind === "fog" ? 4 * k : w.kind === "pour" || w.kind === "storm" ? 1.5 * k : 0;
  const wind = w.wind > 35 || w.kind === "wind" ? 18 * k * Math.min(2, Math.max(1, w.wind / 40)) : 0;
  return { rain, snow, hail, fog, wind };
}

function readColor(): string {
  const cs = getComputedStyle(document.body);
  return (cs.getPropertyValue("--wx-rgb") || cs.getPropertyValue("--fg-rgb") || "255, 255, 255").trim();
}

export function WeatherLayer({ wx, level, style }: { wx: Wx; level: WeatherLevel; style: WeatherStyle }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext("2d")!;
    let w = 0;
    let h = 0;
    let color = readColor();
    let drops: Drop[] = [];
    let bands: Band[] = [];
    let gusts: { x: number; y: number; len: number; v: number }[] = [];
    let flash = 0;
    let nextFlash = performance.now() + 3000 + Math.random() * 6000;
    let raf = 0;
    let last = 0;
    const a = amounts(wx, level);
    const windX = Math.max(-1.2, Math.min(1.2, (wx.wind / 45) * (wx.kind === "snow" ? 1.4 : 0.6)));
    const still = style === "ink";

    const seed = () => {
      const area = (w * h) / 1e6;
      drops = [];
      const add = (n: number, k: Drop["k"]) => {
        for (let i = 0; i < Math.round(n * area); i++) drops.push({ x: Math.random() * w, y: Math.random() * h, z: 0.35 + Math.random() * 0.65, k, phase: Math.random() * 6.28 });
      };
      add(a.rain, "r");
      add(a.snow, "s");
      add(a.hail, "h");
      bands = Array.from({ length: Math.ceil(a.fog) }, () => ({ y: Math.random() * h, h: h * (0.12 + Math.random() * 0.2), x: Math.random() * w, v: 6 + Math.random() * 10 }));
      gusts = Array.from({ length: Math.round(a.wind * area) }, () => ({ x: Math.random() * w, y: Math.random() * h, len: 80 + Math.random() * 220, v: 500 + Math.random() * 500 }));
    };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (still) drawStill();
    };

    const rgba = (alpha: number) => `rgba(${color}, ${alpha.toFixed(3)})`;

    /** E-ink: one still picture of the weather, a stipple in ink, redrawn only when something changes. */
    const drawStill = () => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = rgba(0.22);
      g.strokeStyle = rgba(0.22);
      g.lineWidth = 1;
      for (const d of drops) {
        const x = Math.round(d.x / 6) * 6;
        const y = Math.round(d.y / 6) * 6;
        if (d.k === "r") {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x - 3 - windX * 4, y + 9);
          g.stroke();
        } else g.fillRect(x, y, d.k === "s" ? 3 : 2, d.k === "s" ? 3 : 2);
      }
      for (const b of bands) for (let y = b.y; y < b.y + b.h; y += 4) for (let x = (y / 4) % 2 ? 0 : 2; x < w; x += 4) g.fillRect(x, y, 1, 1);
      // Wind as still pen strokes with a curl at the end.
      g.lineWidth = 1.2;
      for (const s of gusts) {
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.quadraticCurveTo(s.x + s.len * 0.6, s.y - 6, s.x + s.len, s.y);
        g.arc(s.x + s.len, s.y - 7, 7, Math.PI / 2, -Math.PI / 2, true);
        g.stroke();
      }
    };

    const drawDrop = (d: Drop) => {
      const z = d.z;
      if (d.k === "r") {
        const len = (style === "pixel" ? 6 : 14) * z + (wx.kind === "pour" ? 8 : 0);
        const dx = windX * len * 0.6;
        switch (style) {
          case "pixel": {
            const x = Math.round(d.x / 3) * 3;
            const y = Math.round(d.y / 3) * 3;
            g.fillStyle = rgba(0.45 * z);
            g.fillRect(x, y, 2, Math.round(len / 3) * 3);
            return;
          }
          case "glyph":
            g.fillStyle = rgba(0.5 * z);
            g.fillText(windX > 0.3 ? "/" : windX < -0.3 ? "\\" : "|", d.x, d.y);
            return;
          case "cross":
            g.strokeStyle = rgba(0.55 * z);
            g.lineWidth = 1;
            g.setLineDash([3, 3]);
            g.beginPath();
            g.moveTo(d.x, d.y);
            g.lineTo(d.x + dx, d.y + len);
            g.stroke();
            g.setLineDash([]);
            return;
          default:
            g.strokeStyle = rgba((style === "streak" ? 0.55 : 0.3) * z);
            g.lineWidth = style === "streak" ? 1 : 1.3 * z;
            g.beginPath();
            g.moveTo(d.x, d.y);
            g.lineTo(d.x + dx, d.y + len);
            g.stroke();
        }
      } else {
        const r = (d.k === "s" ? 2.4 : 1.4) * z + 0.6;
        switch (style) {
          case "pixel": {
            const s = d.k === "s" ? 3 : 2;
            g.fillStyle = rgba(0.6 * z);
            g.fillRect(Math.round(d.x / 3) * 3, Math.round(d.y / 3) * 3, s, s);
            return;
          }
          case "glyph":
            g.fillStyle = rgba(0.6 * z);
            g.fillText(d.k === "s" ? "*" : ".", d.x, d.y);
            return;
          case "cross":
            g.strokeStyle = rgba(0.6 * z);
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(d.x - r, d.y);
            g.lineTo(d.x + r, d.y);
            g.moveTo(d.x, d.y - r);
            g.lineTo(d.x, d.y + r);
            g.stroke();
            return;
          default:
            g.fillStyle = rgba((style === "streak" ? 0.7 : 0.55) * z);
            g.beginPath();
            g.arc(d.x, d.y, r, 0, 6.283);
            g.fill();
        }
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || now - last < 1000 / FPS) return;
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      g.clearRect(0, 0, w, h);

      for (const b of bands) {
        b.x = (b.x + b.v * dt + windX * 20 * dt) % (w * 2);
        const grd = g.createLinearGradient(0, b.y, 0, b.y + b.h);
        grd.addColorStop(0, rgba(0));
        grd.addColorStop(0.5, rgba(style === "soft" ? 0.07 : 0.05));
        grd.addColorStop(1, rgba(0));
        g.fillStyle = grd;
        g.fillRect(0, b.y, w, b.h);
      }

      for (const s of gusts) {
        s.x += s.v * dt * (windX >= 0 ? 1 : -1);
        if (s.x > w + s.len) s.x = -s.len;
        if (s.x < -s.len) s.x = w + s.len;
        g.strokeStyle = rgba(style === "soft" ? 0.08 : 0.14);
        g.lineWidth = 1;
        if (style === "cross") g.setLineDash([8, 6]);
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(s.x + s.len, s.y + Math.sin(s.x / 90) * 3);
        g.stroke();
        g.setLineDash([]);
      }

      for (const d of drops) {
        const speed = d.k === "r" ? 620 : d.k === "h" ? 780 : 55;
        d.y += speed * d.z * dt;
        d.x += windX * speed * 0.35 * d.z * dt + (d.k === "s" ? Math.sin(now / 900 + d.phase) * 14 * dt : 0);
        if (d.y > h + 20) {
          d.y = -20;
          d.x = Math.random() * w;
        }
        if (d.x > w + 20) d.x = -20;
        if (d.x < -20) d.x = w + 20;
        drawDrop(d);
      }

      if (wx.lightning && level !== "off") {
        if (now > nextFlash) {
          flash = 1;
          nextFlash = now + (level === "full" ? 5000 : 14000) + Math.random() * 9000;
        }
        if (flash > 0) {
          // Two quick strokes: bright, a dip, bright again, then fade.
          const t = 1 - flash;
          const k = t < 0.08 ? 1 : t < 0.16 ? 0.3 : t < 0.26 ? 0.85 : flash;
          g.fillStyle = rgba((level === "full" ? 0.22 : 0.1) * k);
          g.fillRect(0, 0, w, h);
          flash = Math.max(0, flash - dt * 2.2);
        }
      }
    };

    // Theme colours change with the theme and its options; read them again then.
    const mo = new MutationObserver(() => {
      color = readColor();
      if (still) drawStill();
    });
    mo.observe(document.body, { attributes: true, attributeFilter: ["class", "style"] });
    window.addEventListener("resize", resize);
    g.font = "14px Consolas, 'Cascadia Mono', monospace";
    resize();
    g.font = "14px Consolas, 'Cascadia Mono', monospace";
    if (!still) raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [wx.kind, wx.precip, Math.round(wx.wind / 10), wx.wind > 35, wx.lightning, level, style]);

  return <canvas class={`wx-layer wx-style-${style}`} ref={ref} aria-hidden="true" />;
}
