import { abdomen, feeler, fore, hind } from "./anatomy";

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function surface(width: number, height: number) {
  const sheet = document.createElement("canvas");
  sheet.width = Math.ceil(width);
  sheet.height = Math.ceil(height);
  return sheet.getContext("2d")!;
}

export function tint(gradient: CanvasGradient, ...stops: [number, string][]) {
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  return gradient;
}

function line(c: Pen, path: Path2D, ink: string | CanvasGradient, weight: number) {
  c.lineWidth = weight;
  c.strokeStyle = ink;
  c.stroke(path);
}

function oval(x: number, y: number, rx: number, ry: number) {
  const ring = new Path2D();
  ring.ellipse(x, y, rx, ry, 0, 0, tau);
  return ring;
}

// Short, overlapping marks run along the wing. The ink drawing and the
// coloured scales are separate exposures of precisely the same anatomy.
function scales(c: Pen, wing: typeof fore, ink: boolean, rand: () => number) {
  const [x0, y0, w, h] = wing.box;
  c.lineCap = "butt";
  const rear = wing === hind;
  for (let layer = 0; layer < 3; layer++) {
    c.lineWidth = [1.1, 0.62, 1.35][layer];
    c.strokeStyle = ["#04273d32", "#fffbd452", "#ffffe674"][layer];
    const count = ink ? 550 : [6300, 7900, 1700][layer];
    for (let i = 0; i < count; i++) {
      if (i % 500 === 0) c.beginPath();
      const x = x0 + rand() * w, y = y0 + rand() * h;
      const a = (rear ? 0.65 + y * 0.0027 : -0.03 + y * 0.002) + (rand() - 0.5) * 0.35;
      const len = (ink ? 0.4 : layer === 2 ? 0.3 : 1.6) + rand() ** 3 * (ink ? 2 : 5);
      c.moveTo(x, y);
      c.lineTo(x + len * Math.cos(a), y + len * Math.sin(a));
      if (i % 500 === 499 || i === count - 1) c.stroke();
    }
  }
}

function ocellus(c: Pen, [x, y, angle, size]: number[], ink: boolean, rand: () => number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);

  // An asymmetric crescent of transparent membrane inside each eye.
  const moon = new Path2D("M -17 0 C -6 -15 9 -14 19 -4 Q 9 -5 2 3 Q -14 16 -17 0");
  const rings: [number, number, number, string][] = [
    [43, 36, 2, "#266063"],
    [41, 34, 2, "#fff4ac"],
    [38, 31, 1, "#813944"],
    [36, 29, 1, "#16182e"],
    [31, 24, 3, "#e4763a"],
    [30, 21, 3, "#ffd771"],
    [29, 21, -2, "#0b1828"],
  ];
  for (const [w, h, center, color] of rings) {
    const path = oval(0, center, w, h);
    if (ink) {
      line(c, path, "#ffdc9a9c", 0.85);
    } else {
      c.fillStyle = color;
      c.fill(path);
    }
  }
  c.fillStyle = ink ? "#ffca6a" : "#fffde0";
  c.fill(moon);
  line(c, moon, "#ffc685", 0.95);
  for (let i = 0; i < (ink ? 100 : 1350); i++) {
    const a = rand() * tau, r = 26 + 15 * rand() + (rand() - 0.5) * 6;
    const dx = Math.cos(a), dy = Math.sin(a) * 0.8;
    c.beginPath();
    c.moveTo(dx * r, dy * r);
    c.lineTo(dx * (r + 0.8 + rand() * 5), dy * (r + 1));
    c.lineWidth = rand() * 1.5;
    c.strokeStyle = rand() > 0.37 ? "#ffffb782" : "#32163272";
    c.stroke();
  }
  c.restore();
}

