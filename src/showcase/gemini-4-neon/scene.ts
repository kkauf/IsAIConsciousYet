import type { RecordEvent } from "../types";

export type PreparedEvent = {
  date: string;
  mention: boolean;
  /** Normalized chronological position in [0, 1] */
  t: number;
};

export type SceneData = {
  events: PreparedEvent[];
  caseCount: number;
  mentionCount: number;
  firstLabel: string;
  lastLabel: string;
  sinceYear: string;
  nowYear: string;
};

export type SceneFrame = {
  /** Normalized scroll progress through hero in [0, 1] */
  progress: number;
  /** Elapsed animation time in seconds */
  time: number;
  /** Smoothed pointer position in [-1, 1] */
  pointerX: number;
  pointerY: number;
};

const SHORT_MONTH = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function parseIsoMs(iso: string): number {
  const ms = Date.parse(`${iso}T12:00:00Z`);
  return Number.isFinite(ms) ? ms : Date.UTC(2026, 0, 1, 12);
}

export function prepareSceneData(
  events: RecordEvent[],
  since: string,
  now: string,
): SceneData {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
  const caseCount = sorted.filter((e) => !e.mention).length;
  const mentionCount = sorted.filter((e) => e.mention).length;

  const firstIso = sorted[0]?.date ?? since;
  const lastIso =
    sorted.length > 0 && sorted[sorted.length - 1].date > now
      ? sorted[sorted.length - 1].date
      : now;

  const startMs = parseIsoMs(firstIso);
  const endMs = Math.max(startMs + 86_400_000, parseIsoMs(lastIso));
  const span = endMs - startMs;

  const dayCounts = new Map<string, number>();
  for (const e of sorted) {
    dayCounts.set(e.date, (dayCounts.get(e.date) ?? 0) + 1);
  }
  const daySeen = new Map<string, number>();

  const prepared: PreparedEvent[] = sorted.map((e) => {
    const base = (parseIsoMs(e.date) - startMs) / span;
    const count = dayCounts.get(e.date) ?? 1;
    const idx = daySeen.get(e.date) ?? 0;
    daySeen.set(e.date, idx + 1);
    const offset = count > 1 ? (idx / (count - 1) - 0.5) * 0.012 : 0;
    return {
      date: e.date,
      mention: e.mention,
      t: clamp(base + offset, 0.01, 0.99),
    };
  });

  return {
    events: prepared,
    caseCount,
    mentionCount,
    firstLabel: SHORT_MONTH.format(new Date(startMs)).replace("Sept", "Sep"),
    lastLabel: SHORT_MONTH.format(new Date(endMs)).replace("Sept", "Sep"),
    sinceYear: firstIso.slice(0, 4),
    nowYear: lastIso.slice(0, 4),
  };
}

