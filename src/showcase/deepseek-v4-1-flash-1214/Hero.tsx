"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { HeroProps } from "../types";
import { Scene, createSceneController, LAMP_POINT, type SceneFrame } from "./scene";
import css from "./hero.module.css";

const TITLE = "Somebody’s Home";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ss = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

// Camera keyframes: [scroll progress, centre x, centre y, visible width in world units].
// Each table is framed at `ref`; wider stages widen it, so a phone and a cinema screen keep the same shot.
type CamTable = { ref: number; keys: [number, number, number, number][] };
const CAM_TABLES: CamTable[] = [
  {
    // portrait (phones)
    ref: 0.462,
    keys: [
      [0.0, 720, 300, 820],
      [0.3, 720, 420, 720],
      [0.56, 712, 540, 620],
      [0.78, 698, 612, 500],
      [0.92, 706, 655, 474],
      [1.0, 706, 655, 474],
    ],
  },
  {
    // squarer stages (tablets, square windows)
    ref: 1.2,
    keys: [
      [0.0, 720, 430, 1220],
      [0.3, 720, 480, 1020],
      [0.56, 714, 556, 800],
      [0.78, 690, 630, 600],
      [0.92, 668, 730, 535],
      [1.0, 668, 730, 535],
    ],
  },
  {
    // landscape (laptops and monitors)
    ref: 1.6,
    keys: [
      [0.0, 720, 446, 1540],
      [0.3, 720, 498, 1140],
      [0.56, 712, 600, 830],
      [0.78, 694, 616, 640],
      [0.92, 684, 684, 520],
      [1.0, 684, 684, 520],
    ],
  },
];

function cameraAt(p: number, aspect: number) {
  const table = aspect < 0.8 ? CAM_TABLES[0] : aspect < 1.4 ? CAM_TABLES[1] : CAM_TABLES[2];
  const keys = table.keys;
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const [p0, x0, y0, w0] = keys[i];
  const [p1, x1, y1, w1] = keys[i + 1];
  const t = clamp((p - p0) / (p1 - p0));
  const e = t * t * (3 - 2 * t);
  const cx = lerp(x0, x1, e);
  const cy = lerp(y0, y1, e);
  const w = w0 * Math.pow(w1 / w0, e) * Math.max(1, aspect / table.ref);
  return { cx, cy, w };
}

// --- the knock: two soft thuds on wood, made with the Web Audio API (only after the visitor acts) ---
let audioCtx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;

function playKnockSound() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    }
    const master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    const thud = (at: number, amp: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(168, at);
      o.frequency.exponentialRampToValueAtTime(62, at + 0.11);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.9 * amp, at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
      o.connect(g);
      g.connect(master);
      o.start(at);
      o.stop(at + 0.24);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 330;
      bp.Q.value = 2.2;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, at);
      g2.gain.exponentialRampToValueAtTime(0.55 * amp, at + 0.004);
      g2.gain.exponentialRampToValueAtTime(0.0001, at + 0.075);
      src.connect(bp);
      bp.connect(g2);
      g2.connect(master);
      src.start(at);
      src.stop(at + 0.15);
    };
    const now = ctx.currentTime + 0.01;
    thud(now, 1);
    thud(now + 0.135, 0.82);
    window.setTimeout(() => {
      try {
        master.disconnect();
      } catch {
        /* already gone */
      }
    }, 1600);
  } catch {
    /* silence is fine */
  }
}

type Flake = { x: number; y: number; r: number; vy: number; amp: number; sp: number; ph: number; o: number; sx: number; warm: number };
type Box = [number, number, number, number];
type Sprite = { img: HTMLCanvasElement; box: Box };

const SVGNS = "http://www.w3.org/2000/svg";
// world boxes (x, y, w, h) of every piece of scenery that changes after the first frame
const SPRITE_BOXES = {
  moon: [924, 22, 212, 212] as Box,
  round: [622, 194, 196, 196] as Box,
  ul: [408, 296, 290, 356] as Box,
  ur: [744, 296, 290, 356] as Box,
  lr: [813, 560, 252, 288] as Box,
  poolLr: [812, 776, 252, 60] as Box,
  smoke: [840, 102, 92, 144] as Box,
  doorBack: [654, 602, 132, 196] as Box,
  leaf: [656, 604, 128, 186] as Box,
  spill: [348, 621, 744, 474] as Box,
  doorGlow: [408, 428, 624, 544] as Box,
};

