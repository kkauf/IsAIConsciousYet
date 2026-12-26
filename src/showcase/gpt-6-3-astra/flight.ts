import { makeMoth, surface, tint } from "./moth";
import { atmosphere, glow, light, makeDust, trace, wake } from "./night";

export function ease(from: number, to: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

// Scroll, thorax x/y, span, heading, bank, light x/y, radius.
// Portrait keeps the flight above the title, then crosses below the verse.
const wide = [
  [0,    0.68, 0.47, 0.95,  0.4, -0.11, 0.785, 0.14, 0.027],
  [0.08, 0.68, 0.46, 0.89,  0.3, -0.21, 0.76,  0.13, 0.026],
  [0.17, 0.47, 0.48, 0.65, -1.2,  0.33, 0.23,  0.24, 0.019],
  [0.24, 0.3,  0.44, 0.9,  -0.2,  0.05, 0.22,  0.16, 0.011],
  [0.32, 0.3,  0.44, 0.92,  0.02, 0,    0.31,  0.14, 0.01],
  [0.4,  0.41, 0.33, 0.56,  1.52,-0.44, 0.71,  0.28, 0.034],
  [0.5,  0.64, 0.59, 0.38,  0.73,-0.24, 0.79,  0.29, 0.084],
  [0.56, 0.71, 0.48, 0.34,  0.46,-0.14, 0.78,  0.24, 0.098],
  [0.69, 0.5,  0.466,0.41, -0.21, 0.15, 0.5,   0.48, 0.385],
  [0.76, 0.5,  0.46, 0.47,  0.09, 0,    0.5,   0.48, 0.412],
  [0.83, 0.5,  0.49, 0.64,  0,    0,    0.5,   0.49, 0.032],
  [0.92, 0.5,  0.345,0.83,  0,    0,    0.5,   0.345,0.017],
  [1,    0.5,  0.33, 0.85,  0,    0,    0.5,   0.33, 0.017],
];

const tall = [
  [0,    0.47, 0.295,0.89,  0.43,-0.06, 0.65, 0.101,0.029],
  [0.08, 0.47, 0.29, 0.83,  0.32,-0.15, 0.62, 0.09, 0.028],
  [0.17, 0.43, 0.36, 0.65, -0.88, 0.33, 0.19, 0.19, 0.019],
  [0.24, 0.5,  0.34, 0.89, -0.15, 0.05, 0.4,  0.13, 0.013],
  [0.32, 0.5,  0.34, 0.91,  0.02, 0,    0.53, 0.13, 0.013],
  [0.4,  0.5,  0.43, 0.48,  1.49,-0.44, 0.83, 0.31, 0.034],
  [0.5,  0.38, 0.68, 0.43,  0.64,-0.17, 0.63, 0.46, 0.092],
  [0.56, 0.5,  0.6,  0.39,  0.5, -0.14, 0.69, 0.41, 0.107],
  [0.69, 0.5,  0.466,0.45, -0.2,  0.15, 0.5,  0.48, 0.39],
  [0.76, 0.5,  0.46, 0.48,  0.08, 0,    0.5,  0.48, 0.43],
  [0.83, 0.5,  0.48, 0.65,  0,    0,    0.5,  0.48, 0.035],
  [0.92, 0.5,  0.345,0.87,  0,    0,    0.5,  0.345,0.022],
  [1,    0.5,  0.33, 0.9,   0,    0,    0.5,  0.33, 0.022],
];

function pose(p: number, portrait: boolean) {
  const track = portrait ? tall : wide;
  let i = 1;
  while (track[i][0] < p && i < track.length - 1) i++;
  const a = track[i - 1], b = track[i];
  const t = ease(a[0], b[0], p);
  return a.map((start, j) => start + (b[j] - start) * t);
}

export function makeFlight(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d", { alpha: false })!;
  const { sky, grain } = atmosphere();
  const stipple = c.createPattern(grain, "repeat")!;
  const dust = makeDust();
  const moth = makeMoth(window.innerWidth < 650 ? 1 : 1.6);
  const wings = surface(1, 1);
  let w = 0, h = 0, unit = 0, portrait = false;

  function size() {
    w = canvas.clientWidth || 1;
    h = canvas.clientHeight || 1;
    portrait = w / h < 1.12;
    unit = portrait ? Math.min(w / 0.98, h * 0.64) : Math.min(w / 1.65, h);
    // Bound work on high-density displays independently of the CSS size.
    const dpr = Math.min(window.devicePixelRatio, 2, Math.sqrt(2_100_000 / (w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    // The silhouette only appears while the moth is distant.
    const shadow = unit * dpr * 0.77;
    wings.canvas.width = Math.ceil(shadow * 1.08);
    wings.canvas.height = Math.ceil(shadow * 0.81);
    const scale = wings.canvas.width / 1080;
    wings.setTransform(scale, 0, 0, scale, 540 * scale, 320 * scale);
  }

  function paint(p: number, t: number, dx: number, dy: number) {
    const [, x, y, width, angle, bank, lx, ly, r] = pose(p, portrait);
    const ink = ease(0.15, 0.236, p) - ease(0.317, 0.401, p);
    const eclipse = ease(0.585, 0.69, p) - ease(0.794, 0.91, p);
    const heart = ease(0.801, 0.84, p);
    const orbit = ease(0.33, 0.465, p) - ease(0.56, 0.67, p);
    const flying = ease(0.065, 0.16, p) - ease(0.17, 0.235, p)
      + ease(0.321, 0.41, p) - ease(0.755, 0.866, p);
    const sway = 0.007 + 0.024 * flying;
    const mx = x * w + unit * (sway * Math.sin(1.35 * t) + dx * (0.012 + 0.04 * orbit));
    const my = y * h + unit * (sway * Math.sin(1.83 * t + 1) + dy * (0.013 + 0.032 * orbit));
    const reach = (1 - eclipse) * (1 - heart);
    const sx = lx * w + unit * (dx * (0.052 + orbit * 0.114) + 0.008 * Math.sin(t)) * reach;
    const sy = ly * h + unit * (dy * (0.052 + orbit * (portrait ? 0.018 : 0.103)) + 0.008 * Math.sin(0.76 * t)) * reach;
    const sr = unit * r * (1 + 0.027 * Math.sin(t * 2.1));
    c.drawImage(sky, 0, 0, w, h);
    if (eclipse > 0) {
      c.fillStyle = "rgba(21, 5, 12, " + eclipse + ")";
      c.fillRect(0, 0, w, h);
    }
    glow(c, mx, my, 0.69 * unit, [0, "#3c88965e"], [1, "#00214000"]);
    if (heart < 1) {
      c.save();
      c.globalAlpha = 1 - heart;
      light(c, sx, sy, sr, unit, ease(0.365, 0.66, p));
      c.restore();
    }
    dust(c, w, h, t, p, sx, sy, unit);
    trace(c, mx, my, unit * (portrait ? 0.56 : 1), t, ease(0.452, 0.495, p) - ease(0.54, 0.628, p));
    wake(c, sx, sy, unit * 0.39, -0.52 + 0.035 * Math.sin(t), t, orbit);
    wake(c, mx, my, unit * 0.466, -0.18 + angle, t, ink * 0.59);

    const span = width * unit;
    const beat = (1 - ink * 0.86) * (0.23 + 0.18 * Math.sin(t * 2.61)
      + 0.062 * Math.sin(4.9 * t) + 0.06 * Math.cos(1.17 * t))
      + flying * (1 - 0.68 * eclipse) * (0.32 + 0.59 * Math.sin(12 * t) + 0.12 * Math.sin(24 * t + 0.7));
    c.save();
    c.translate(mx, my);
    const heading = (angle + dx * reach * 0.15) * (1 - orbit) + Math.atan2(sx - mx, my - sy) * orbit;
    c.rotate(heading + 0.022 * Math.sin(t * 1.6) + flying * 0.068 * Math.sin(2.49 * t));
    c.scale(span / 1000, span / 1000);
    // Only the eclipse needs an intermediate layer. Paint the individual
    // wings directly into the scene everywhere else.
    const roll = bank + dx * reach * 0.06;
    if (eclipse > 0) {
      wings.clearRect(-540, -320, 1080, 810);
      moth(wings, t, beat, roll, ink);
      wings.save();
      wings.globalCompositeOperation = "source-atop";
      wings.globalAlpha = eclipse;
      wings.fillStyle = tint(wings.createLinearGradient(0, -205, 0, 426),
        [0, "#5e221c"], [0.22, "#201019"], [0.5, "#100c19"], [1, "#400e15"]);
      wings.fillRect(-540, -320, 1080, 810);
      wings.restore();
      c.drawImage(wings.canvas, -540, -320, 1080, 810);
    } else {
      moth(c, t, beat, roll, ink);
    }
    c.restore();
    if (heart > 0) {
      c.save();
      c.globalAlpha = heart;
      c.globalCompositeOperation = "lighter";
      glow(c, mx, my, unit * 0.37, [0, "#ff9738fc"], [0.25, "#ff441598"], [0.54, "#ff1d001f"], [1, "#ff000000"]);
      glow(c, mx, my, sr * 2.2, [0, "#ffffd6ff"], [0.43, "#ffffadc9"], [1, "#ff880000"]);
      c.restore();
    }
    c.resetTransform();
    c.fillStyle = stipple;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  }
  return { size, paint };
}
