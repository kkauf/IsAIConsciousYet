import { randomSource, surface, tint } from "./moth";

type Pen = CanvasRenderingContext2D;
const tau = 2 * Math.PI;

export function atmosphere() {
  const rand = randomSource(103);
  // Low-frequency wash, in octaves, like layers of ink in wet paper.
  const n = 256;
  const wash = new Float32Array(n * n);
  for (let cell = n / 2; cell >= 2; cell /= 2) {
    const row = n / cell + 1;
    const strength = (cell / n) ** 0.38;
    const grid = Float32Array.from({ length: row * row }, () => rand() - 0.48);
    for (let y = 0; y < n; y++) {
      let v = (y % cell) / cell;
      v *= v * (3 - 2 * v);
      for (let x = 0; x < n; x++) {
        let u = (x % cell) / cell;
        u *= u * (3 - 2 * u);
        const j = Math.floor(x / cell) + row * Math.floor(y / cell);
        const a = grid[j] * (1 - u) + grid[j + 1] * u;
        const b = grid[j + row] * (1 - u) + grid[j + row + 1] * u;
        wash[x + y * n] += (a * (1 - v) + b * v) * strength;
      }
    }
  }
  const sky = surface(n, n);
  const paper = sky.createImageData(n, n);
  for (let i = 0; i < wash.length; i++) {
    const x = (i % n) / n - 0.63, y = Math.floor(i / n) / n - 0.5;
    const f = Math.max(0, 1 - x*x - y*y*2 + 0.7 * wash[i]);
    const m = Math.max(0, wash[i] * 0.7 + f * 0.8);
    paper.data.set([2 + m * 5, 5 + m * 16, 10 + f * 12 + m * 16, 255], i * 4);
  }
  sky.putImageData(paper, 0, 0);

  const grain = surface(192, 192);
  const texture = grain.createImageData(192, 192);
  for (let i = 0; i < texture.data.length; i += 4) {
    const v = rand() > 0.5 ? 255 : 0;
    texture.data.set([v, v, v, rand() ** 2 * (v === 255 ? 13 : 36)], i);
  }
  grain.putImageData(texture, 0, 0);
  return { sky: sky.canvas, grain: grain.canvas };
}

export function glow(c: Pen, x: number, y: number, r: number, ...stops: [number, string][]) {
  c.fillStyle = tint(c.createRadialGradient(x, y, 0, x, y, r), ...stops);
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

export function light(c: Pen, x: number, y: number, r: number, unit: number, fire: number) {
  const haze = Math.max(0.53 * unit, r * 2.6);
  c.save();
  c.globalCompositeOperation = "lighter";
  glow(c, x, y, haze, [0, "#ff8039bf"], [0.22, "#dd3a125d"], [0.53, "#f6370a23"], [1, "#ff510000"]);
  glow(c, x, y, 2.27 * r, [0, "#ff6427ff"], [0.42, "#ff4e16ad"], [0.56, "#ff3e1234"], [1, "#ff180000"]);
  c.restore();
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = tint(c.createRadialGradient(x - r * 0.16, y + r * 0.3, 0, x, y, r),
    [0, "#ffea8b"], [0.52, "#ffaa36"], [0.83, "#ff6121"], [0.99, "#ff9b3d"], [1, "#ffdc93"]);
  c.fill();
  c.save();
  c.globalAlpha = 1 - fire;
  c.fillStyle = "#fff6c0";
  c.fill();
  c.restore();
}

export function makeDust() {
  const rand = randomSource(991);
  const flecks = Array.from({ length: 620 }, () => ({
    x: rand(), y: rand(), s: rand() ** 5, alpha: rand(), phase: rand() * tau,
  }));
  return (c: Pen, w: number, h: number, t: number, p: number, sunX: number, sunY: number, unit: number) => {
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const {x, y, s, alpha, phase} of flecks) {
      const a = phase + t * (0.21 + s * 0.33);
      const px = ((x + p * (s - 0.4) * 0.24 + 1) % 1) * w + Math.cos(a) * 12 * s;
      const py = ((y - p * (s + 0.13) * 0.53 + 1) % 1) * h + Math.sin(a) * 18 * s;
      const hot = (px - sunX) ** 2 + (py - sunY) ** 2 < (unit * 0.37) ** 2;
      const size = (0.55 + s * 1.45) * Math.min(1.4, unit / 710);
      c.fillStyle = hot ? "#ffb353" : "#c6e5ff";
      c.globalAlpha = (0.18 + 0.58 * alpha) * (0.72 + 0.28 * Math.cos(a * 1.7));
      c.fillRect(px, py, size, size);
      if (s > 0.75 && alpha > 0.55) {
        c.globalAlpha *= 0.18;
        c.fillRect(px - size * 1.5, py, size * 4, size * 0.6);
        c.fillRect(px, py - size * 1.5, size * 0.6, size * 4);
      }
    }
    c.restore();
  };
}