function clamp(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function mixRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** WCAG 2.1 relative luminance of the current scene background, used to switch rail tone at >= 3:1 contrast. */
export function backgroundLuminance(p: number): number {
  const [r, g, b] = backgroundForProgress(p);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

/** Exact stepped 90-degree architectural contour points (right half, top to bottom) for sharp shadows. */
const MECH_STEPS: readonly [number, number][] = [
  [0.19, -0.88],
  [0.19, -0.78],
  [0.4, -0.78],
  [0.4, -0.54],
  [0.64, -0.54],
  [0.64, -0.26],
  [0.86, -0.26],
  [0.86, -0.06],
  [0.72, -0.06],
  [0.72, 0.06],
  [0.86, 0.06],
  [0.86, 0.26],
  [0.64, 0.26],
  [0.64, 0.54],
  [0.4, 0.54],
  [0.4, 0.78],
  [0.19, 0.78],
  [0.19, 0.88],
];

/** Continuous mechanical X-width function matching MECH_STEPS for the 3D sculpture rings. */
function mechProfile(y: number): number {
  const ay = Math.abs(y);
  const slot = 1 - smoothstep(0.055, 0.072, ay);
  const s1 = smoothstep(0.248, 0.272, ay);
  const s2 = smoothstep(0.528, 0.552, ay);
  const s3 = smoothstep(0.768, 0.792, ay);

  let w = lerp(0.86, 0.64, s1);
  w = lerp(w, 0.4, s2);
  w = lerp(w, 0.19, s3);
  w = lerp(w, 0.72, slot);
  return w;
}

/** Continuous breathing organic Z-width function for the living side of the 3D sculpture. */
function organicProfile(y: number, time: number, phaseShift = 0): number {
  const ny = clamp(y / 0.88, -1, 1);
  const base = 0.86 * Math.pow(Math.max(0, 1 - ny * ny), 0.54);
  const swell = 1 + 0.1 * Math.cos(ny * 2.9) - 0.04 * Math.sin(ny * 1.4);
  const breath =
    0.058 * Math.sin(time * 1.15 - ny * 1.7 + phaseShift) +
    0.022 * Math.cos(time * 0.68 + ny * 2.1 - phaseShift * 0.65);
  return base * swell * (1 + breath);
}

/** Trace a razor-sharp 90-degree stepped rectilinear silhouette onto the active path. */
function traceMechSilhouette(ctx: CanvasRenderingContext2D, scale: number): void {
  ctx.beginPath();
  for (let i = 0; i < MECH_STEPS.length; i++) {
    const [x, y] = MECH_STEPS[i];
    if (i === 0) ctx.moveTo(-x * scale, y * scale);
    else ctx.lineTo(-x * scale, y * scale);
  }
  for (let i = MECH_STEPS.length - 1; i >= 0; i--) {
    const [x, y] = MECH_STEPS[i];
    ctx.lineTo(x * scale, y * scale);
  }
  ctx.closePath();
}

/** Trace a liquid-smooth 72-point organic breathing loop onto the active path. */
function traceOrganicLoop(
  ctx: CanvasRenderingContext2D,
  scale: number,
  time: number,
  phase: number,
): void {
  const N = 72;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const theta = (i / N) * Math.PI * 2;
    const ny = Math.sin(theta);
    const cosT = Math.cos(theta);
    const swell = 1 + 0.1 * Math.cos(ny * 2.9) - 0.04 * Math.sin(ny * 1.4);
    const breath =
      0.058 * Math.sin(time * 1.15 - ny * 1.7 + phase) +
      0.022 * Math.cos(time * 0.68 + ny * 2.1 - phase * 0.65);
    const rx = 0.84 * swell * (1 + breath);
    const ry = 0.9 * (1 + 0.028 * Math.sin(time * 1.15 + phase));
    const px = cosT * rx * scale;
    const py = ny * ry * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function signedPow(v: number, exp: number): number {
  return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), exp);
}

// Geometry resolution (rich sculptural density while remaining <2ms/frame on phones)
const RINGS = 27;
const SEGS = 36;
const MERIDIANS = 8;

const Y_LEVELS: number[] = Array.from(
  { length: RINGS },
  (_, i) => -0.88 + (i / (RINGS - 1)) * 1.76,
);

const ANGLES: number[] = Array.from(
  { length: SEGS + 1 },
  (_, i) => (i / SEGS) * Math.PI * 2,
);

const COS_TABLE = ANGLES.map((a) => Math.cos(a));
const SIN_TABLE = ANGLES.map((a) => Math.sin(a));
const SCOS_TABLE = COS_TABLE.map((c) => signedPow(c, 0.2));
const SSIN_TABLE = SIN_TABLE.map((s) => signedPow(s, 0.2));

const COLOR_DAY: readonly [number, number, number] = [236, 231, 221];
const COLOR_DUSK: readonly [number, number, number] = [19, 20, 24];
const COLOR_ROOM: readonly [number, number, number] = [10, 11, 14];
const COLOR_RECORD: readonly [number, number, number] = [5, 6, 8];
const COLOR_BLACK: readonly [number, number, number] = [0, 0, 0];

export function backgroundForProgress(p: number): [number, number, number] {
  if (p < 0.19) return [...COLOR_DAY];
  if (p < 0.28) return mixRgb(COLOR_DAY, COLOR_DUSK, smoothstep(0.19, 0.28, p));
  if (p < 0.48) return mixRgb(COLOR_DUSK, COLOR_ROOM, smoothstep(0.42, 0.48, p));
  if (p < 0.72) return mixRgb(COLOR_ROOM, COLOR_RECORD, smoothstep(0.66, 0.72, p));
  return mixRgb(COLOR_RECORD, COLOR_BLACK, smoothstep(0.84, 0.92, p));
}

export function computeActWeights(p: number): {
  opacities: [number, number, number, number, number];
  activeIndex: number;
} {
  const a1 = 1 - smoothstep(0.15, 0.2, p);
  const a2 = smoothstep(0.27, 0.31, p) * (1 - smoothstep(0.41, 0.45, p));
  const a3 = smoothstep(0.46, 0.5, p) * (1 - smoothstep(0.66, 0.7, p));
  const a4 = smoothstep(0.71, 0.75, p) * (1 - smoothstep(0.84, 0.88, p));
  const a5 = smoothstep(0.88, 0.92, p);

  const opacities: [number, number, number, number, number] = [a1, a2, a3, a4, a5];
  let activeIndex = 0;
  let best = opacities[0];
  for (let i = 1; i < 5; i++) {
    if (opacities[i] > best) {
      best = opacities[i];
      activeIndex = i;
    }
  }
  return { opacities, activeIndex };
}

export const ACT_TARGETS: readonly number[] = [0, 0.36, 0.58, 0.795, 0.965];

type RecordCacheKey = {
  width: number;
  height: number;
  dpr: number;
  data: SceneData | null;
  sweepBucket: number;
  cx: number;
  cy: number;
  font: string;
};

export class TwoLightsRenderer {
  private grainPattern: CanvasPattern | null = null;
  private sansFont = "system-ui, Helvetica, Arial, sans-serif";
  private projX = new Float32Array(RINGS * (SEGS + 1));
  private projY = new Float32Array(RINGS * (SEGS + 1));
  private projZ = new Float32Array(RINGS * (SEGS + 1));

  // Offscreen cache for Act IV's event rays so per-frame cost is O(1) regardless of event count
  private recordCanvas: HTMLCanvasElement | null = null;
  private recordCtx: CanvasRenderingContext2D | null = null;
  private recordKey: RecordCacheKey = {
    width: 0,
    height: 0,
    dpr: 0,
    data: null,
    sweepBucket: -1,
    cx: 0,
    cy: 0,
    font: "",
  };

  // Cached gradients for the central aura and lower scrim in steady-state dark acts
  private auraGrad: CanvasGradient | null = null;
  private auraKey = "";
  private scrimGrad: CanvasGradient | null = null;
  private scrimKey = "";

  setSansFont(fontFamily: string): void {
    if (fontFamily.trim()) this.sansFont = fontFamily.trim();
  }

  private ensureGrain(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.grainPattern) return this.grainPattern;
    if (typeof document === "undefined") return null;
    const tile = document.createElement("canvas");
    tile.width = 96;
    tile.height = 96;
    const g = tile.getContext("2d");
    if (!g) return null;
    const img = g.createImageData(96, 96);
    let seed = 4219;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 15;
    }
    g.putImageData(img, 0, 0);
    this.grainPattern = ctx.createPattern(tile, "repeat");
    return this.grainPattern;
  }

  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dpr: number,
    data: SceneData,
    frame: SceneFrame,
  ): void {
    const { progress: p, time, pointerX, pointerY } = frame;
    const isCompact = height < 460;
    const isPortraitPhone = width < 720 && !isCompact;

    // 1. Background ground
    const [br, bg, bb] = backgroundForProgress(p);
    ctx.fillStyle = `rgb(${br | 0}, ${bg | 0}, ${bb | 0})`;
    ctx.fillRect(0, 0, width, height);

    const dayAmount = 1 - smoothstep(0.18, 0.28, p);
    const organic = smoothstep(0.22, 0.44, p);
    const roomOn = smoothstep(0.4, 0.5, p) * (1 - smoothstep(0.67, 0.74, p));
    const slipGhost = smoothstep(0.25, 0.36, p) * (1 - smoothstep(0.44, 0.5, p));
    const recordOn = smoothstep(0.68, 0.76, p) * (1 - smoothstep(0.85, 0.91, p));
    const recordSweep = smoothstep(0.7, 0.83, p);
    const seamCollapse = smoothstep(0.86, 0.94, p);

    // Sunlit warm gallery wash during Act 1
    if (dayAmount > 0.01) {
      const sun = ctx.createRadialGradient(
        width * 0.14,
        height * 0.1,
        10,
        width * 0.42,
        height * 0.45,
        Math.max(width, height) * 0.95,
      );
      sun.addColorStop(0, `rgba(255, 252, 245, ${(0.58 * dayAmount).toFixed(3)})`);
      sun.addColorStop(0.55, "rgba(236, 231, 221, 0)");
      sun.addColorStop(1, `rgba(178, 169, 154, ${(0.24 * dayAmount).toFixed(3)})`);
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, width, height);
    }

    // Tactile plaster/darkroom film grain
    const grain = this.ensureGrain(ctx);
    if (grain && seamCollapse < 0.95) {
      ctx.save();
      ctx.globalAlpha = lerp(0.5, 0.34, 1 - dayAmount) * (1 - seamCollapse * 0.85);
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Sculpture placement & scale tailored for desktop, portrait phone, and compact landscape
    const act1CenterX = isPortraitPhone
      ? width * 0.46
      : isCompact
        ? width * 0.73
        : width * 0.65;
    const act1CenterY = isPortraitPhone
      ? height * 0.365
      : isCompact
        ? height * 0.57
        : height * 0.49;
    const midCenterX = width * 0.5;
    const midCenterY = isPortraitPhone
      ? height * 0.37
      : isCompact
        ? height * 0.33
        : height * 0.43;
    const recordCenterY = isPortraitPhone
      ? height * 0.29
      : isCompact
        ? height * 0.21
        : height * 0.34;
    const seamCenterY = isPortraitPhone ? height * 0.42 : height * 0.46;

    const toCenter = smoothstep(0.18, 0.34, p);
    const toRecord = smoothstep(0.68, 0.76, p);
    const toSeam = smoothstep(0.86, 0.94, p);

    const cx = lerp(act1CenterX, midCenterX, toCenter);
    let cy = lerp(act1CenterY, midCenterY, toCenter);
    cy = lerp(cy, recordCenterY, toRecord);
    cy = lerp(cy, seamCenterY, toSeam);

    const baseDim = isPortraitPhone
      ? Math.min(width * 0.275, height * 0.145)
      : isCompact
        ? Math.min(width * 0.105, height * 0.24)
        : Math.min(width * 0.142, height * 0.245);
    const roomScaleFactor = isPortraitPhone ? 0.66 : isCompact ? 0.82 : 0.93;
    const scale =
      baseDim *
      lerp(1.04, roomScaleFactor, roomOn) *
      lerp(1, isPortraitPhone ? 0.72 : isCompact ? 0.62 : 0.64, toRecord) *
      lerp(1, 0.85, toSeam);

    // 2. Act 1 architectural daylight corner & single mechanical shadow
    if (dayAmount > 0.01) {
      this.drawDaylightChamber(
        ctx,
        width,
        height,
        cx,
        cy,
        scale,
        dayAmount,
        pointerX,
        pointerY,
        time,
        isPortraitPhone,
        isCompact,
      );
    }

    // 3. Act 2 dusk double-exposure ghost shadow
    if (slipGhost > 0.01) {
      this.drawSlipShadow(ctx, cx, cy, scale, slipGhost, organic, time, isPortraitPhone);
    }

    // 4. Act 3 Gallery Corner + Two Opposing Lights + Simultaneous Shadows
    if (roomOn > 0.01) {
      this.drawTwoLightsChamber(
        ctx,
        width,
        height,
        cx,
        cy,
        scale,
        roomOn,
        time,
        pointerX,
        pointerY,
        isPortraitPhone,
        isCompact,
      );
    }

    // 5. Act 4 Chronological Light Rays from HeroProps.events (offscreen cached — O(1) per frame)
    if (recordOn > 0.01) {
      this.drawEventRays(
        ctx,
        width,
        height,
        dpr,
        cx,
        cy,
        data,
        recordOn,
        recordSweep,
        time,
        isPortraitPhone,
        isCompact,
      );
    }

    // 6. Central 3D Dual-Projection Sculpture
    if (seamCollapse < 0.995) {
      this.drawSculpture(
        ctx,
        cx,
        cy,
        scale,
        dayAmount,
        organic,
        roomOn,
        recordOn,
        seamCollapse,
        time,
        pointerX,
        pointerY,
      );
    }

    // 7. Act 5 Quiet Vertical Seam parting cleanly around the closing words
    if (seamCollapse > 0.05) {
      this.drawClosingSeam(ctx, width, height, seamCollapse, time, isPortraitPhone, isCompact);
    }

    // 8. Soft edge-to-edge lower reading scrim in Acts 2-4 (cached across steady-state frames)
    const lowerScrim = smoothstep(0.26, 0.32, p) * (1 - smoothstep(0.84, 0.9, p));
    if (lowerScrim > 0.01) {
      const scrimTop = Math.round(height * (isPortraitPhone ? 0.64 : isCompact ? 0.62 : 0.69));
      const key = `${scrimTop}|${height}|${br | 0}|${bg | 0}|${bb | 0}|${Math.round(lowerScrim * 40)}`;
      if (key !== this.scrimKey || !this.scrimGrad) {
        const grad = ctx.createLinearGradient(0, scrimTop, 0, height);
        grad.addColorStop(0, `rgba(${br | 0}, ${bg | 0}, ${bb | 0}, 0)`);
        grad.addColorStop(0.55, `rgba(${br | 0}, ${bg | 0}, ${bb | 0}, ${(0.72 * lowerScrim).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${br | 0}, ${bg | 0}, ${bb | 0}, ${(0.92 * lowerScrim).toFixed(3)})`);
        this.scrimGrad = grad;
        this.scrimKey = key;
      }
      ctx.fillStyle = this.scrimGrad;
      ctx.fillRect(0, scrimTop, width, height - scrimTop);
    }
  }

  private drawDaylightChamber(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    scale: number,
    alpha: number,
    pointerX: number,
    pointerY: number,
    time: number,
    isPortraitPhone: boolean,
    isCompact: boolean,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;

    const wallY = cy + scale * 1.18;
    ctx.strokeStyle = "rgba(38, 34, 29, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, wallY);
    ctx.lineTo(width, wallY);
    ctx.stroke();

    const cornerX = isPortraitPhone ? width * 0.5 : isCompact ? width * 0.56 : width * 0.515;
    const cornerTop = isPortraitPhone ? 132 : isCompact ? 76 : 88;
    if (wallY > cornerTop + 8) {
      const cornerGrad = ctx.createLinearGradient(0, cornerTop, 0, wallY);
      cornerGrad.addColorStop(0, "rgba(38, 34, 29, 0)");
      cornerGrad.addColorStop(0.22, "rgba(38, 34, 29, 0.09)");
      cornerGrad.addColorStop(1, "rgba(38, 34, 29, 0.11)");
      ctx.strokeStyle = cornerGrad;
      ctx.beginPath();
      ctx.moveTo(cornerX, cornerTop);
      ctx.lineTo(cornerX, wallY);
      ctx.stroke();
    }

    const shX = cx + scale * ((isPortraitPhone ? 0.52 : isCompact ? 0.58 : 0.66) - pointerX * 0.15);
    const shY = cy + scale * (0.14 - pointerY * 0.08);
    const shScale = scale * 1.02;

    ctx.save();
    ctx.translate(shX, shY);

    const halo = ctx.createRadialGradient(0, 0, shScale * 0.12, 0, 0, shScale * 1.32);
    halo.addColorStop(0, "rgba(28, 25, 21, 0.11)");
    halo.addColorStop(0.65, "rgba(28, 25, 21, 0.04)");
    halo.addColorStop(1, "rgba(28, 25, 21, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, shScale * 1.32, 0, Math.PI * 2);
    ctx.fill();

    traceMechSilhouette(ctx, shScale);
    ctx.fillStyle = "rgba(34, 30, 25, 0.135)";
    ctx.fill();

    ctx.strokeStyle = "rgba(34, 30, 25, 0.15)";
    ctx.lineWidth = 0.85;
    for (const col of [-0.52, -0.22, 0.22, 0.52]) {
      const x = col * shScale;
      const maxY = Math.abs(col) > 0.45 ? 0.52 : 0.76;
      ctx.beginPath();
      ctx.moveTo(x, -maxY * shScale);
      ctx.lineTo(x, maxY * shScale);
      ctx.stroke();
    }

    const tick = (Math.floor(time * 1.2) % 5) - 2;
    ctx.fillStyle = "rgba(34, 30, 25, 0.34)";
    ctx.fillRect(-0.19 * shScale, tick * 0.22 * shScale - 1.5, 0.38 * shScale, 3);

    ctx.restore();
    ctx.restore();
  }

  private drawSlipShadow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scale: number,
    alpha: number,
    organic: number,
    time: number,
    isPortraitPhone: boolean,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;

    const spread = scale * ((isPortraitPhone ? 0.34 : 0.38) + organic * (isPortraitPhone ? 0.32 : 0.44));

    ctx.save();
    ctx.translate(cx - spread, cy);
    traceMechSilhouette(ctx, scale * 0.92);
    ctx.strokeStyle = "rgba(155, 198, 245, 0.34)";
    ctx.lineWidth = 1.05;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(cx + spread, cy);
    const glow = ctx.createRadialGradient(0, 0, scale * 0.08, 0, 0, scale * 1.2);
    glow.addColorStop(0, "rgba(242, 184, 126, 0.2)");
    glow.addColorStop(1, "rgba(242, 184, 126, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, scale * 1.2, 0, Math.PI * 2);
    ctx.fill();

    traceOrganicLoop(ctx, scale * 0.92, time, 0);
    ctx.strokeStyle = "rgba(246, 194, 140, 0.44)";
    ctx.lineWidth = 1.15;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawTwoLightsChamber(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    scale: number,
    alpha: number,
    time: number,
    pointerX: number,
    pointerY: number,
    isPortraitPhone: boolean,
    isCompact: boolean,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;

    const cornerX = cx + pointerX * (isPortraitPhone ? 5 : 14);
    const floorY = cy + scale * (isPortraitPhone ? 1.46 : isCompact ? 1.26 : 1.24);
    const topY = Math.max(10, cy - scale * (isPortraitPhone ? 1.52 : isCompact ? 1.25 : 1.38));

    const wallOffset = isPortraitPhone
      ? width * 0.345
      : isCompact
        ? Math.min(width * 0.275, 260)
        : Math.min(width * 0.3, 420);
    const leftX = cx - wallOffset;
    const rightX = cx + wallOffset;
    const wallY = cy - (isPortraitPhone ? 2 : isCompact ? 2 : 6) + pointerY * 4;
    const wallScale = scale * (isPortraitPhone ? 0.72 : isCompact ? 0.88 : 0.93);

    // 1. Minimalist architectural 90-degree gallery corner
    ctx.strokeStyle = "rgba(236, 232, 225, 0.11)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cornerX, topY);
    ctx.lineTo(cornerX, floorY);
    ctx.moveTo(cornerX, floorY);
    ctx.lineTo(0, floorY + (isPortraitPhone ? 36 : isCompact ? 28 : 86));
    ctx.moveTo(cornerX, floorY);
    ctx.lineTo(width, floorY + (isPortraitPhone ? 36 : isCompact ? 28 : 86));
    ctx.moveTo(cornerX, topY);
    ctx.lineTo(0, Math.max(0, topY - (isPortraitPhone ? 22 : isCompact ? 16 : 52)));
    ctx.moveTo(cornerX, topY);
    ctx.lineTo(width, Math.max(0, topY - (isPortraitPhone ? 22 : isCompact ? 16 : 52)));
    ctx.stroke();

    // 2. Soft feathered crossing light cones
    const beamLeftEnd = Math.max(0, leftX - wallScale * 1.45);
    const beamIce = ctx.createLinearGradient(cx + scale * 0.5, cy, beamLeftEnd, wallY);
    beamIce.addColorStop(0, "rgba(155, 198, 245, 0)");
    beamIce.addColorStop(0.28, "rgba(155, 198, 245, 0.045)");
    beamIce.addColorStop(0.68, "rgba(155, 198, 245, 0.085)");
    beamIce.addColorStop(1, "rgba(155, 198, 245, 0)");
    ctx.fillStyle = beamIce;
    ctx.beginPath();
    ctx.moveTo(cx + scale * 0.45, cy - scale * 0.52);
    ctx.lineTo(beamLeftEnd, wallY - wallScale * 1.28);
    ctx.lineTo(beamLeftEnd, wallY + wallScale * 1.28);
    ctx.lineTo(cx + scale * 0.45, cy + scale * 0.52);
    ctx.closePath();
    ctx.fill();

    const beamRightEnd = Math.min(width, rightX + wallScale * 1.45);
    const beamWarm = ctx.createLinearGradient(cx - scale * 0.5, cy, beamRightEnd, wallY);
    beamWarm.addColorStop(0, "rgba(242, 184, 126, 0)");
    beamWarm.addColorStop(0.28, "rgba(242, 184, 126, 0.045)");
    beamWarm.addColorStop(0.68, "rgba(242, 184, 126, 0.09)");
    beamWarm.addColorStop(1, "rgba(242, 184, 126, 0)");
    ctx.fillStyle = beamWarm;
    ctx.beginPath();
    ctx.moveTo(cx - scale * 0.45, cy - scale * 0.52);
    ctx.lineTo(beamRightEnd, wallY - wallScale * 1.28);
    ctx.lineTo(beamRightEnd, wallY + wallScale * 1.28);
    ctx.lineTo(cx - scale * 0.45, cy + scale * 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.setLineDash([2.5, 6]);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = "rgba(155, 198, 245, 0.2)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - scale * 0.88);
    ctx.lineTo(leftX, wallY - wallScale * 0.88);
    ctx.moveTo(cx, cy + scale * 0.88);
    ctx.lineTo(leftX, wallY + wallScale * 0.88);
    ctx.stroke();

    ctx.strokeStyle = "rgba(242, 184, 126, 0.2)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - scale * 0.88);
    ctx.lineTo(rightX, wallY - wallScale * 0.88);
    ctx.moveTo(cx, cy + scale * 0.88);
    ctx.lineTo(rightX, wallY + wallScale * 0.88);
    ctx.stroke();
    ctx.restore();

    // 3. LEFT WALL SHADOW — Projection I: MECHANISM
    ctx.save();
    ctx.translate(leftX, wallY);
    ctx.transform(0.84, -0.09, 0, 1, 0, 0);

    const leftPool = ctx.createRadialGradient(0, 0, wallScale * 0.12, 0, 0, wallScale * 1.38);
    leftPool.addColorStop(0, "rgba(155, 198, 245, 0.19)");
    leftPool.addColorStop(0.62, "rgba(155, 198, 245, 0.055)");
    leftPool.addColorStop(1, "rgba(155, 198, 245, 0)");
    ctx.fillStyle = leftPool;
    ctx.beginPath();
    ctx.arc(0, 0, wallScale * 1.38, 0, Math.PI * 2);
    ctx.fill();

    traceMechSilhouette(ctx, wallScale);
    ctx.fillStyle = "rgba(128, 178, 238, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(178, 214, 255, 0.86)";
    ctx.lineWidth = 1.25;
    ctx.stroke();

    for (const s of [0.64, 0.34]) {
      traceMechSilhouette(ctx, wallScale * s);
      ctx.strokeStyle = s > 0.5 ? "rgba(168, 206, 248, 0.42)" : "rgba(196, 224, 255, 0.56)";
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(168, 206, 248, 0.3)";
    ctx.lineWidth = 0.75;
    for (const gy of [-0.54, -0.26, 0, 0.26, 0.54]) {
      const w = mechProfile(gy) * wallScale;
      ctx.beginPath();
      ctx.moveTo(-w, gy * wallScale);
      ctx.lineTo(w, gy * wallScale);
      ctx.stroke();
    }
    for (const gx of [-0.4, -0.19, 0, 0.19, 0.4]) {
      const spanY = Math.abs(gx) > 0.35 ? 0.54 : Math.abs(gx) > 0.15 ? 0.78 : 0.88;
      ctx.beginPath();
      ctx.moveTo(gx * wallScale, -spanY * wallScale);
      ctx.lineTo(gx * wallScale, spanY * wallScale);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(196, 224, 255, 0.65)";
    for (const gx of [-0.4, 0.4]) {
      for (const gy of [-0.54, -0.26, 0.26, 0.54]) {
        ctx.fillRect(gx * wallScale - 1.2, gy * wallScale - 1.2, 2.4, 2.4);
      }
    }

    const stepIdx = (Math.floor(time * 2.2) % (RINGS - 4)) + 2;
    const stepY = Y_LEVELS[stepIdx];
    const stepW = mechProfile(stepY) * wallScale;
    ctx.strokeStyle = "rgba(218, 236, 255, 0.92)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-stepW, stepY * wallScale);
    ctx.lineTo(stepW, stepY * wallScale);
    ctx.stroke();

    const box = wallScale * 0.115;
    ctx.fillStyle = "rgba(202, 228, 255, 0.9)";
    ctx.fillRect(-box * 0.5, -box * 0.5, box, box);

    ctx.restore();

    // 4. RIGHT WALL SHADOW — Projection II: PRESENCE
    ctx.save();
    ctx.translate(rightX, wallY);
    ctx.transform(0.84, 0.09, 0, 1, 0, 0);

    const pulse = 0.5 + 0.5 * Math.sin(time * 1.15);

    const rightPool = ctx.createRadialGradient(
      0,
      0,
      wallScale * 0.06,
      0,
      0,
      wallScale * (1.3 + pulse * 0.14),
    );
    rightPool.addColorStop(0, `rgba(248, 196, 138, ${(0.29 + pulse * 0.08).toFixed(3)})`);
    rightPool.addColorStop(0.55, "rgba(242, 178, 118, 0.09)");
    rightPool.addColorStop(1, "rgba(242, 178, 118, 0)");
    ctx.fillStyle = rightPool;
    ctx.beginPath();
    ctx.arc(0, 0, wallScale * 1.48, 0, Math.PI * 2);
    ctx.fill();

    const organicLayers: readonly [number, number, string, string, number][] = [
      [1.0, 0, "rgba(252, 204, 150, 0.88)", "rgba(242, 180, 120, 0.13)", 1.3],
      [0.74, -0.6, "rgba(248, 198, 144, 0.56)", "rgba(242, 180, 120, 0.075)", 1.0],
      [0.48, -1.2, "rgba(255, 218, 174, 0.68)", "rgba(250, 198, 146, 0.11)", 1.0],
      [0.24, -1.8, "rgba(255, 236, 210, 0.85)", "rgba(255, 224, 188, 0.24)", 1.0],
    ];

    for (const [layerScale, phase, strokeColor, fillColor, lw] of organicLayers) {
      traceOrganicLoop(ctx, wallScale * layerScale, time, phase);
      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    const coreR = wallScale * (0.088 + 0.028 * pulse);
    const coreGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR * 2.3);
    coreGrad.addColorStop(0, "rgba(255, 242, 224, 0.94)");
    coreGrad.addColorStop(0.48, "rgba(248, 196, 138, 0.45)");
    coreGrad.addColorStop(1, "rgba(248, 196, 138, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 5. Gallery plate captions below each wall shadow (11px minimum across all viewports)
    const labelY = wallY + wallScale * 1.1 + (isPortraitPhone ? 12 : isCompact ? 7 : 18);
    ctx.font = `500 11px ${this.sansFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(168, 206, 248, 0.85)";
    ctx.fillText(isPortraitPhone ? "MECHANISM" : "LEFT LIGHT · MECHANISM", leftX, labelY);
    ctx.fillStyle = "rgba(246, 196, 146, 0.88)";
    ctx.fillText(isPortraitPhone ? "PRESENCE" : "RIGHT LIGHT · PRESENCE", rightX, labelY);

    ctx.restore();
  }

  /**
   * Renders Act IV's chronological event rays into an offscreen cached layer using at most
   * 3 shared gradients total (1 halo + 1 bone ray gradient + 1 amber ray gradient), regardless
   * of event count. Steady-state frames perform a single O(1) drawImage call with 0 gradients.
   */
  private rebuildRecordLayer(
    width: number,
    height: number,
    dpr: number,
    cx: number,
    cy: number,
    data: SceneData,
    sweep: number,
    isPortraitPhone: boolean,
    isCompact: boolean,
  ): void {
    if (typeof document === "undefined") return;
    if (!this.recordCanvas) {
      this.recordCanvas = document.createElement("canvas");
      this.recordCtx = this.recordCanvas.getContext("2d");
    }
    const off = this.recordCanvas;
    const g = this.recordCtx;
    if (!off || !g) return;

    const pixelW = Math.max(1, Math.round(width * dpr));
    const pixelH = Math.max(1, Math.round(height * dpr));
    if (off.width !== pixelW || off.height !== pixelH) {
      off.width = pixelW;
      off.height = pixelH;
    }

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);

    const padX = isPortraitPhone ? 24 : isCompact ? 32 : Math.max(64, width * 0.09);
    const spanW = Math.max(1, width - padX * 2);
    const axisY = isPortraitPhone ? height * 0.54 : isCompact ? height * 0.48 : height * 0.61;

    // 1. Single convergence halo inside the unresolved central object (1 gradient)
    const haloR = isPortraitPhone ? 88 : isCompact ? 62 : 138;
    const convergeGlow = g.createRadialGradient(cx, cy, 4, cx, cy, haloR);
    convergeGlow.addColorStop(0, `rgba(236, 232, 225, ${(0.11 * sweep).toFixed(3)})`);
    convergeGlow.addColorStop(0.55, `rgba(227, 169, 75, ${(0.05 * sweep).toFixed(3)})`);
    convergeGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = convergeGlow;
    g.beginPath();
    g.arc(cx, cy, haloR, 0, Math.PI * 2);
    g.fill();

    // Horizontal chronological baseline
    g.strokeStyle = "rgba(236, 232, 225, 0.22)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(padX, axisY);
    g.lineTo(padX + spanW, axisY);
    g.stroke();

    // Endpoint labels from real HeroProps dates (11px minimum)
    g.font = `500 11px ${this.sansFont}`;
    g.fillStyle = "rgba(162, 158, 151, 0.9)";
    g.textBaseline = "top";
    g.textAlign = "left";
    g.fillText(data.firstLabel.toUpperCase(), padX, axisY + (isCompact ? 7 : 12));
    g.textAlign = "right";
    g.fillText(data.lastLabel.toUpperCase(), padX + spanW, axisY + (isCompact ? 7 : 12));

    // 2. Two shared vertical gradients cover ALL event rays (case files + mentions)
    // Because every ray runs from y = axisY to y = cy, a vertical gradient evaluates identically along each ray.
    const caseRayGrad = g.createLinearGradient(0, axisY, 0, cy);
    caseRayGrad.addColorStop(0, "rgba(236, 232, 225, 0.48)");
    caseRayGrad.addColorStop(0.75, "rgba(236, 232, 225, 0.15)");
    caseRayGrad.addColorStop(1, "rgba(236, 232, 225, 0)");

    const mentionRayGrad = g.createLinearGradient(0, axisY, 0, cy);
    mentionRayGrad.addColorStop(0, "rgba(227, 169, 75, 0.43)");
    mentionRayGrad.addColorStop(0.75, "rgba(227, 169, 75, 0.13)");
    mentionRayGrad.addColorStop(1, "rgba(227, 169, 75, 0)");

    // Scale ray opacity slightly when hundreds of events overlap so the fan stays legible
    const count = data.events.length;
    const densityGain = count > 80 ? Math.max(0.28, Math.sqrt(80 / count)) : 1;

    // Pass A: Batched settled rays (reveal >= 0.99) — 2 strokes total for any N
    for (const isMention of [true, false]) {
      g.save();
      g.globalAlpha = densityGain;
      g.strokeStyle = isMention ? mentionRayGrad : caseRayGrad;
      g.lineWidth = isMention ? 0.9 : 1.05;
      g.beginPath();
      let hasAny = false;
      for (let i = 0; i < count; i++) {
        const ev = data.events[i];
        if (ev.mention !== isMention) continue;
        const reveal = smoothstep(ev.t * 0.82, ev.t * 0.82 + 0.16, sweep);
        if (reveal < 0.99) continue;
        const ex = padX + ev.t * spanW;
        g.moveTo(ex, axisY);
        g.lineTo(cx, cy);
        hasAny = true;
      }
      if (hasAny) g.stroke();
      g.restore();
    }

    // Pass B: Currently revealing frontier rays (at most a small slice of events while actively scrolling)
    for (let i = 0; i < count; i++) {
      const ev = data.events[i];
      const reveal = smoothstep(ev.t * 0.82, ev.t * 0.82 + 0.16, sweep);
      if (reveal <= 0.01 || reveal >= 0.99) continue;
      const ex = padX + ev.t * spanW;
      g.save();
      g.globalAlpha = reveal * densityGain;
      g.strokeStyle = ev.mention ? mentionRayGrad : caseRayGrad;
      g.lineWidth = ev.mention ? 0.9 : 1.05;
      g.beginPath();
      g.moveTo(ex, axisY);
      g.lineTo(lerp(ex, cx, reveal), lerp(axisY, cy, reveal));
      g.stroke();
      g.restore();
    }

    // Pass C: Batched stems, soft halos, and dots along the chronological baseline
    for (const isMention of [true, false]) {
      const stemH = isMention ? 5 : 8;
      const haloRad = isMention ? 4.8 : 5.4;
      const dotRad = isMention ? 2.1 : 2.5;
      const rgb = isMention ? "227, 169, 75" : "236, 232, 225";

      // Stems
      g.strokeStyle = `rgba(${rgb}, ${isMention ? 0.58 : 0.54})`;
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < count; i++) {
        const ev = data.events[i];
        if (ev.mention !== isMention) continue;
        const reveal = smoothstep(ev.t * 0.82, ev.t * 0.82 + 0.16, sweep);
        if (reveal <= 0.01) continue;
        const ex = padX + ev.t * spanW;
        g.moveTo(ex, axisY);
        g.lineTo(ex, axisY - stemH * reveal);
      }
      g.stroke();

      // Halos
      g.fillStyle = `rgba(${rgb}, ${(0.22 * densityGain).toFixed(3)})`;
      g.beginPath();
      for (let i = 0; i < count; i++) {
        const ev = data.events[i];
        if (ev.mention !== isMention) continue;
        const reveal = smoothstep(ev.t * 0.82, ev.t * 0.82 + 0.16, sweep);
        if (reveal <= 0.01) continue;
        const ex = padX + ev.t * spanW;
        g.moveTo(ex + haloRad, axisY);
        g.arc(ex, axisY, haloRad, 0, Math.PI * 2);
      }
      g.fill();

      // Crisp event dots
      g.fillStyle = `rgba(${rgb}, 0.96)`;
      g.beginPath();
      for (let i = 0; i < count; i++) {
        const ev = data.events[i];
        if (ev.mention !== isMention) continue;
        const reveal = smoothstep(ev.t * 0.82, ev.t * 0.82 + 0.16, sweep);
        if (reveal <= 0.01) continue;
        const ex = padX + ev.t * spanW;
        g.moveTo(ex + dotRad, axisY);
        g.arc(ex, axisY, dotRad, 0, Math.PI * 2);
      }
      g.fill();
    }
  }

  private drawEventRays(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dpr: number,
    cx: number,
    cy: number,
    data: SceneData,
    alpha: number,
    sweep: number,
    time: number,
    isPortraitPhone: boolean,
    isCompact: boolean,
  ): void {
    const sweepBucket = sweep >= 0.999 ? 64 : Math.round(sweep * 64);
    const rCx = Math.round(cx);
    const rCy = Math.round(cy);
    const k = this.recordKey;

    if (
      !this.recordCanvas ||
      k.width !== width ||
      k.height !== height ||
      k.dpr !== dpr ||
      k.data !== data ||
      k.sweepBucket !== sweepBucket ||
      k.cx !== rCx ||
      k.cy !== rCy ||
      k.font !== this.sansFont
    ) {
      this.rebuildRecordLayer(
        width,
        height,
        dpr,
        cx,
        cy,
        data,
        sweepBucket / 64,
        isPortraitPhone,
        isCompact,
      );
      k.width = width;
      k.height = height;
      k.dpr = dpr;
      k.data = data;
      k.sweepBucket = sweepBucket;
      k.cx = rCx;
      k.cy = rCy;
      k.font = this.sansFont;
    }

    if (!this.recordCanvas) return;

    ctx.save();
    const breath = 0.93 + 0.07 * Math.sin(time * 1.15);
    ctx.globalAlpha = alpha * breath;
    ctx.drawImage(this.recordCanvas, 0, 0, width, height);
    ctx.restore();
  }

  private drawSculpture(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scale: number,
    dayAmount: number,
    organic: number,
    roomOn: number,
    recordOn: number,
    seamCollapse: number,
    time: number,
    pointerX: number,
    pointerY: number,
  ): void {
    ctx.save();
    ctx.globalAlpha = 1 - smoothstep(0.78, 1, seamCollapse);

    const mechTick = Math.floor(time * 0.45) + smoothstep(0.75, 1, (time * 0.45) % 1);
    const mechYaw = 0.48 + mechTick * 0.24;
    const fluidYaw = Math.PI * 0.25 + Math.sin(time * 0.34) * 0.28;
    const yaw = lerp(mechYaw, fluidYaw, organic) + pointerX * 0.32;
    const pitch = lerp(0.17, 0.13 + Math.cos(time * 0.26) * 0.08, organic) + pointerY * 0.18;

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const widthSquash = 1 - smoothstep(0, 0.92, seamCollapse);
    const fov = 3.6;

    for (let r = 0; r < RINGS; r++) {
      const y = Y_LEVELS[r];
      const wx = mechProfile(y);
      const wzOrg = organicProfile(y, time);
      const rowOffset = r * (SEGS + 1);

      for (let s = 0; s <= SEGS; s++) {
        const x3 = wx * SCOS_TABLE[s];
        const z3 = lerp(wx * SSIN_TABLE[s], wzOrg * SIN_TABLE[s], organic);
        const y3 = y;

        const rx = x3 * cosY - z3 * sinY;
        const rz1 = x3 * sinY + z3 * cosY;
        const ry = y3 * cosP - rz1 * sinP;
        const rz = y3 * sinP + rz1 * cosP;

        const persp = fov / (fov - rz * 0.72);
        this.projX[rowOffset + s] = cx + rx * scale * persp * widthSquash;
        this.projY[rowOffset + s] = cy + ry * scale * persp;
        this.projZ[rowOffset + s] = rz;
      }
    }

    // Soft interior ambient glow behind sculpture in dark acts (cached gradient)
    if (dayAmount < 0.85) {
      const darkVis = (1 - dayAmount) * (1 - seamCollapse);
      const rCx = Math.round(cx);
      const rCy = Math.round(cy);
      const rScale = Math.round(scale);
      const visBucket = Math.round(darkVis * 40);
      const aKey = `${rCx}|${rCy}|${rScale}|${visBucket}`;
      if (aKey !== this.auraKey || !this.auraGrad) {
        const aura = ctx.createRadialGradient(rCx, rCy, rScale * 0.04, rCx, rCy, rScale * 1.38);
        aura.addColorStop(0, `rgba(236, 232, 225, ${(0.095 * darkVis).toFixed(3)})`);
        aura.addColorStop(0.5, `rgba(195, 202, 215, ${(0.035 * darkVis).toFixed(3)})`);
        aura.addColorStop(1, "rgba(0, 0, 0, 0)");
        this.auraGrad = aura;
        this.auraKey = aKey;
      }
      ctx.fillStyle = this.auraGrad;
      ctx.beginPath();
      ctx.arc(rCx, rCy, rScale * 1.38, 0, Math.PI * 2);
      ctx.fill();
    }

    if (widthSquash > 0.08) {
      const innerScale = scale * 0.45;
      for (let r = 4; r < RINGS - 4; r += 3) {
        const y = Y_LEVELS[r];
        const wx = mechProfile(y);
        const wzOrg = organicProfile(y, time, -1.1);
        ctx.beginPath();
        for (let s = 0; s <= SEGS; s++) {
          const x3 = wx * SCOS_TABLE[s];
          const z3 = lerp(wx * SSIN_TABLE[s], wzOrg * SIN_TABLE[s], organic);
          const rx = x3 * cosY - z3 * sinY;
          const rz1 = x3 * sinY + z3 * cosY;
          const ry = y * cosP - rz1 * sinP;
          const rz = y * sinP + rz1 * cosP;
          const persp = fov / (fov - rz * 0.72);
          const px = cx + rx * innerScale * persp * widthSquash;
          const py = cy + ry * innerScale * persp;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle =
          dayAmount > 0.5
            ? `rgba(26, 23, 20, ${(0.18 * dayAmount).toFixed(3)})`
            : `rgba(246, 214, 178, ${(0.17 + 0.16 * organic * (1 - recordOn * 0.35)).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }
    }

    if (widthSquash > 0.12) {
      for (let r = 1; r < RINGS - 2; r += 2) {
        const o0 = r * (SEGS + 1);
        const o1 = (r + 1) * (SEGS + 1);
        ctx.beginPath();
        for (let s = 0; s <= SEGS; s++) {
          if (s === 0) ctx.moveTo(this.projX[o0 + s], this.projY[o0 + s]);
          else ctx.lineTo(this.projX[o0 + s], this.projY[o0 + s]);
        }
        for (let s = SEGS; s >= 0; s--) {
          ctx.lineTo(this.projX[o1 + s], this.projY[o1 + s]);
        }
        ctx.closePath();
        ctx.fillStyle =
          dayAmount > 0.5
            ? `rgba(26, 23, 19, ${(0.026 * dayAmount).toFixed(3)})`
            : `rgba(236, 232, 225, ${(0.022 * (1 - dayAmount)).toFixed(3)})`;
        ctx.fill();
      }
    }

    for (let pass = 0; pass < 2; pass++) {
      const wantFront = pass === 1;

      for (let r = 0; r < RINGS; r++) {
        const rowOffset = r * (SEGS + 1);
        const isMajor = r === 0 || r === RINGS - 1 || r % 3 === 0;

        for (let s = 0; s < SEGS; s++) {
          const i0 = rowOffset + s;
          const i1 = i0 + 1;
          const zMid = (this.projZ[i0] + this.projZ[i1]) * 0.5;
          if (wantFront ? zMid < 0 : zMid >= 0) continue;

          const x0 = this.projX[i0];
          const y0 = this.projY[i0];
          const x1 = this.projX[i1];
          const y1 = this.projY[i1];

          const depth = clamp((zMid + 1.1) / 2.2);
          const sideBias = clamp(((x0 + x1) * 0.5 - cx) / Math.max(1, scale), -1, 1);

          let cr: number;
          let cg: number;
          let cb: number;
          let ca: number;

          if (dayAmount > 0.5) {
            cr = 22;
            cg = 20;
            cb = 18;
            ca = (wantFront ? (isMajor ? 0.74 : 0.34) : 0.12) * (0.45 + 0.55 * depth);
          } else {
            const iceMix = roomOn * clamp(-sideBias, 0, 1) * 0.68;
            const warmMix = roomOn * clamp(sideBias, 0, 1) * 0.68;
            cr = 236 - iceMix * 78 + warmMix * 16;
            cg = 232 - iceMix * 32 - warmMix * 42;
            cb = 225 + iceMix * 28 - warmMix * 96;
            ca = (wantFront ? (isMajor ? 0.88 : 0.44) : 0.14) * (0.35 + 0.65 * depth);
          }

          ctx.strokeStyle = `rgba(${cr | 0}, ${cg | 0}, ${cb | 0}, ${ca.toFixed(3)})`;
          ctx.lineWidth = wantFront ? (isMajor ? 1.3 : 0.82) : 0.62;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }

      for (let m = 0; m < MERIDIANS; m++) {
        const s = Math.round((m / MERIDIANS) * SEGS);
        for (let r = 0; r < RINGS - 1; r++) {
          const i0 = r * (SEGS + 1) + s;
          const i1 = (r + 1) * (SEGS + 1) + s;
          const zMid = (this.projZ[i0] + this.projZ[i1]) * 0.5;
          if (wantFront ? zMid < 0 : zMid >= 0) continue;

          const x0 = this.projX[i0];
          const y0 = this.projY[i0];
          const x1 = this.projX[i1];
          const y1 = this.projY[i1];

          const depth = clamp((zMid + 1.1) / 2.2);
          if (dayAmount > 0.5) {
            ctx.strokeStyle = `rgba(24, 21, 18, ${(wantFront ? 0.44 * depth : 0.09).toFixed(3)})`;
          } else {
            ctx.strokeStyle = `rgba(236, 232, 225, ${(wantFront ? 0.48 * depth : 0.1).toFixed(3)})`;
          }
          ctx.lineWidth = wantFront ? 0.92 : 0.58;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }
    }

    ctx.restore();
  }

  private drawClosingSeam(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    collapse: number,
    time: number,
    isPortraitPhone: boolean,
    isCompact: boolean,
  ): void {
    ctx.save();
    const cx = width * 0.5;
    const alpha = smoothstep(0.08, 0.72, collapse);
    const breath = 0.82 + 0.18 * Math.sin(time * 0.95);

    const upperTop = height * 0.04;
    const upperBot = height * (isCompact ? 0.18 : isPortraitPhone ? 0.29 : 0.31);
    const lowerTop = height * (isCompact ? 0.82 : isPortraitPhone ? 0.71 : 0.69);
    const lowerBot = height * (isPortraitPhone ? 0.91 : 0.99);

    const drawSeamSegment = (y0: number, y1: number, fadeEndBottom: boolean) => {
      const h = y1 - y0;
      if (h <= 4) return;
      const midY = (y0 + y1) * 0.5;

      ctx.save();
      ctx.translate(cx - 10, midY);
      ctx.scale(26, h * 0.46);
      const lg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      lg.addColorStop(0, `rgba(155, 198, 245, ${(0.095 * alpha * breath).toFixed(3)})`);
      lg.addColorStop(1, "rgba(155, 198, 245, 0)");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx + 10, midY);
      ctx.scale(26, h * 0.46);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      rg.addColorStop(0, `rgba(242, 184, 126, ${(0.095 * alpha * breath).toFixed(3)})`);
      rg.addColorStop(1, "rgba(242, 184, 126, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const seamGrad = ctx.createLinearGradient(0, y0, 0, y1);
      seamGrad.addColorStop(0, "rgba(236, 232, 225, 0)");
      seamGrad.addColorStop(0.28, `rgba(236, 232, 225, ${(0.68 * alpha).toFixed(3)})`);
      seamGrad.addColorStop(0.72, `rgba(236, 232, 225, ${(0.68 * alpha).toFixed(3)})`);
      seamGrad.addColorStop(
        1,
        fadeEndBottom
          ? `rgba(236, 232, 225, ${(0.22 * alpha).toFixed(3)})`
          : "rgba(236, 232, 225, 0)",
      );

      ctx.strokeStyle = seamGrad;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 0.5, y0);
      ctx.lineTo(cx + 0.5, y1);
      ctx.stroke();
    };

    drawSeamSegment(upperTop, upperBot, false);
    drawSeamSegment(lowerTop, lowerBot, !isPortraitPhone);

    ctx.restore();
  }
}