function wingPlate(wing: typeof fore, ink: boolean, detail: number) {
  const [x, y, w, h] = wing.box;
  const c = surface(w * detail, h * detail);
  const rear = wing === hind;
  const rand = randomSource(rear ? 318 : 78);
  c.scale(detail, detail);
  c.translate(-x, -y);
  c.lineCap = "round";
  c.lineJoin = "round";
  const edge = new Path2D(wing.outline), ridge = new Path2D(wing.ridge);
  const band = new Path2D(wing.band);
  c.save();
  c.clip(edge);
  if (!ink) {
    c.fillStyle = rear
      ? tint(c.createLinearGradient(95, 42, 166, 365),
          [0, "#1b505f"], [0.19, "#56a998"], [0.43, "#ade4b2"],
          [0.62, "#639f90"], [0.83, "#265575"], [1, "#99dfcd"])
      : tint(c.createLinearGradient(234, -163, 302, 96),
          [0, "#e4c480"], [0.16, "#fff7bf"], [0.42, "#cbeeb3"],
          [0.68, "#8cd6bc"], [0.85, "#5cb7ae"], [1, "#38858f"]);
    c.fill(edge);
    c.fillStyle = tint(c.createRadialGradient(5, 4, 3, 0, 0, rear ? 150 : 238),
      [0, "#142737"], [0.38, "#24657491"], [1, "#75aa8b00"]);
    c.fill(edge);

    // Pleats radiate from the base, like the ribs of a fan.
    for (let i = 0; i < 320; i++) {
      const a = (rear ? 0.1 : -0.9) + i * 0.006;
      const l = 370 + 200 * rand();
      const s = Math.sin(a), b = Math.cos(a);
      c.beginPath();
      c.moveTo(15, -13);
      c.quadraticCurveTo(180 * b, 193 * s - 48, b * l, s * l);
      c.strokeStyle = Math.sin(61 * a) > 0 ? "#002e4310" : "#ffefbb22";
      c.lineWidth = 0.2 + rand() * 3;
      c.stroke();
    }
    line(c, band, "#34617516", 30);
    line(c, band, "#20405627", 8);
    line(c, band, "#20475f64", 2);
    line(c, edge, "#e8f7ce48", 54);
    line(c, edge, "#10375078", 40);
    line(c, edge, "#55a69c", 32);
    line(c, edge, "#e2ecad", 20);
    line(c, edge, "#823740", 14);
    line(c, edge, "#cf7051", 8);
    line(c, edge, "#f7de98", 5);
    line(c, ridge, "#602b43", rear ? 17 : 33);
    line(c, ridge, "#a74449", rear ? 12 : 20);
    line(c, ridge, "#ec9663", rear ? 8 : 9);

    if (rear) {
      const twist = new Path2D("M 119 240 C 185 275 155 372 95 431 Q 137 369 113 307 Q 146 250 119 240");
      c.fillStyle = tint(c.createLinearGradient(114, 234, 163, 348),
        [0, "#fffbd600"], [0.46, "#0a34566e"], [0.8, "#daffd59c"], [1, "#fffbd600"]);
      c.fill(twist);
      line(c, twist, "#c2e9c270", 1.5);
    }
  } else {
    c.fillStyle = "#041321ac";
    c.fill(edge);
    line(c, band, "#ffc07e", 0.8);
    c.setLineDash([0.2, 4.6]);
    line(c, edge, "#ffd1988f", 13);
    line(c, ridge, "#ffbd7a78", 22);
    c.setLineDash([]);
  }
  for (const d of wing.veins) {
    const vein = new Path2D(d);
    if (!ink) {
      line(c, vein, "#0030560d", 14);
      line(c, vein, "#06364320", 6);
      line(c, vein, "#124d577a", 2);
    }
    c.save();
    c.translate(0, -1.3);
    line(c, vein, ink ? "#ffcc8d" : "#fffdd7cb", ink ? 1.3 : 1.5);
    c.restore();
  }
  if (!rear) {
    const stalk = new Path2D("M 197 -118 Q 200 -70 171 -53 Q 198 -73 240 -81 Q 205 -86 205 -122 Z");
    c.fillStyle = ink ? "#ffd39176" : "#472737";
    c.fill(stalk);
  }
  ocellus(c, wing.eye, ink, rand);
  scales(c, wing, ink, rand);
  c.restore();
  line(c, edge, ink ? "#ffdea1" : "#ffecc0", 1.25);
  line(c, ridge, "#fff5ce", 2.5);
  c.globalCompositeOperation = "source-atop";
  c.fillStyle = tint(c.createLinearGradient(0, -180, 0, 404),
    [0, "#ffd27539"], [0.45, "#05163100"], [1, "#06122687"]);
  c.fillRect(x, y, w, h);
  return c.canvas;
}

