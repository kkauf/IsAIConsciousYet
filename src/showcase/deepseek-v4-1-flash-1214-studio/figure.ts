export const TAU = Math.PI * 2;

export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const FIG = { w: 520, h: 720, cx: 205, cy: 360 } as const;

export const ORB = { x: 388, y: 398, r: 17 } as const;

// A standing figure in a long coat. One hand hangs down, the other holds a
// lantern out to the side: someone looking for someone.
export function drawFigureShape(c: CanvasRenderingContext2D) {
  c.lineCap = "round";
  c.lineJoin = "round";
  // head
  c.beginPath();
  c.ellipse(205, 102, 42, 50, 0.03, 0, TAU);
  c.fill();
  // neck
  c.beginPath();
  c.moveTo(186, 134);
  c.lineTo(224, 134);
  c.lineTo(230, 184);
  c.lineTo(180, 184);
  c.closePath();
  c.fill();
  // coat
  c.beginPath();
  c.moveTo(128, 184);
  c.quadraticCurveTo(205, 158, 282, 184);
  c.bezierCurveTo(294, 250, 266, 330, 256, 374);
  c.bezierCurveTo(260, 452, 300, 548, 320, 650);
  c.quadraticCurveTo(205, 676, 90, 650);
  c.bezierCurveTo(110, 548, 150, 452, 154, 374);
  c.bezierCurveTo(144, 330, 116, 250, 128, 184);
  c.closePath();
  c.fill();
  // hanging arm
  c.lineWidth = 26;
  c.beginPath();
  c.moveTo(134, 202);
  c.quadraticCurveTo(102, 294, 110, 384);
  c.stroke();
  c.beginPath();
  c.arc(111, 396, 14, 0, TAU);
  c.fill();
  // outstretched arm
  c.lineWidth = 25;
  c.beginPath();
  c.moveTo(276, 202);
  c.quadraticCurveTo(322, 280, 364, 342);
  c.stroke();
  c.beginPath();
  c.arc(370, 350, 13, 0, TAU);
  c.fill();
  // the lantern it carries
  c.beginPath();
  c.arc(ORB.x, ORB.y, ORB.r, 0, TAU);
  c.fill();
}

// Raw figure pixels -> world units (shared by every scene).
export function mapFigure(px: number, py: number): [number, number] {
  return [(px - FIG.cx) * 0.5, (py - FIG.cy) * 0.5 + 8];
}

export interface FigureGeometry {
  ptsX: Float32Array;
  ptsY: Float32Array;
  orb: Uint8Array;
  outlineX: Float32Array;
  outlineY: Float32Array;
  outlineOrb: Uint8Array;
  outlineOrder: Float32Array;
  glow: HTMLCanvasElement;
}

export function buildFigureGeometry(rng: () => number, count: number): FigureGeometry {
  const mask = document.createElement("canvas");
  mask.width = FIG.w;
  mask.height = FIG.h;
  const mc = mask.getContext("2d", { willReadFrequently: true });
  if (!mc) throw new Error("Canvas 2D is not available");
  mc.fillStyle = "#fff";
  drawFigureShape(mc);
  const data = mc.getImageData(0, 0, FIG.w, FIG.h).data;
  const opaque = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < FIG.w && y < FIG.h && data[(y * FIG.w + x) * 4 + 3] > 110;

  const orbR = (ORB.r + 4) * (ORB.r + 4);
  const body: number[] = [];
  for (let y = 0; y < FIG.h; y++) {
    for (let x = 0; x < FIG.w; x++) {
      if (!opaque(x, y)) continue;
      const dx = x - ORB.x;
      const dy = y - ORB.y;
      if (dx * dx + dy * dy > orbR) body.push(x, y);
    }
  }

  const nOrb = Math.max(24, Math.round(count * 0.04));
  const nBody = count - nOrb;
  const ptsX = new Float32Array(count);
  const ptsY = new Float32Array(count);
  const orb = new Uint8Array(count);
  const bodyN = body.length / 2;
  for (let i = 0; i < nBody; i++) {
    const j = Math.floor(rng() * bodyN) * 2;
    const [wx, wy] = mapFigure(body[j] + (rng() - 0.5) * 1.4, body[j + 1] + (rng() - 0.5) * 1.4);
    ptsX[i] = wx;
    ptsY[i] = wy;
  }
  for (let i = nBody; i < count; i++) {
    const a = rng() * TAU;
    const rr = ORB.r * (0.3 + 0.7 * Math.sqrt(rng()));
    const [wx, wy] = mapFigure(ORB.x + Math.cos(a) * rr, ORB.y + Math.sin(a) * rr);
    ptsX[i] = wx;
    ptsY[i] = wy;
    orb[i] = 1;
  }

  // Outline: one boundary pixel per 5px cell, then evenly spaced dots on the lantern.
  const buckets = new Map<number, [number, number]>();
  for (let y = 2; y < FIG.h - 2; y += 2) {
    for (let x = 2; x < FIG.w - 2; x += 2) {
      if (!opaque(x, y)) continue;
      const edge = !opaque(x + 4, y) || !opaque(x - 4, y) || !opaque(x, y + 4) || !opaque(x, y - 4);
      if (!edge) continue;
      const dx = x - ORB.x;
      const dy = y - ORB.y;
      if (dx * dx + dy * dy <= (ORB.r + 5) * (ORB.r + 5)) continue;
      const key = Math.floor(x / 5) * 4096 + Math.floor(y / 5);
      if (!buckets.has(key)) buckets.set(key, [x, y]);
    }
  }
  const boundary: [number, number, boolean][] = [];
  for (const [x, y] of buckets.values()) boundary.push([x, y, false]);
  const orbDots = 34;
  for (let i = 0; i < orbDots; i++) {
    const a = (i / orbDots) * TAU;
    boundary.push([ORB.x + Math.cos(a) * (ORB.r + 1), ORB.y + Math.sin(a) * (ORB.r + 1), true]);
  }
  boundary.sort((a, b) => a[1] - b[1]);
  const n = boundary.length;
  const outlineX = new Float32Array(n);
  const outlineY = new Float32Array(n);
  const outlineOrb = new Uint8Array(n);
  const outlineOrder = new Float32Array(n);
  boundary.forEach(([x, y, isOrb], i) => {
    const [wx, wy] = mapFigure(x, y);
    outlineX[i] = wx;
    outlineY[i] = wy;
    outlineOrb[i] = isOrb ? 1 : 0;
    outlineOrder[i] = i / Math.max(1, n - 1);
  });

  // Tiny copy used as a soft warm underlay when stretched back up.
  const glow = document.createElement("canvas");
  glow.width = 52;
  glow.height = 72;
  const gc = glow.getContext("2d");
  if (gc) {
    gc.fillStyle = "#ffb86c";
    gc.scale(52 / FIG.w, 72 / FIG.h);
    drawFigureShape(gc);
  }

  return { ptsX, ptsY, orb, outlineX, outlineY, outlineOrb, outlineOrder, glow };
}