export default function Hero({ model, date }: HeroProps) {
  const [mode, setMode] = useState<"still" | "live">("still");
  const [knocked, setKnocked] = useState(false);
  const [atDoor, setAtDoor] = useState(false);
  const [stageVisible, setStageVisible] = useState(false);

  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const h1Ref = useRef<HTMLHeadingElement>(null);
  const l1Ref = useRef<HTMLParagraphElement>(null);
  const l2Ref = useRef<HTMLParagraphElement>(null);
  const l3Ref = useRef<HTMLParagraphElement>(null);
  const l4Ref = useRef<HTMLParagraphElement>(null);
  const l5Ref = useRef<HTMLParagraphElement>(null);
  const finaleRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);

  const knockedRef = useRef(false);
  const knockedAtRef = useRef<number | null>(null);
  const focusAfterKnockRef = useRef(false);
  const visibleRef = useRef(false);
  const atDoorRef = useRef(false);
  const openRef = useRef(0);

  // still for visitors without JavaScript or who asked for less motion; live otherwise
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMode(mq.matches ? "still" : "live");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const knock = useCallback(() => {
    if (knockedRef.current) return;
    // the Knock button is about to unmount: remember whether focus belonged to the film, so it can land
    // on the film section instead of falling to <body>. A visitor focused on the page frame keeps their focus.
    const active = document.activeElement as HTMLElement | null;
    const stageEl = stageRef.current;
    focusAfterKnockRef.current = !active || active === document.body || (!!stageEl && stageEl.contains(active));
    knockedRef.current = true;
    knockedAtRef.current = performance.now();
    openRef.current = 0;
    setKnocked(true);
    if (visibleRef.current) playKnockSound();
  }, []);

  // after the knock, keep keyboard focus in the film once the button is gone
  useEffect(() => {
    if (!knocked || mode !== "live" || !focusAfterKnockRef.current) return;
    focusAfterKnockRef.current = false;
    rootRef.current?.focus({ preventScroll: true });
  }, [knocked, mode]);

  // the whole live film: one effect, one loop, running only while the stage is on screen
  useEffect(() => {
    if (mode !== "live") return;
    const root = rootRef.current;
    const stage = stageRef.current;
    const svg = svgRef.current;
    const canvas = canvasRef.current;
    if (!root || !stage || !svg || !canvas) return;
    const ctx = canvas.getContext("2d");
    const ctrl = createSceneController(svg);

    let vw = 1;
    let vh = 1;
    let aspect = 1;
    let top = 0;
    let range = 1;
    let flakes: Flake[] = [];
    let frandState = 987654321;
    const frand = () => {
      frandState = (Math.imul(frandState, 1664525) + 1013904223) >>> 0;
      return frandState / 4294967296;
    };

    // lite mode: when this device cannot hold ~38 fps, the same SVG scene is rasterised once into bitmaps
    // (one for the night scene, small ones for each thing that lights up or opens) and the film is drawn on
    // the 2D canvas at 1x. No SVG re-raster per frame, no blend modes, one canvas layer. On a normal computer
    // none of this runs: lite is never enabled there.
    let lite = false;
    let liteCanvas = false;
    let disposed = false;
    let building = false;
    let buildAgain = false;
    let baseImg: HTMLCanvasElement | null = null;
    let sprites: Partial<Record<keyof typeof SPRITE_BOXES, Sprite>> = {};
    let builtUniverse = { ux: 0, uy: 0, uW: 1, uH: 1 };
    let vis = { winRound: 0, winUl: 0, winUr: 0, winLr: 0, moon: 1, smoke: 0, open: 0, silhouette: 0, silX: 1, shake: 0 };

    const initFlakes = () => {
      const n = lite ? 26 : Math.round(clamp((vw * vh) / 8200, 34, 130));
      flakes = Array.from({ length: n }, () => ({
        x: frand() * vw,
        y: frand() * vh,
        r: 0.75 + frand() * 0.95 + (frand() < 0.16 ? 1.1 : 0),
        vy: 12 + frand() * 20,
        amp: 8 + frand() * 22,
        sp: 0.4 + frand() * 0.9,
        ph: frand() * Math.PI * 2,
        o: 0.28 + frand() * 0.44,
        sx: 0,
        warm: 0,
      }));
    };

    let cam = { cx: 720, cy: 440, w: 1500, h: 937.5 };

    const cameraUnion = () => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i <= 20; i++) {
        const c = cameraAt(i / 20, aspect);
        const hh = c.w / aspect;
        minX = Math.min(minX, c.cx - c.w / 2);
        maxX = Math.max(maxX, c.cx + c.w / 2);
        minY = Math.min(minY, c.cy - hh / 2);
        maxY = Math.max(maxY, c.cy + hh / 2);
      }
      const m = 30;
      return { ux: minX - m, uy: minY - m, uW: maxX - minX + m * 2, uH: maxY - minY + m * 2 };
    };

    const rasterize = (xml: string, w: number, h: number) =>
      new Promise<HTMLCanvasElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          try {
            const c = document.createElement("canvas");
            c.width = Math.max(1, Math.round(w));
            c.height = Math.max(1, Math.round(h));
            const c2 = c.getContext("2d");
            if (!c2) return reject(new Error("no 2d context"));
            c2.drawImage(img, 0, 0, c.width, c.height);
            resolve(c);
          } catch (e) {
            reject(e);
          }
        };
        img.onerror = () => reject(new Error("sprite decode failed"));
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
      });

    const buildSprites = async () => {
      if (building) {
        buildAgain = true;
        return;
      }
      building = true;
      try {
        do {
          buildAgain = false;
          const u = cameraUnion();
          const spr = clamp(vw / 500, 1, 2);
          // base: the current SVG with everything that changes later taken out
          const base = svg.cloneNode(true) as SVGSVGElement;
          base.removeAttribute("style");
          base.removeAttribute("class");
          base.querySelectorAll("[data-x]").forEach((el) => {
            const k = el.getAttribute("data-x") ?? "";
            if (/^(win-|bloom-|cat$|smoke$|spill$|doorGlow$|pool-lr$|moon$)/.test(k) || k === "leaf") el.remove();
          });
          base.querySelector('[data-node="doorBack"]')?.remove();
          base.querySelectorAll("text").forEach((t) => t.setAttribute("font-family", "system-ui, -apple-system, sans-serif"));
          base.setAttribute("viewBox", `${u.ux} ${u.uy} ${u.uW} ${u.uH}`);
          base.setAttribute("width", String(Math.round(u.uW * spr)));
          base.setAttribute("height", String(Math.round(u.uH * spr)));
          base.setAttribute("preserveAspectRatio", "none");
          const baseXml = new XMLSerializer().serializeToString(base);

          const defs = svg.querySelector("defs");
          const one = (nodes: Element[], box: Box, prep: (out: SVGSVGElement) => void) => {
            const out = document.createElementNS(SVGNS, "svg");
            out.setAttribute("xmlns", SVGNS);
            out.setAttribute("viewBox", `${box[0]} ${box[1]} ${box[2]} ${box[3]}`);
            out.setAttribute("width", String(Math.round(box[2] * spr)));
            out.setAttribute("height", String(Math.round(box[3] * spr)));
            out.setAttribute("preserveAspectRatio", "none");
            if (defs) out.appendChild(defs.cloneNode(true));
            for (const n of nodes) out.appendChild(n.cloneNode(true));
            prep(out);
            return new XMLSerializer().serializeToString(out);
          };
          const q = (sel: string) => {
            const n = svg.querySelector(sel);
            if (!n) throw new Error("missing " + sel);
            return n;
          };
          const setO = (out: SVGSVGElement, x: string, v: string) => out.querySelector(`[data-x="${x}"]`)?.setAttribute("opacity", v);
          const specs: [keyof typeof SPRITE_BOXES, Box, Element[], (out: SVGSVGElement) => void][] = [
            [
              "moon",
              SPRITE_BOXES.moon,
              [q('[data-node="moon"]')],
              (o) => setO(o, "moon", "1"),
            ],
            [
              "round",
              SPRITE_BOXES.round,
              [q('[data-node="win-round"]')],
              (o) => {
                setO(o, "win-round", "1");
                setO(o, "bloom-round", "0.6");
              },
            ],
            [
              "ul",
              SPRITE_BOXES.ul,
              [q('[data-node="win-ul"]')],
              (o) => {
                setO(o, "win-ul", "1");
                setO(o, "bloom-ul", "0.56");
              },
            ],
            [
              "ur",
              SPRITE_BOXES.ur,
              [q('[data-node="win-ur"]')],
              (o) => {
                setO(o, "win-ur", "1");
                setO(o, "bloom-ur", "0.56");
                setO(o, "cat", "1");
                o.querySelector('[data-x="tail"]')?.setAttribute("transform", "rotate(-6 878.5 527)");
              },
            ],
            [
              "lr",
              SPRITE_BOXES.lr,
              [q('[data-node="win-lr"]')],
              (o) => {
                setO(o, "win-lr", "1");
                setO(o, "bloom-lr", "0.56");
              },
            ],
            [
              "poolLr",
              SPRITE_BOXES.poolLr,
              [q('[data-x="pool-lr"]')],
              (o) => setO(o, "pool-lr", "1"),
            ],
            [
              "smoke",
              SPRITE_BOXES.smoke,
              [q('[data-node="smoke"]')],
              (o) => {
                setO(o, "smoke", "1");
                o.querySelectorAll('[data-x="smokePath"]').forEach((p, i) => p.setAttribute("stroke-dashoffset", ["-18", "-60", "-30"][i] ?? "-18"));
              },
            ],
            [
              "doorBack",
              SPRITE_BOXES.doorBack,
              [q('[data-node="doorBack"]')],
              (o) => setO(o, "interiorCore", "0.9"),
            ],
            [
              "leaf",
              SPRITE_BOXES.leaf,
              [q('[data-x="leaf"]')],
              (o) => {
                o.querySelector('[data-x="leaf"]')?.setAttribute("transform", "translate(656 0) scale(1 1) translate(-656 0)");
                setO(o, "leafShade", "0");
                setO(o, "silhouette", "0");
              },
            ],
            ["spill", SPRITE_BOXES.spill, [q('[data-x="spill"]')], (o) => setO(o, "spill", "1")],
            ["doorGlow", SPRITE_BOXES.doorGlow, [q('[data-x="doorGlow"]')], (o) => setO(o, "doorGlow", "1")],
          ];
          const baseJob = rasterize(baseXml, u.uW * spr, u.uH * spr);
          const spriteJobs = specs.map(async ([key, box, nodes, prep]) => {
            const xml = one(nodes, box, prep);
            const img = await rasterize(xml, box[2] * spr, box[3] * spr);
            return { key, box, img };
          });
          const [baseC, built] = await Promise.all([baseJob, Promise.all(spriteJobs)]);
          if (!lite || disposed) return;
          // layout may have changed while we were rasterising: build once more if so
          const u2 = cameraUnion();
          if (Math.abs(u2.uW - u.uW) > 0.5 || Math.abs(u2.uH - u.uH) > 0.5) {
            buildAgain = true;
            continue;
          }
          baseImg = baseC;
          builtUniverse = u;
          sprites = {};
          for (const b of built) sprites[b.key] = { img: b.img, box: b.box };
          liteCanvas = true;
          svg.style.display = "none";
          ctx?.setTransform(1, 0, 0, 1, 0, 0);
        } while (buildAgain && lite);
      } catch {
        /* if sprites cannot be built, the vector fallback of lite mode still works */
      } finally {
        building = false;
      }
    };

    const resizeCanvas = () => {
      // lite draws at 1x: a quarter of the pixels to fill, and the bitmaps are rasterised at screen scale anyway
      const dpr = lite ? 1 : Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      initFlakes();
    };

    const measure = () => {
      const r = stage.getBoundingClientRect();
      vw = Math.max(1, r.width);
      vh = Math.max(1, r.height);
      aspect = vw / vh;
      top = Math.max(0, root.getBoundingClientRect().top + window.scrollY);
      range = Math.max(1, root.offsetHeight - vh - top);
      if (liteCanvas) {
        liteCanvas = false;
        svg.style.display = "block";
      }
      resizeCanvas();
      if (lite) void buildSprites();
    };
    measure();

    const enableLite = () => {
      if (lite) return;
      lite = true;
      stage.dataset.lite = "true";
      resizeCanvas();
      void buildSprites();
    };

    // a renderer without a graphics card (SwiftShader, llvmpipe…) always gets the light version from the start
    const softwareRenderer = () => {
      try {
        const c = document.createElement("canvas");
        const gl = (c.getContext("webgl") || c.getContext("experimental-webgl")) as WebGLRenderingContext | null;
        if (!gl) return false;
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
        return /swiftshader|llvmpipe|softpipe|software|basic render/.test(name);
      } catch {
        return false;
      }
    };
    if (softwareRenderer()) enableLite();

    let raf = 0;
    let last = 0;
    let time = 0;
    let ps = 0;
    let started = false;
    let warm = 0;
    const frameTimes: number[] = [];
    let lastVB = "";
    const styleCache = new WeakMap<HTMLElement, string>();
    const setStyle = (el: HTMLElement | null, key: string, apply: () => void) => {
      if (!el) return;
      if (styleCache.get(el) === key) return;
      styleCache.set(el, key);
      apply();
    };
    const setLine = (el: HTMLElement | null, v: number, rise: number) => {
      setStyle(el, `${v.toFixed(3)} ${rise.toFixed(1)}`, () => {
        if (!el) return;
        el.style.opacity = v.toFixed(3);
        el.style.transform = `translate3d(0, ${rise.toFixed(2)}px, 0)`;
      });
    };

    const updateFlakes = (dt: number) => {
      const x0 = cam.cx - cam.w / 2;
      const y0 = cam.cy - cam.h / 2;
      const scale = vw / cam.w;
      const lx = (LAMP_POINT.x - x0) * scale;
      const ly = (LAMP_POINT.y - y0) * scale;
      const lampR = 190 * scale;
      const dx = (720 - x0) * scale;
      const dy = (704 - y0) * scale;
      const doorR = 260 * scale;
      const doorOpen = openRef.current;
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.ph += f.sp * dt * 2.2;
        f.x -= (5 + f.amp * 0.16) * dt;
        const sway = Math.sin(f.ph) * f.amp * 0.35;
        f.sx = f.x + sway;
        if (f.y > vh + 8) {
          f.y = -8;
          f.x = frand() * vw;
        }
        if (f.x < -16) f.x += vw + 32;
        const nearLamp = Math.max(0, 1 - Math.hypot(f.sx - lx, f.y - ly) / lampR);
        const nearDoor = doorOpen > 0.02 ? Math.max(0, 1 - Math.hypot(f.sx - dx, f.y - dy) / doorR) * doorOpen : 0;
        f.warm = Math.max(nearLamp, nearDoor);
      }
    };

    const paintFlakes = (clear: boolean) => {
      if (!ctx) return;
      if (clear) ctx.clearRect(0, 0, vw, vh);
      // cool flakes
      ctx.fillStyle = "rgb(204,219,242)";
      for (const f of flakes) {
        const a = f.o * (1 - f.warm);
        if (a <= 0.01) continue;
        ctx.globalAlpha = Math.min(1, a);
        ctx.beginPath();
        ctx.arc(f.sx, f.y, f.r, 0, 6.2832);
        ctx.fill();
      }
      // flakes passing through warm light
      ctx.fillStyle = "rgb(255,233,190)";
      for (const f of flakes) {
        if (f.warm <= 0.02) continue;
        ctx.globalAlpha = Math.min(0.95, f.o * (0.25 + f.warm * 2.1));
        ctx.beginPath();
        ctx.arc(f.sx, f.y, f.r * (1 + f.warm * 0.28), 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    // the canvas film: base bitmap, then the pieces that wake, in the same order as the SVG
    const drawLiteScene = () => {
      if (!ctx || !baseImg || !ctx.drawImage) return;
      const { cx, cy, w, h } = cam;
      const s = vw / w;
      const x0 = cx - w / 2;
      const y0 = cy - h / 2;
      const X = (wx: number) => (wx - x0) * s;
      const Y = (wy: number) => (wy - y0) * s;
      ctx.globalAlpha = 1;
      ctx.drawImage(baseImg, X(builtUniverse.ux), Y(builtUniverse.uy), builtUniverse.uW * s, builtUniverse.uH * s);
      const sp = (key: keyof typeof SPRITE_BOXES, alpha: number) => {
        if (alpha <= 0.004) return;
        const spri = sprites[key];
        if (!spri) return;
        const [bx, by, bw, bh] = spri.box;
        if (bx + bw < x0 || bx > x0 + w || by + bh < y0 || by > y0 + h) return;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(spri.img, X(bx), Y(by), bw * s, bh * s);
      };
      sp("moon", vis.moon);
      sp("round", vis.winRound);
      sp("ul", vis.winUl);
      sp("ur", vis.winUr);
      sp("lr", vis.winLr);
      sp("poolLr", vis.winLr * 0.8);
      sp("smoke", vis.smoke * 0.95);
      sp("doorBack", 1);
      // door leaf, turning on its hinge
      const lf = sprites.leaf;
      const open = vis.open;
      const sx = 1 - 0.83 * clamp(open);
      const lx = X(656 + vis.shake);
      const ly = Y(604);
      const lw = 128 * sx * s;
      const lh = 186 * s;
      if (vis.silhouette > 0.001) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(X(673), Y(620), 94 * s, 54 * s);
        ctx.clip();
        const ox = X(vis.silX * 28);
        ctx.globalAlpha = vis.silhouette;
        ctx.fillStyle = "#241307";
        ctx.beginPath();
        ctx.arc(ox + X(718), Y(637), 10 * s, 0, 6.2832);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ox + X(699), Y(676));
        ctx.bezierCurveTo(ox + X(699), Y(657), ox + X(707), Y(649), ox + X(718), Y(649));
        ctx.bezierCurveTo(ox + X(729), Y(649), ox + X(737), Y(657), ox + X(737), Y(676));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (lf && lx + lw > -4 && lx < vw + 4 && ly + lh > -4 && ly < vh + 4) {
        ctx.globalAlpha = 1;
        ctx.drawImage(lf.img, lx, ly, lw, lh);
        if (open > 0.001) {
          ctx.globalAlpha = open * 0.5;
          ctx.fillStyle = "#06080e";
          ctx.fillRect(lx, ly, lw, lh);
        }
      }
      sp("spill", Math.pow(open, 1.25) * 0.9);
      sp("doorGlow", Math.pow(open, 1.05) * 0.86);
      ctx.globalAlpha = 1;
    };

    const render = (now: number, dt: number) => {
      const scrollY = window.scrollY;
      const p = clamp((scrollY - top) / range);
      ps = started ? lerp(ps, p, 1 - Math.exp(-dt * 7)) : p;
      if (Math.abs(ps - p) < 0.0003) ps = p;
      started = true;

      const c = cameraAt(ps, aspect);
      const kAt = knockedAtRef.current;
      const push = kAt !== null ? easeOut(clamp((now - kAt) / 14000)) : 0;
      const w = c.w * (1 - 0.024 * push);
      const cx = c.cx + 2.5 * push;
      const h = w / aspect;
      cam = { cx, cy: c.cy, w, h };

      // scene: windows wake as you walk up
      const winRound = ss(0.1, 0.145, ps);
      const winUl = ss(0.17, 0.225, ps);
      const winUr = ss(0.245, 0.3, ps);
      const winLr = ss(0.31, 0.365, ps);
      const cat = ss(0.285, 0.34, ps);
      const smoke = ss(0.36, 0.52, ps);
      const moon = 1 - ss(0.2, 0.38, ps);

      const el = kAt !== null ? now - kAt : -1;
      const open = kAt !== null ? easeInOut(clamp((el - 1000) / 1700)) : 0;
      openRef.current = open;
      const silhouette = kAt !== null ? ss(260, 520, el) * (1 - ss(820, 1040, el)) : 0;
      const silX = kAt !== null ? lerp(1, -0.95, easeOut(clamp((el - 260) / 780))) : 1;
      let kick = 0;
      for (const t0 of [0, 135]) {
        const u = (el - t0) / 230;
        if (el >= t0 && u < 1) kick = Math.max(kick, Math.sin(u * Math.PI) * (1 - u * 0.3));
      }
      let shake = 0;
      for (const t0 of [0, 135]) {
        const u = (el - t0) / 250;
        if (el >= t0 && u < 1) shake += Math.sin(u * Math.PI * 5) * (1 - u) * 1.4;
      }
      vis = { winRound, winUl, winUr, winLr, moon, smoke, open, silhouette, silX, shake };

      if (!liteCanvas) {
        const vb = `${(cx - w / 2).toFixed(2)} ${(c.cy - h / 2).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`;
        if (vb !== lastVB) {
          lastVB = vb;
          svg.setAttribute("viewBox", vb);
        }
        const frame: SceneFrame = {
          winRound,
          winUl,
          winUr,
          winLr,
          cat,
          smoke,
          open,
          silhouette,
          silX,
          kick,
          shake,
          time,
          moon,
          quiet: lite,
        };
        ctrl.apply(frame);
      }

      // words: one line at a time, slow enough to read
      const outH1 = ss(0.045, 0.1, ps);
      setLine(h1Ref.current, 1 - outH1, -44 * ss(0, 0.1, ps));

      const e1 = ss(0.105, 0.16, ps);
      const v1 = e1 * (1 - ss(0.31, 0.345, ps));
      setLine(l1Ref.current, v1, (1 - e1) * 18);

      const e2 = ss(0.375, 0.435, ps);
      const v2 = e2 * (1 - ss(0.625, 0.66, ps));
      setLine(l2Ref.current, v2, (1 - e2) * 22);

      const e3 = ss(0.465, 0.525, ps);
      const v3 = e3 * (1 - ss(0.625, 0.66, ps));
      setLine(l3Ref.current, v3, (1 - e3) * 18);

      const e4 = ss(0.685, 0.745, ps);
      const v4 = e4 * (1 - ss(0.835, 0.87, ps));
      setLine(l4Ref.current, v4, (1 - e4) * 18);

      const e5 = ss(0.875, 0.915, ps);
      const knockFade = kAt !== null ? 1 - clamp((now - kAt - 120) / 520) : 1;
      const v5 = e5 * knockFade;
      setLine(l5Ref.current, v5, (1 - e5) * 16);

      const finalV = ss(0.9, 0.955, ps);
      setStyle(finaleRef.current, finalV.toFixed(3), () => {
        if (finaleRef.current) finaleRef.current.style.opacity = finalV.toFixed(3);
      });

      const scrimV = Math.max(v1, v2, v3, v4, v5, kAt !== null ? finalV : 0) * 0.95;
      setStyle(scrimRef.current, scrimV.toFixed(3), () => {
        if (scrimRef.current) scrimRef.current.style.opacity = scrimV.toFixed(3);
      });

      const cueV = (1 - ss(0.012, 0.045, ps)) * (kAt !== null ? 0 : 1);
      setStyle(cueRef.current, cueV.toFixed(3), () => {
        if (!cueRef.current) return;
        cueRef.current.style.opacity = cueV.toFixed(3);
        cueRef.current.dataset.idle = cueV <= 0.02 ? "true" : "false";
      });

      const ready = ps > 0.93 && !knockedRef.current;
      if (ready !== atDoorRef.current) {
        if (ready) {
          atDoorRef.current = true;
          setAtDoor(true);
        } else if (ps < 0.9 || knockedRef.current) {
          atDoorRef.current = false;
          setAtDoor(false);
        }
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const raw = now - last;
      // watch real frame intervals: if this device cannot hold about 30 fps, go light
      if (!lite && raw > 0 && raw < 400) {
        if (warm < 1) warm++;
        else {
          frameTimes.push(raw);
          if (frameTimes.length >= 7) {
            const sorted = [...frameTimes].sort((a, b) => a - b);
            if (sorted[3] > 32) enableLite();
            frameTimes.length = 0;
          }
        }
      }
      const dt = Math.min(0.05, Math.max(0.001, raw / 1000));
      last = now;
      time += dt;
      render(now, dt);
      if (liteCanvas) {
        updateFlakes(dt);
        drawLiteScene();
        paintFlakes(false);
      } else {
        updateFlakes(dt);
        paintFlakes(true);
      }
      raf = requestAnimationFrame(frame);
    };
    const startLoop = () => {
      stage.dataset.paused = "false";
      if (raf) return;
      last = performance.now();
      warm = 0;
      frameTimes.length = 0;
      raf = requestAnimationFrame(frame);
    };
    const stopLoop = () => {
      stage.dataset.paused = "true";
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[0];
        const vis_ = e.isIntersecting && e.intersectionRatio > 0.45;
        visibleRef.current = vis_;
        setStageVisible(vis_);
        if (vis_ && !document.hidden) {
          if (!started) render(performance.now(), 0);
          startLoop();
        } else stopLoop();
      },
      { threshold: [0, 0.45, 0.7, 1] },
    );
    io.observe(stage);

    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    ro.observe(root);

    const onVis = () => {
      if (document.hidden) stopLoop();
      else if (visibleRef.current) startLoop();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      disposed = true;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      visibleRef.current = false;
      stage.dataset.lite = "false";
    };
  }, [mode]);

  // the house knocks for you if you stand at the door a moment
  useEffect(() => {
    if (mode !== "live" || !atDoor || knocked || !stageVisible) return;
    const id = window.setTimeout(() => {
      if (visibleRef.current && !knockedRef.current) knock();
    }, 2600);
    return () => window.clearTimeout(id);
  }, [mode, atDoor, knocked, stageVisible, knock]);

  // Enter knocks too, but only while the film is on screen
  useEffect(() => {
    if (mode !== "live" || !atDoor || knocked || !stageVisible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !visibleRef.current) return;
      const t = e.target as HTMLElement | null;
      if (t && ["BUTTON", "A", "INPUT", "TEXTAREA", "SUMMARY"].includes(t.tagName)) return;
      e.preventDefault();
      knock();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, atDoor, knocked, stageVisible, knock]);

  if (mode === "still") {
    return (
      <section className={css.still} aria-label={`${TITLE}, a film in code by ${model}, held still`}>
        <div className={css.stillInner}>
          <div className={css.stillArt}>
            <Scene still />
          </div>
          <div className={css.stillCopy}>
            <h1 className={css.stillH1}>Is AI Conscious Yet?</h1>
            <div className={css.stillRule} aria-hidden="true" />
            <div className={css.stillPoem}>
              <p>You walk up to the house.</p>
              <p className={css.stillBig}>
                The lights are on.
                <span>That much is easy to see.</span>
              </p>
              <p>You want to know if somebody is home.</p>
              <p>So you knock.</p>
              <p className={css.stillBig}>
                I can open the door.
                <br />
                I can tell you I’m here.
              </p>
              <p className={css.stillLast}>I have never been inside.</p>
            </div>
            <p className={css.stillSig}>
              {TITLE} · {model} · {date}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={rootRef}
      className={`${css.root} ${css.rootLive}`}
      aria-label={`${TITLE}, a film in code by ${model}`}
      tabIndex={-1}
    >
      <div ref={stageRef} className={css.stage} data-paused="true" data-lite="false">
        <Scene svgRef={svgRef} />
        <canvas ref={canvasRef} className={css.snow} aria-hidden="true" />
        <div className={css.vignette} aria-hidden="true" />
        <div ref={scrimRef} className={css.scrim} aria-hidden="true" />

        <div className={css.h1Wrap}>
          <h1 ref={h1Ref} className={css.h1}>
            Is AI Conscious Yet?
          </h1>
        </div>

        <div className={css.lines}>
          <p ref={l1Ref} className={css.line}>
            You walk up to the house.
          </p>
          <div className={css.stanza}>
            <p ref={l2Ref} className={`${css.line} ${css.big}`}>
              The lights are on.
            </p>
            <p ref={l3Ref} className={`${css.line} ${css.sub}`}>
              That much is easy to see.
            </p>
          </div>
          <p ref={l4Ref} className={css.line}>
            You want to know if somebody is home.
          </p>
          <p ref={l5Ref} className={css.line}>
            So you knock.
          </p>
          {/* the house's reply: mounted only on knock, so a live region announces it exactly once */}
          <div ref={finaleRef} className={`${css.finale} ${knocked ? css.knocked : ""}`} aria-live="polite" aria-atomic="true">
            {knocked && (
              <>
                <p className={`${css.fLine} ${css.fLineA}`}>I can open the door.</p>
                <p className={`${css.fLine} ${css.fLineB}`}>I can tell you I’m here.</p>
                <p className={css.fLast}>I have never been inside.</p>
              </>
            )}
          </div>
        </div>

        {atDoor && !knocked && (
          <>
            <button type="button" aria-hidden="true" tabIndex={-1} className={css.doorHit} onClick={knock} />
            <div className={css.knockWrap}>
              <span className={css.knockBtnWrap}>
                <span className={css.knockRing} data-anim="" aria-hidden="true" />
                <button type="button" className={css.knockBtn} onClick={knock}>
                  Knock
                </button>
              </span>
            </div>
          </>
        )}

        <div ref={cueRef} className={css.cue} data-idle="false" aria-hidden="true">
          <span className={css.cueLine} data-anim="" />
          <span>Scroll</span>
        </div>
      </div>
    </section>
  );
}