// Directional pile on the body. Each tuft has its own reflected light.
function bodyPlate(detail: number) {
  const c = surface(150 * detail, 290 * detail);
  const rand = randomSource(41);
  c.scale(detail, detail);
  c.translate(75, 94);
  c.lineCap = "round";
  c.fillStyle = "#513435";
  c.fill(new Path2D(abdomen));
  const fur = (y: number, w: number, density: number, length: number) => {
    for (let i = 0; i < density; i++) {
      const u = rand() * 2 - 1;
      const x = u * w;
      const l = length * (rand() + 0.45);
      const v = Math.abs(u + 0.15 * rand());
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 0.4 * l * u, y + 0.25 * l, x + u * l * 0.6 + (rand() - 0.5) * 5, y + l);
      c.lineWidth = 0.4 + rand() * 1.7;
      c.strokeStyle = v > 0.92 ? "#ffda83bf" : v > 0.65 ? "#a55c45bb"
        : v > 0.38 ? "#edbc76ae" : rand() > 0.3 ? "#fff7cbe6" : "#fbc778d8";
      c.stroke();
    }
  };
  for (let y = 164; y > 15; y -= 1.2) {
    const w = 23 * (1 - (y / 165) ** 2);
    fur(y, w, 22, y % 18 < 3 ? 3 : Math.min(10, (175 - y) * 0.38));
  }
  c.fillStyle = "#925343";
  c.fill(oval(0, -17, 34, 50));
  for (let y = 19; y > -65; y -= 1) {
    const w = 30 * Math.sqrt(Math.max(0, 1 - ((y + 18) / 53) ** 2));
    fur(y, w, 42, 18);
  }
  c.fillStyle = "#371c1d";
  c.fill(oval(0, -62, 22, 18));
  for (const side of [-1, 1]) {
    c.fillStyle = "#081626";
    c.fill(oval(17 * side, -66, 8, 10));
    c.fillStyle = "#ffcb83";
    c.fill(oval(18 * side, -71, 3, 2));
  }
  for (let y = -61; y > -82; y--) fur(y, 10, 16, 8);
  return c.canvas;
}

function comb(detail: number) {
  const c = surface(143 * detail, 125 * detail);
  c.scale(detail, detail);
  c.translate(0, 180);
  const spine = new Path2D(feeler);
  for (let i = 2; i < 75; i++) {
    const t = i / 75, u = 1 - t;
    const x = 7*u**3 + 93*u*u*t + 159*u*t*t + 126*t**3;
    const y = -67*u**3 - 315*u*u*t - 441*u*t*t - 160*t**3;
    const r = 16 * Math.sin(Math.PI * t) ** 0.8;
    const a = 0.51 + 0.74 * t;
    for (const sign of [-1, 1]) {
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + sign * r * Math.cos(a), y + sign * r * Math.sin(a),
        x + r * (sign * Math.cos(a) + Math.sin(a)), y + r * (sign * Math.sin(a) - Math.cos(a)));
      c.strokeStyle = i % 2 ? "#ca6e36" : "#ffd795";
      c.lineWidth = 0.95;
      c.stroke();
    }
  }
  line(c, spine, "#ffdf9b", 1.85);
  return c.canvas;
}

export function makeMoth(detail: number) {
  const wings = [hind, fore].map(wing => ({
    wing, color: wingPlate(wing, false, detail), lines: wingPlate(wing, true, detail),
  }));
  const body = bodyPlate(detail), antenna = comb(detail);

  return function drawMoth(c: Pen, time: number, beat: number, bank: number, ink: number) {
    for (const { wing, color, lines } of wings) {
      const rear = wing === hind;
      const [x, y, w, h] = wing.box;
      for (const side of [-1, 1]) {
        c.save();
        // Orthographic projection of the two hinged pairs. Hindwings
        // trail the downstroke and turn a little less at the shoulder.
        const fold = Math.min(1.43, (rear ? 0.82 : 1) * beat + side * bank);
        const opening = Math.cos(fold);
        const rise = Math.sin(fold);
        c.scale(side, 1);
        c.transform(opening, -0.24 * rise, 0, 1, 11 * (1 - opening), 0);
        c.rotate((rear ? 0.07 : -0.034) * beat + (rear ? 0.028 * Math.sin(3.8 * time) : 0));
        if (ink < 1) {
          c.globalAlpha = (1 - ink) * (1 - 0.25 * rise ** 2);
          c.drawImage(color, x, y, w, h);
        }
        if (ink > 0) {
          c.globalAlpha = ink;
          c.drawImage(lines, x, y, w, h);
        }
        c.restore();
      }
    }
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.translate(7, -67);
      c.rotate(0.055 * Math.sin(2.3 * time + side));
      c.drawImage(antenna, -7, -113, 143, 125);
      c.restore();
    }
    c.drawImage(body, -75, -94, 150, 290);
  };
}
