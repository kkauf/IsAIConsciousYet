import { CLOUD_WORDS } from "./copy";
import {
  TAU,
  buildFigureGeometry,
  buildQuestion,
  makeRng,
  makeSprite,
  type QuestionData,
} from "./figure";

type Ctx = CanvasRenderingContext2D;

export interface Frame {
  p: number;
  t: number;
  intro: number;
}

export interface Aperture {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Quality steps the film walks down when frames get slow. Tier 0 is the full
// picture; every later tier draws fewer and softer pixels.
export interface QualityTier {
  scale: number; // canvas backing-scale multiplier
  particles: number; // fraction of motes drawn
  dots: number; // fraction of the cool outline drawn
  words: number; // fraction of cloud words drawn
  halos: boolean; // soft radial halos and figure underlays
  motes: number; // fraction of ambient dust drawn
  qglow: 0 | 1 | 2; // soft glyph underlay for the final question mark
  ambientMs: number; // frame spacing while nothing moves (0 = every frame)
}

export const TIERS: readonly QualityTier[] = [
  { scale: 1, particles: 1, dots: 1, words: 1, halos: true, motes: 1, qglow: 2, ambientMs: 0 },
  { scale: 0.8, particles: 0.76, dots: 0.82, words: 1, halos: true, motes: 0.5, qglow: 2, ambientMs: 34 },
  { scale: 0.62, particles: 0.52, dots: 0.6, words: 1, halos: true, motes: 0.3, qglow: 1, ambientMs: 50 },
  { scale: 0.5, particles: 0.36, dots: 0.45, words: 0.8, halos: false, motes: 0, qglow: 1, ambientMs: 66 },
  { scale: 0.4, particles: 0.24, dots: 0.34, words: 0.58, halos: false, motes: 0, qglow: 1, ambientMs: 100 },
];

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Key = readonly [number, number];
// Camera zoom along the film: window → through the glass → back out → the mark.
const CAM: readonly Key[] = [
  [0, 1.12],
  [0.125, 1.12],
  [0.255, 2.12],
  [0.6, 2.12],
  [0.7, 1.2],
  [0.8, 1.2],
  [0.905, 1.14],
  [1, 1.14],
];

function track(p: number, keys: readonly Key[]) {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k1 = keys[i];
    if (p <= k1[0]) {
      const k0 = keys[i - 1];
      return lerp(k0[1], k1[1], smooth(k0[0], k1[0], p));
    }
  }
  return keys[keys.length - 1][1];
}

// The arch window, in world units around its own centre.
const WIN = { half: 165, spring: -50, top: -215, bottom: 280 } as const;
// World rectangle of the pre-rendered window layers (glow, spill, frame, sill).
const LAYER = { x: -296, y: -240, w: 592, h: 660 } as const;
// Where the warm figure stands in the paired scene (and its mirrored twin).
const PAIR = { x: -82, y: 76, s: 0.74 } as const;
const PAIR_MIRROR_X = -PAIR.x;

function archPath(ctx: Ctx, inset = 0) {
  const r = WIN.half - inset;
  ctx.beginPath();
  ctx.moveTo(-r, WIN.bottom);
  ctx.lineTo(-r, WIN.spring);
  ctx.arc(0, WIN.spring, r, Math.PI, Math.PI * 2, false);
  ctx.lineTo(r, WIN.bottom);
  ctx.closePath();
}