export interface QuestionData {
  ptsX: Float32Array;
  ptsY: Float32Array;
  glow: HTMLCanvasElement;
  gw: number;
  gh: number;
  centerY: number;
}

export const QMARK = { cx: 0, cy: 22, height: 420 } as const;

// Samples the question mark glyph from the active serif font: N points in world
// units plus a small gradient copy for a soft glow behind them.
export function buildQuestion(font: string, count: number, rng: () => number): QuestionData {
  const SIZE = 900;
  const PX = 780;
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) throw new Error("Canvas 2D is not available");
  x.fillStyle = "#fff";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `500 ${PX}px ${font}`;
  x.fillText("?", SIZE / 2, SIZE / 2);
  const img = x.getImageData(0, 0, SIZE, SIZE).data;
  let minX = SIZE;
  let minY = SIZE;
  let maxX = 0;
  let maxY = 0;
  const px: number[] = [];
  for (let yy = 0; yy < SIZE; yy += 2) {
    for (let xx = 0; xx < SIZE; xx += 2) {
      if (img[(yy * SIZE + xx) * 4 + 3] > 110) {
        px.push(xx, yy);
        if (xx < minX) minX = xx;
        if (xx > maxX) maxX = xx;
        if (yy < minY) minY = yy;
        if (yy > maxY) maxY = yy;
      }
    }
  }
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const scale = QMARK.height / bh;
  const mcx = (minX + maxX) / 2;
  const mcy = (minY + maxY) / 2;
  const n = px.length / 2;
  const ptsX = new Float32Array(count);
  const ptsY = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const j = Math.floor(rng() * n) * 2;
    ptsX[i] = QMARK.cx + (px[j] + (rng() - 0.5) * 2 - mcx) * scale;
    ptsY[i] = QMARK.cy + (px[j + 1] + (rng() - 0.5) * 2 - mcy) * scale;
  }

  const gw = 96;
  const gh = Math.max(8, Math.round((gw * bh) / bw));
  const glow = document.createElement("canvas");
  glow.width = gw;
  glow.height = gh;
  const gc = glow.getContext("2d");
  if (gc) {
    const s = Math.min(gw / bw, gh / bh);
    gc.textAlign = "center";
    gc.textBaseline = "middle";
    gc.font = `500 ${PX * s}px ${font}`;
    gc.save();
    gc.translate(gw / 2 - (mcx - SIZE / 2) * s, gh / 2 - (mcy - SIZE / 2) * s);
    const grad = gc.createLinearGradient((-bw * s) / 2, 0, (bw * s) / 2, 0);
    grad.addColorStop(0, "#ffb463");
    grad.addColorStop(0.42, "#ffd9b0");
    grad.addColorStop(0.58, "#dfe9ff");
    grad.addColorStop(1, "#8fb8ff");
    gc.fillStyle = grad;
    gc.fillText("?", 0, 0);
    gc.restore();
  }
  return { ptsX, ptsY, glow, gw: bw * scale, gh: bh * scale, centerY: QMARK.cy };
}

// A soft round glow, drawn once and stamped for every mote.
export function makeSprite(core: string, midRgb: string, midAlpha: number): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const x = c.getContext("2d");
  if (x) {
    const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, core);
    g.addColorStop(0.22, `rgba(${midRgb}, ${midAlpha})`);
    g.addColorStop(0.55, `rgba(${midRgb}, 0.16)`);
    g.addColorStop(1, `rgba(${midRgb}, 0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, size, size);
  }
  return c;
}