// A draft left by the point of light. Each filament peels away from
// the same ellipse by a different amount as it cools.
export function wake(c: Pen, x: number, y: number, radius: number, angle: number, time: number, intensity: number) {
  if (intensity <= 0) return;
  const rand = randomSource(771);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const start = -0.2 * i - 0.1, end = 2.75 + i * 0.69;
    c.beginPath();
    c.ellipse(0, 0, radius * (1.03 + i * 0.02), radius * (0.64 - i * 0.023), i * 0.018, start, end);
    c.strokeStyle = "#ffa552";
    c.globalAlpha = (i === 0 ? 0.54 : 0.15) * intensity;
    c.lineWidth = 0.75;
    c.stroke();
  }
  for (let i = 0; i < 800; i++) {
    const a = (rand() * tau + time * 0.19) % tau;
    const u = 0.5 + 0.5 * Math.sin(a);
    const d = (rand() - 0.5) * (0.07 + rand() ** 3 * 0.39) + Math.sin(3 * a + time) * 0.034;
    const s = 0.42 + 1.48 * rand() ** 4;
    c.globalAlpha = intensity * (0.2 + 0.8 * u) * (0.35 + 0.65 * rand());
    c.fillStyle = i % 4 === 0 ? "#ff5a24" : "#ffd084";
    c.fillRect(Math.cos(a) * radius * (1.04 + d), Math.sin(a) * radius * (0.64 + d), s, s);
  }
  c.restore();
}

// The loop is drawn backwards from the moving insect. Small changes in
// the control points let the oldest part of the line drift away.
export function trace(c: Pen, x: number, y: number, unit: number, time: number, intensity: number) {
  if (intensity <= 0) return;
  c.save();
  c.translate(x, y);
  c.scale(unit, unit);
  c.globalCompositeOperation = "lighter";
  c.strokeStyle = tint(c.createLinearGradient(0, 0, -1, 0),
    [0, "#ffe996"], [0.5, "#ffb259"], [1, "#ff7e3e00"]);
  c.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const offset = 0.015 * Math.sin(0.86 * time + i) + (i - 4) * 0.004;
    const bend = 0.056 * Math.sin(1.12 * time) + offset;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-0.19, 0.28, -0.51, 0.28 + offset, -0.49 + offset, 0.142 + bend);
    c.bezierCurveTo(-0.47 + offset, 0.01 + bend, -0.2, 0.36 + bend, -1, 0.23 - bend);
    c.lineWidth = (i < 3 ? 0.8 : 1.8) / unit;
    c.globalAlpha = (i === 0 ? 0.68 : i < 3 ? 0.2 : 0.42) * intensity;
    if (i >= 3) {
      c.setLineDash([0.0001, 0.009 + 0.002 * i]);
      c.lineDashOffset = -time * 0.051;
    }
    c.stroke();
  }
  c.restore();
}