// Soft radial glow, drawn once and stamped at any radius.
function makeHalo(core: string, midRgb: string): HTMLCanvasElement {
  const size = 160;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const x = c.getContext("2d");
  if (x) {
    const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, core);
    g.addColorStop(0.55, `rgba(${midRgb}, 0.38)`);
    g.addColorStop(1, `rgba(${midRgb}, 0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
  }
  return c;
}

interface Particle {
  dustX: number;
  dustY: number;
  ph: number;
  figX: number;
  figY: number;
  orb: boolean;
  cloudR: number;
  cloudA: number;
  cloudDir: number;
  cloudW: number;
  cloudE: number;
  qX: number;
  qY: number;
  qCool: boolean;
  tint: number;
  size: number;
  alpha: number;
  dA: number;
  dB: number;
  dC: number;
  r2: number;
}

interface Word {
  text: string;
  a: number;
  dir: number;
  w: number;
  r: number;
  e: number;
  size: number;
  alpha: number;
  delay: number;
  yOff: number;
  hot: boolean;
  rDraw: number;
}

interface Dot {
  x: number;
  y: number;
  orb: boolean;
  ph: number;
  order: number;
}

interface Mote {
  x: number;
  y: number;
  r: number;
  alpha: number;
  v: number;
  ph: number;
}

export class FilmEngine {
  private ctx: Ctx;
  private N: number;
  private serif: string;
  private W = 0;
  private H = 0;
  private dpr = 1;
  private tier: QualityTier = TIERS[0];
  private S = 1;
  private ox = 0;
  private oy = 0;
  private ap: Aperture = { x: 0, y: 0, w: 1, h: 1 };
  private featherMask: HTMLCanvasElement | null = null;
  private winLight: HTMLCanvasElement | null = null;
  private winFrame: HTMLCanvasElement | null = null;
  private cloudScale = 1;
  private particles: Particle[] = [];
  private words: Word[] = [];
  private outline: Dot[] = [];
  private motes: Mote[] = [];
  private q: QuestionData | null = null;
  private figGlow: HTMLCanvasElement | null = null;
  private sprites: HTMLCanvasElement[] = [];
  private haloSprites: HTMLCanvasElement[] = [];

  constructor(ctx: Ctx, opts: { count: number; serif: string }) {
    this.ctx = ctx;
    this.N = opts.count;
    this.serif = opts.serif;
    this.sprites = [
      makeSprite("#fff0d8", "255,176,96", 0.85),
      makeSprite("#ffffff", "255,216,160", 0.9),
      makeSprite("#f4f9ff", "160,196,255", 0.85),
    ];
    this.haloSprites = [makeHalo("#ffac60", "255,170,96"), makeHalo("#8cb6ff", "140,182,255")];
    const rng = makeRng(1214);
    const geo = buildFigureGeometry(rng, this.N);
    this.figGlow = geo.glow;
    const nOrb = Math.max(24, Math.round(this.N * 0.04));
    const bodyN = this.N - nOrb;

    for (let i = 0; i < this.N; i++) {
      // Dust lives inside the arch.
      let dx = 0;
      let dy = 0;
      for (let tries = 0; tries < 24; tries++) {
        dx = (rng() * 2 - 1) * (WIN.half - 16);
        dy = lerp(WIN.top + 12, WIN.bottom - 14, rng());
        if (dy >= WIN.spring || dx * dx + (dy - WIN.spring) ** 2 <= (WIN.half - 18) ** 2) break;
      }
      const orb = i >= bodyN;
      const tint = orb ? 1 : rng() < 0.68 ? 0 : 1;
      this.particles.push({
        dustX: dx,
        dustY: dy,
        ph: rng() * TAU,
        figX: geo.ptsX[i],
        figY: geo.ptsY[i],
        orb,
        cloudR: 46 + 122 * Math.sqrt(rng()),
        cloudA: rng() * TAU,
        cloudDir: rng() < 0.5 ? -1 : 1,
        cloudW: 0.055 + rng() * 0.13,
        cloudE: 0.58 + rng() * 0.34,
        qX: 0,
        qY: 0,
        qCool: false,
        tint,
        size: orb ? 1.5 + rng() * 0.7 : 1.0 + rng() * 1.2,
        alpha: orb ? 0.82 + rng() * 0.18 : 0.5 + rng() * 0.42,
        dA: rng(),
        dB: rng(),
        dC: rng(),
        r2: rng(),
      });
    }

    for (let i = 0; i < geo.outlineX.length; i++) {
      this.outline.push({
        x: geo.outlineX[i],
        y: geo.outlineY[i],
        orb: geo.outlineOrb[i] === 1,
        ph: rng() * TAU,
        order: geo.outlineOrder[i],
      });
    }

    const wordCount = CLOUD_WORDS.length;
    CLOUD_WORDS.forEach((text, i) => {
      this.words.push({
        text,
        a: i * 2.39996,
        dir: 1,
        w: 0.045 + rng() * 0.045,
        r: 50 + 108 * Math.sqrt((i + 0.5) / wordCount),
        e: 0.62 + rng() * 0.28,
        size: 13.5 + rng() * 9,
        alpha: 0.72 + rng() * 0.28,
        delay: i / wordCount,
        yOff: (rng() - 0.5) * 26,
        hot: rng() < 0.35,
        rDraw: 50,
      });
    });

    for (let i = 0; i < 44; i++) {
      this.motes.push({
        x: rng(),
        y: rng(),
        r: 0.7 + rng() * 1.3,
        alpha: 0.1 + rng() * 0.28,
        v: 0.008 + rng() * 0.02,
        ph: rng() * TAU,
      });
    }

    this.setSerif(opts.serif);
  }

  setSerif(serif: string) {
    this.serif = serif;
    const q = buildQuestion(serif, this.N, makeRng(9121));
    this.q = q;
    for (let i = 0; i < this.N; i++) {
      const pt = this.particles[i];
      pt.qX = q.ptsX[i];
      pt.qY = q.ptsY[i];
      pt.qCool = q.ptsX[i] > 2;
    }
    this.layoutWords();
  }

  resize(w: number, h: number, dpr: number, ap: Aperture, clip: boolean, tier: QualityTier) {
    this.W = w;
    this.H = h;
    this.tier = tier;
    this.dpr = Math.max(0.25, dpr * tier.scale);
    const canvas = this.ctx.canvas;
    const pw = Math.max(1, Math.round(w * this.dpr));
    const ph = Math.max(1, Math.round(h * this.dpr));
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    this.ap = ap;
    this.S = Math.min(ap.w / 680, ap.h / 780);
    this.ox = ap.x + ap.w / 2;
    this.oy = ap.y + ap.h / 2;
    const kCloud = this.S * 2.12;
    const maxCloud = Math.min(ap.w * 0.45, ap.h * 0.44) / kCloud;
    this.cloudScale = clamp(maxCloud / 164, 0.45, 1);
    this.layoutWords();
    this.buildWindowLayers();
    this.featherMask = clip ? this.buildFeatherMask(ap) : null;
  }

  // Keeps every orbiting word inside the visible frame at the cloud beat, and
  // spreads the starting angles so the words overlap as little as possible.
  private layoutWords() {
    if (this.ap.w < 2) return;
    const { ctx, ap } = this;
    const kCloud = this.S * 2.12;
    ctx.save();
    const placed: { x: number; y: number; s: number }[] = [];
    this.words.forEach((w, i) => {
      const px = w.size * kCloud;
      ctx.font = `italic ${px.toFixed(1)}px ${this.serif}`;
      const half = ctx.measureText(w.text).width / 2;
      const avail = Math.max(34, (ap.w * 0.46 - half) / kCloud);
      w.rDraw = Math.min(w.r * this.cloudScale, avail);
      const baseA = i * 2.39996;
      let bestA = baseA;
      let bestClear = -Infinity;
      for (let c = 0; c < 24; c++) {
        const a = baseA + (c / 24) * TAU;
        const x = Math.cos(a) * w.rDraw;
        const y = Math.sin(a) * w.rDraw * w.e + w.yOff;
        let clear = 1e9;
        for (const p of placed) {
          const d = Math.hypot(x - p.x, y - p.y) - (w.size + p.s) * 0.9;
          if (d < clear) clear = d;
        }
        if (clear > bestClear) {
          bestClear = clear;
          bestA = a;
        }
      }
      w.a = bestA;
      placed.push({
        x: Math.cos(bestA) * w.rDraw,
        y: Math.sin(bestA) * w.rDraw * w.e + w.yOff,
        s: w.size,
      });
    });
    ctx.restore();
  }

  // The lit arch, its spill on the floor and its frame are static pictures in
  // world space. Paint them once per resize; each frame only stamps the layers.
  private buildWindowLayers() {
    const ls = Math.max(0.35, this.S * 2.2);
    const pw = Math.max(2, Math.ceil(LAYER.w * ls));
    const ph = Math.max(2, Math.ceil(LAYER.h * ls));
    const light = document.createElement("canvas");
    light.width = pw;
    light.height = ph;
    const frame = document.createElement("canvas");
    frame.width = pw;
    frame.height = ph;
    const setup = (c: Ctx | null) => {
      if (!c) return;
      c.setTransform(ls, 0, 0, ls, -LAYER.x * ls, -LAYER.y * ls);
      c.lineCap = "round";
      c.lineJoin = "round";
    };

    const lc = light.getContext("2d");
    if (lc) {
      setup(lc);
      archPath(lc);
      lc.fillStyle = "rgba(15, 9, 6, 0.82)";
      lc.fill();
      const g = lc.createRadialGradient(0, 76, 8, 0, 40, 380);
      g.addColorStop(0, "rgba(255, 215, 154, 0.84)");
      g.addColorStop(0.28, "rgba(247, 170, 96, 0.48)");
      g.addColorStop(0.62, "rgba(160, 86, 42, 0.2)");
      g.addColorStop(1, "rgba(60, 30, 14, 0)");
      archPath(lc);
      lc.fillStyle = g;
      lc.fill();
      const spill = lc.createRadialGradient(0, WIN.bottom + 20, 6, 0, WIN.bottom + 20, 270);
      spill.addColorStop(0, "rgba(255, 172, 98, 0.22)");
      spill.addColorStop(0.5, "rgba(255, 150, 80, 0.07)");
      spill.addColorStop(1, "rgba(255, 150, 80, 0)");
      lc.save();
      lc.translate(0, WIN.bottom + 24);
      lc.scale(1, 0.32);
      lc.translate(0, -(WIN.bottom + 24));
      lc.fillStyle = spill;
      lc.beginPath();
      lc.arc(0, WIN.bottom + 24, 270, 0, TAU);
      lc.fill();
      lc.restore();
    }

    const fc = frame.getContext("2d");
    if (fc) {
      setup(fc);
      fc.strokeStyle = "rgba(255, 208, 152, 0.4)";
      fc.lineWidth = 1.7;
      fc.beginPath();
      fc.moveTo(-WIN.half - 32, WIN.bottom);
      fc.lineTo(WIN.half + 32, WIN.bottom);
      fc.stroke();
      fc.strokeStyle = "rgba(255, 208, 152, 0.2)";
      fc.lineWidth = 1.3;
      fc.beginPath();
      fc.moveTo(-WIN.half - 6, WIN.bottom);
      fc.lineTo(-WIN.half - 6, WIN.bottom + 14);
      fc.moveTo(WIN.half + 6, WIN.bottom);
      fc.lineTo(WIN.half + 6, WIN.bottom + 14);
      fc.stroke();
      fc.strokeStyle = "rgba(255, 203, 146, 0.56)";
      fc.lineWidth = 1.8;
      archPath(fc);
      fc.stroke();
      fc.strokeStyle = "rgba(255, 216, 170, 0.15)";
      fc.lineWidth = 0.9;
      archPath(fc, 6);
      fc.stroke();
      fc.strokeStyle = "rgba(255, 204, 150, 0.16)";
      fc.lineWidth = 1.1;
      fc.beginPath();
      fc.moveTo(0, WIN.top);
      fc.lineTo(0, WIN.bottom);
      fc.moveTo(-WIN.half, WIN.spring);
      fc.lineTo(WIN.half, WIN.spring);
      fc.stroke();
    }
    this.winLight = light;
    this.winFrame = frame;
  }

  // The soft veil around the small-screen frame, baked once per resize so the
  // frame never pays eight full-canvas gradient fills.
  private buildFeatherMask(r: Aperture): HTMLCanvasElement {
    const { W, H } = this;
    const mask = document.createElement("canvas");
    mask.width = Math.max(1, Math.round(W * this.dpr));
    mask.height = Math.max(1, Math.round(H * this.dpr));
    const c = mask.getContext("2d");
    if (!c) return mask;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const F = 34;

    const vg = c.createLinearGradient(0, r.y - F, 0, r.y + F);
    vg.addColorStop(0, "rgba(0,0,0,1)");
    vg.addColorStop(0.5, "rgba(0,0,0,0.5)");
    vg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = vg;
    c.fillRect(r.x - F, r.y - F, r.w + F * 2, F * 2);
    c.fillStyle = "#000";
    c.fillRect(0, 0, W, Math.max(0, r.y - F));

    const vg2 = c.createLinearGradient(0, r.y + r.h + F, 0, r.y + r.h - F);
    vg2.addColorStop(0, "rgba(0,0,0,1)");
    vg2.addColorStop(0.5, "rgba(0,0,0,0.5)");
    vg2.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = vg2;
    c.fillRect(r.x - F, r.y + r.h - F, r.w + F * 2, F * 2);
    c.fillStyle = "#000";
    c.fillRect(0, r.y + r.h + F, W, Math.max(0, H - (r.y + r.h + F)));

    const hg = c.createLinearGradient(r.x - F, 0, r.x + F, 0);
    hg.addColorStop(0, "rgba(0,0,0,1)");
    hg.addColorStop(0.5, "rgba(0,0,0,0.5)");
    hg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = hg;
    c.fillRect(r.x - F, r.y - F, F * 2, r.h + F * 2);
    c.fillStyle = "#000";
    c.fillRect(0, 0, Math.max(0, r.x - F), H);

    const hg2 = c.createLinearGradient(r.x + r.w + F, 0, r.x + r.w - F, 0);
    hg2.addColorStop(0, "rgba(0,0,0,1)");
    hg2.addColorStop(0.5, "rgba(0,0,0,0.5)");
    hg2.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = hg2;
    c.fillRect(r.x + r.w - F, r.y - F, F * 2, r.h + F * 2);
    c.fillStyle = "#000";
    c.fillRect(r.x + r.w + F, 0, Math.max(0, W - (r.x + r.w + F)), H);
    return mask;
  }

  draw({ p, t, intro }: Frame) {
    const { ctx, W, H, dpr } = this;
    if (W < 2 || H < 2) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    ctx.save();

    const tier = this.tier;
    const cam = track(p, CAM);
    const k = this.S * cam;
    const ox = this.ox;
    const oy = this.oy;
    const eIntro = smooth(0, 1, intro);
    const lamp = 0.86 + 0.09 * Math.sin(t * 1.12) + 0.05 * Math.sin(t * 2.55 + 0.6);

    this.drawMotes(t, eIntro, tier.motes);

    const endDim = smooth(0.8, 0.9, p);
    const lightA = clamp(
      (1 - smooth(0.185, 0.33, p)) + 0.95 * smooth(0.615, 0.705, p) * (1 - 0.42 * endDim),
    ) * eIntro * lamp;
    const frameA = clamp(
      (1 - smooth(0.13, 0.245, p)) + smooth(0.615, 0.705, p) * (1 - 0.66 * endDim),
    );
    const figA = smooth(0.18, 0.3, p) * (1 - smooth(0.41, 0.5, p));
    const cloudA = smooth(0.44, 0.54, p) * (1 - smooth(0.6, 0.67, p));
    const pairA = smooth(0.64, 0.72, p) * (1 - smooth(0.8, 0.88, p));
    const qA = smooth(0.8, 0.91, p);

    // ---- the lit window (two pre-rendered layers)
    if ((lightA > 0.004 && this.winLight) || (frameA > 0.004 && this.winFrame)) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(k, k);
      ctx.translate(LAYER.x, LAYER.y);
      if (lightA > 0.004 && this.winLight) {
        ctx.globalAlpha = clamp(lightA);
        ctx.drawImage(this.winLight, 0, 0, LAYER.w, LAYER.h);
      }
      if (frameA > 0.004 && this.winFrame) {
        ctx.globalAlpha = clamp(frameA);
        ctx.drawImage(this.winFrame, 0, 0, LAYER.w, LAYER.h);
      }
      ctx.restore();
    }

    // ---- passing through the glass: a breath of warm light
    const flash = Math.sin(Math.PI * clamp((p - 0.13) / 0.125));
    if (flash > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const fr = Math.max(W, H) * 0.62;
      ctx.globalAlpha = clamp(0.24 * flash * eIntro);
      ctx.drawImage(this.haloSprites[0], ox - fr, oy - fr, fr * 2, fr * 2);
      ctx.restore();
    }

    // ---- halos, soft underlays and the question mark's own glow
    const showHalos = tier.halos;
    const qGlow = tier.qglow;
    const wantHalos = showHalos && (figA > 0.01 || cloudA > 0.01 || pairA > 0.01 || qA > 0.01);
    const wantGlyph = qGlow > 0 && qA > 0.01 && this.q !== null;
    if (wantHalos || wantGlyph) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(k, k);
      ctx.globalCompositeOperation = "lighter";
      if (wantHalos) {
        const warm = this.haloSprites[0];
        const cool = this.haloSprites[1];
        const halo = (cx: number, cy: number, r: number, spr: HTMLCanvasElement, alpha: number) => {
          if (alpha <= 0.004) return;
          ctx.globalAlpha = clamp(alpha);
          ctx.drawImage(spr, cx - r, cy - r, r * 2, r * 2);
        };
        halo(0, 16, 275, warm, 0.17 * figA * eIntro * lamp);
        halo(0, 10, 330, warm, 0.13 * cloudA * eIntro);
        halo(0, 110, 300, warm, 0.13 * pairA * eIntro);
        halo(-46, 8, 240, warm, 0.12 * qA * eIntro);
        halo(46, 8, 240, cool, 0.12 * qA * eIntro);
        if (this.figGlow) {
          if (figA > 0.01) {
            ctx.globalAlpha = clamp(0.26 * figA * eIntro);
            ctx.drawImage(this.figGlow, -102.5, -172, 260, 360);
          }
          if (pairA > 0.01) {
            ctx.save();
            ctx.translate(PAIR.x, PAIR.y);
            ctx.scale(PAIR.s, PAIR.s);
            ctx.globalAlpha = clamp(0.24 * pairA * eIntro);
            ctx.drawImage(this.figGlow, -102.5, -172, 260, 360);
            ctx.restore();
          }
        }
      }
      if (wantGlyph && this.q) {
        const qd = this.q;
        const x0 = -qd.gw / 2;
        const y0 = qd.centerY - qd.gh / 2;
        if (qGlow > 1) {
          ctx.globalAlpha = clamp(0.07 * qA * eIntro);
          ctx.drawImage(qd.glow, x0 - qd.gw * 0.05, y0 - qd.gh * 0.04, qd.gw * 1.1, qd.gh * 1.08);
        }
        ctx.globalAlpha = clamp(0.17 * qA * eIntro);
        ctx.drawImage(qd.glow, x0, y0, qd.gw, qd.gh);
      }
      ctx.restore();
    }

    // ---- warm motes: dust → figure → word cloud → paired figure → question mark
    ctx.globalCompositeOperation = "lighter";
    const warmS = this.sprites[0];
    const hotS = this.sprites[1];
    const coolS = this.sprites[2];
    const br = 1 + 0.007 * Math.sin(t * 0.85);
    const introP = smooth(0, 0.85, intro);
    const drawCount = Math.max(1, Math.round(this.N * tier.particles));
    const drawStep = this.N / drawCount;
    for (let j = 0; j < drawCount; j++) {
      const q = this.particles[Math.floor((j + 0.5) * drawStep)];
      let x = q.dustX + Math.sin(t * 0.32 + q.ph) * 4.5;
      let y = q.dustY + Math.cos(t * 0.26 + q.ph * 1.7) * 3.5;
      const fx = q.figX + Math.sin(t * 0.55 + q.ph * 2.2) * 0.9;
      const fy = 8 + (q.figY + Math.cos(t * 0.47 + q.ph * 1.6) * 0.9 - 8) * br;
      let wG = 0;
      let wQ = 0;

      if (p > 0.165) {
        const d = q.dA * 0.03;
        wG = smooth(0.165 + d, 0.285 + d, p);
        if (wG > 0) {
          const sw = Math.sin(Math.PI * wG) * (q.r2 - 0.5) * 170;
          const ax = x;
          const ay = y;
          x = lerp(ax, fx, wG) + sw * Math.sin(q.ph + wG * 3.5);
          y = lerp(ay, fy, wG) + sw * Math.cos(q.ph + wG * 3.5);
        }
      }
      if (p > 0.405) {
        const d = q.dB * 0.03;
        const wC = smooth(0.405 + d, 0.515 + d, p);
        if (wC > 0) {
          const a = q.cloudA + q.cloudDir * t * q.cloudW;
          const cr = q.cloudR * this.cloudScale;
          const cx = Math.cos(a) * cr;
          const cy = 12 + Math.sin(a) * cr * q.cloudE + Math.sin(t * 0.3 + q.ph * 3) * 7;
          const sw = Math.sin(Math.PI * wC) * (q.r2 - 0.5) * 120;
          const ax = x;
          const ay = y;
          x = lerp(ax, cx, wC) + sw * Math.sin(q.ph * 1.7 + wC * 4);
          y = lerp(ay, cy, wC) + sw * Math.cos(q.ph * 1.7 + wC * 4);
        }
      }
      if (p > 0.61) {
        const d = q.dC * 0.028;
        const wP = smooth(0.61 + d, 0.708 + d, p);
        if (wP > 0) {
          const px = PAIR.x + fx * PAIR.s;
          const py = PAIR.y + fy * PAIR.s;
          const sw = Math.sin(Math.PI * wP) * (q.r2 - 0.5) * 110;
          const ax = x;
          const ay = y;
          x = lerp(ax, px, wP) + sw * Math.sin(q.ph * 2.1 + wP * 4);
          y = lerp(ay, py, wP) + sw * Math.cos(q.ph * 2.1 + wP * 4);
        }
      }
      if (p > 0.8) {
        const d = q.dA * 0.024;
        wQ = smooth(0.8 + d, 0.895 + d, p);
        if (wQ > 0) {
          const sw = Math.sin(Math.PI * wQ) * (q.r2 - 0.5) * 130;
          const ax = x;
          const ay = y;
          x = lerp(ax, q.qX, wQ) + sw * Math.sin(q.ph * 1.2 + wQ * 5);
          y = lerp(ay, q.qY, wQ) + sw * Math.cos(q.ph * 1.2 + wQ * 5);
          x += Math.sin(t * 1.5 + q.ph * 6) * 1.1 * wQ;
          y += Math.cos(t * 1.2 + q.ph * 8) * 1.1 * wQ;
        }
      }

      const sx = ox + x * k;
      const sy = oy + y * k;
      if (sx < -48 || sy < -48 || sx > W + 48 || sy > H + 48) continue;

      const a = q.alpha * (0.46 + 0.54 * wG) * introP * (1 - 0.2 * cloudA) * (1 - 0.16 * wQ);
      const half =
        q.size * k * (0.8 + 0.2 * wG) * (1 - 0.3 * wQ) * 2.3 * (q.orb ? 1.08 : 1);
      const spr = q.tint === 1 ? hotS : warmS;
      const cool = q.qCool ? wQ : 0;
      if (cool <= 0.004) {
        ctx.globalAlpha = clamp(a);
        ctx.drawImage(spr, sx - half, sy - half, half * 2, half * 2);
      } else if (cool >= 0.996) {
        ctx.globalAlpha = clamp(a);
        ctx.drawImage(coolS, sx - half, sy - half, half * 2, half * 2);
      } else {
        ctx.globalAlpha = clamp(a * (1 - cool));
        ctx.drawImage(spr, sx - half, sy - half, half * 2, half * 2);
        ctx.globalAlpha = clamp(a * cool);
        ctx.drawImage(coolS, sx - half, sy - half, half * 2, half * 2);
      }
    }

    // ---- words inside the cloud
    if (p > 0.395 && p < 0.675) {
      ctx.globalCompositeOperation = "source-over";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const frac = tier.words;
      let lastPx = -1;
      for (let wi = 0; wi < this.words.length; wi++) {
        if (frac < 1 && ((Math.imul(wi + 1, 2654435761) >>> 0) % 100) >= frac * 100) continue;
        const w = this.words[wi];
        const fin = smooth(0.41 + w.delay * 0.06, 0.465 + w.delay * 0.06, p);
        const fout = 1 - smooth(0.598 + w.delay * 0.02, 0.64 + w.delay * 0.02, p);
        const wa = fin * fout * w.alpha;
        if (wa < 0.012) continue;
        const ang = w.a + w.dir * t * w.w;
        const wx = Math.cos(ang) * w.rDraw;
        const wy = 14 + Math.sin(ang) * w.rDraw * w.e + w.yOff + Math.sin(t * 0.35 + w.a * 2) * 5;
        const sx = ox + wx * k;
        const sy = oy + wy * k;
        if (sx < -180 || sx > W + 180 || sy < -60 || sy > H + 60) continue;
        const px = Math.max(6, Math.round(w.size * k * 2) / 2);
        if (px !== lastPx) {
          ctx.font = `italic ${px}px ${this.serif}`;
          lastPx = px;
        }
        ctx.fillStyle = w.hot ? "#fff4e4" : "#ffe0b8";
        ctx.globalAlpha = clamp(wa);
        ctx.fillText(w.text, sx, sy);
      }
    }

    // ---- the visitor on the glass: a cool outline, mirror of the same figure
    const pairVis = smooth(0.695, 0.765, p) * (1 - smooth(0.8, 0.855, p));
    if (pairVis > 0.01) {
      ctx.globalCompositeOperation = "lighter";
      const dotCount = Math.max(1, Math.round(this.outline.length * tier.dots));
      const dotStep = this.outline.length / dotCount;
      for (let j = 0; j < dotCount; j++) {
        const d = this.outline[Math.floor((j + 0.5) * dotStep)];
        const gate = smooth(0.695 + d.order * 0.055, 0.722 + d.order * 0.055, p);
        if (gate <= 0.012) continue;
        const fx = d.x + Math.sin(t * 0.5 + d.ph) * 0.45;
        const fy = 8 + (d.y + Math.cos(t * 0.42 + d.ph * 1.3) * 0.45 - 8) * br;
        const cx = PAIR_MIRROR_X - fx * PAIR.s;
        const cy = PAIR.y + fy * PAIR.s;
        const sx = ox + cx * k;
        const sy = oy + cy * k;
        if (sx < -24 || sy < -24 || sx > W + 24 || sy > H + 24) continue;
        const tw = 0.8 + 0.2 * Math.sin(t * 1.7 + d.ph * 3);
        const half = (d.orb ? 2.1 : 1.3) * k * 2.3;
        ctx.globalAlpha = clamp(pairVis * gate * (d.orb ? 0.95 : 0.7) * tw);
        ctx.drawImage(coolS, sx - half, sy - half, half * 2, half * 2);
      }
    }

    // ---- soft veil at the frame edge on small screens (one baked mask blit)
    if (this.featherMask) {
      ctx.restore();
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = 1;
      ctx.drawImage(this.featherMask, 0, 0);
      ctx.restore();
      return;
    }
    ctx.restore();
  }

  private drawMotes(t: number, eIntro: number, frac: number) {
    const count = Math.round(this.motes.length * frac);
    if (count <= 0) return;
    const { ctx, ap } = this;
    if (ap.w < 2 || ap.h < 2) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const spr = this.sprites[0];
    const step = this.motes.length / count;
    for (let j = 0; j < count; j++) {
      const m = this.motes[Math.floor((j + 0.5) * step)];
      const yy = (((m.y - t * m.v) % 1) + 1) % 1;
      const sx = ap.x + m.x * ap.w + Math.sin(t * 0.18 + m.ph) * 14;
      const sy = ap.y + yy * ap.h;
      const half = m.r * 2.4;
      ctx.globalAlpha = clamp(m.alpha * eIntro * (0.6 + 0.4 * Math.sin(t * 0.5 + m.ph * 3)));
      ctx.drawImage(spr, sx - half, sy - half, half * 2, half * 2);
    }
    ctx.restore();
  }
}
