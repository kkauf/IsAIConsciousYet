"use client";

import { useEffect, useRef, useState } from "react";

const TAU = 2 * Math.PI;

export default function RubinsVaseFilm() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const playingRef = useRef(true);
  const syncRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    playingRef.current = !reduce.matches;
    setPlaying(!reduce.matches);

    let seen = true;
    let frame = 0;
    let last = 0;
    let time = 0;
    let w = 0;
    let ratio = 0;

    let seed = 17041;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const dust: [number, number, number, number][] = Array.from({ length: 850 }, () => [
      rand() * 700,
      rand() * 560,
      rand(),
      rand() * TAU,
    ]);

    const layer = document.createElement("canvas");
    const g = layer.getContext("2d");
    if (!g) return;

    const silhouettes: Record<number, Path2D> = {};
    let rings: [number, number, number][] = [];

    function etch() {
      if (!g) return;
      g.clearRect(0, 0, 700, 560);
      for (const side of [-1, 1]) {
        g.save();
        g.translate(350, 0);
        g.scale(side, 1);
        const warm = side > 0;
        for (let j = 166; j >= 0; j--) {
          const u = j / 166;
          const v = Math.sin(u * 1.57);
          const a = 1 - Math.exp(-u * 8);
          const b = 1 - Math.exp(-u * 4);
          const h = warm ? 4 : -5;
          const shade = g.createLinearGradient(0, 5, 0, 550);
          const colors = warm
            ? ["#492021", "#ed6d47", "#ffba7d", "#ff774e", "#ffd7a5", "#fc7949", "#923f30", "#4b2721"]
            : ["#112541", "#4e80d4", "#a3e6fc", "#507cda", "#d1f8ff", "#73acf9", "#435ea5", "#1c315c"];
          const stops = [0, 0.18, 0.34, 0.415, 0.508, 0.625, 0.79, 1];
          colors.forEach((col, k) => shade.addColorStop(stops[k], col));

          const line = new Path2D();
          line.moveTo(301 + 155 * u, -20);
          line.bezierCurveTo(145 + 245 * v, -3, 73 + 244 * v, 63 - 49 * v, 61 + 293 * v, 141 - 40 * v);
          line.bezierCurveTo(56 + 300 * v, 168 - 26 * v, 40 + 292 * v, 178 - 14 * v, 54 + 266 * v, 198 + 2 * v);
          line.bezierCurveTo(64 + 237 * v + 18 * a, 210 + 11 * b, 51 + 232 * v + 37 * a, 223 + 9 * a, 41 + 256 * v + 30 * a, 240 - 17 * b);
          line.bezierCurveTo(32 + 261 * v + 38 * a, 257 - 43 * b, 14 + 246 * v + 50 * a, 267 - 53 * b, 19 + 260 * v + 44 * a, 276 - 46 * b + h);
          line.bezierCurveTo(24 + 269 * v + 37 * a, 285 - 38 * b + h, 48 + 243 * v + 32 * a, 282 - 10 * b + h, 48 + 242 * v + 31 * a, 293 + 5 * b + h);
          line.bezierCurveTo(49 + 240 * v + 24 * a, 301 + 14 * b + h, 36 + 263 * v + 19 * a, 311 + 6 * b + h, 36 + 261 * v + 21 * a, 317 + 7 * b + h);
          line.bezierCurveTo(36 + 269 * v + 15 * a, 324 + 4 * b + h, 46 + 259 * v + 13 * a, 326 + 12 * b + h, 52 + 250 * v + 11 * a, 327 + 15 * b + h);
          line.bezierCurveTo(43 + 252 * v + 20 * a, 331 + 20 * b + h, 38 + 260 * v + 15 * a, 338 + 20 * b + h, 45 + 247 * v + 18 * a, 346 + 18 * b + h);
          line.bezierCurveTo(54 + 223 * v + 24 * a, 357 + 20 * b, 64 + 248 * v + 11 * a, 355 + 22 * b, 59 + 245 * v + 14 * a, 373 + 20 * b);
          line.bezierCurveTo(49 + 244 * v + 25 * a, 410 + 24 * b, 64 + 209 * v + 23 * a, 425 + 15 * b, 108 + 183 * v + 31 * a, 420 + 6 * b);
          line.bezierCurveTo(146 + 151 * v + 25 * a, 416 - 6 * b, 174 + 138 * v + 21 * a, 396 + 32 * b, 183 + 173 * v, 440 - 4 * b);
          line.bezierCurveTo(198 + 166 * v, 512 - 15 * b, 171 + 218 * v, 519, 138 + 284 * v, 600);
          if (!j) silhouettes[side] = line;
          g.globalAlpha = Math.min(1, (0.92 - 0.71 * u) * (0.76 + 0.24 * Math.cos(j * 0.39)) * (1 - 0.8 * u));
          g.lineWidth = j === 0 ? 1.65 : j % 11 === 0 ? 1.1 : 0.68;
          g.strokeStyle = j === 0 ? (warm ? "#ffeace" : "#effbff") : shade;
          g.stroke(line);
          if (j === 0) {
            g.globalAlpha = 0.23;
            g.lineWidth = 5;
            g.strokeStyle = warm ? "#ff893a" : "#6cabff";
            g.stroke(line);
          }
        }
        g.restore();
      }
    }

    function turn() {
      const tmp = document.createElement("canvas");
      tmp.width = 700;
      tmp.height = 560;
      const pen = tmp.getContext("2d");
      if (!pen) return;
      for (const side of [-1, 1]) {
        pen.setTransform(side, 0, 0, 1, 350, 0);
        if (silhouettes[side]) pen.fill(silhouettes[side]);
      }
      const pixels = pen.getImageData(0, 0, 700, 560).data;
      rings = [];
      for (let y = 96; y < 421; y++) {
        const edge = (s: number) => {
          let x = 0;
          while (x < 190 && pixels[4 * (700 * y + 350 + s * x) + 3] < 120) x++;
          return x;
        };
        const l = edge(-1);
        const r = edge(1);
        rings.push([350 + (r - l) / 2, y, (r + l) * 0.5]);
      }
    }

    function orb(x: number, y: number, r: number, color: string, k = 1) {
      if (!ctx) return;
      const p = ctx.createRadialGradient(x, y, 0, x, y, r);
      p.addColorStop(0, color);
      p.addColorStop(1, "transparent");
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, k);
      ctx.fillStyle = p;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      ctx.restore();
    }

    function vessel(t: number, k: number) {
      if (!ctx || k < 0.003) return;
      ctx.save();
      const light = Math.sin(t * 0.94) * 0.15;
      const material = ctx.createLinearGradient(256, 0, 444, 0);
      ["#a1cefa", "#48749c", "#b6e6f6", "#fcf8de", "#f7c799", "#a15634", "#ed9b5f"].forEach((v, i) =>
        material.addColorStop(i === 0 || i === 6 ? i / 6 : Math.min(1, Math.max(0, i / 6 + light)), v),
      );
      ctx.strokeStyle = material;
      for (let i = 0; i < rings.length; i++) {
        const [x, y, r] = rings[i];
        const edge = i === 0 || i === rings.length - 1;
        const glint = Math.pow(0.5 + 0.5 * Math.cos(y * 0.032 + t * 1.4), 6);
        const shine = 0.4 + 0.6 * Math.pow(0.5 + 0.5 * Math.cos(y * 2.1 + t * 2), 4);
        ctx.globalAlpha = k * (edge ? 1 : (0.35 + 0.44 * glint) * shine);
        ctx.lineWidth = edge ? 1.9 : 0.88;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.134, 0, 0, edge ? TAU : Math.PI);
        ctx.stroke();
      }
      ctx.restore();
    }

    function paint() {
      if (!ctx) return;
      const t = time;
      const phase = 0.5 - 0.5 * Math.cos((t * TAU) / 12);
      const x = 350;
      const f = Math.min(1, Math.max(0, (phase - 0.25) / 0.64));
      const k = f * f * (3 - 2 * f);
      ctx.clearRect(0, 0, 700, 560);
      ctx.globalCompositeOperation = "source-over";
      orb(290, 244, 290, "rgba(36,87,155,.25)");
      orb(400, 260, 260, "rgba(143,52,23,.22)");
      ctx.globalCompositeOperation = "lighter";
      for (const side of [-1, 1]) {
        const warm = side === 1;
        const level = warm ? phase : 1 - phase;
        ctx.save();
        ctx.beginPath();
        ctx.rect(warm ? 350 : 0, 0, 350, 560);
        ctx.clip();
        ctx.globalAlpha = (0.76 + 0.23 * level) * (1 - 0.85 * k);
        ctx.drawImage(layer, 0, 0, 700, 560);
        ctx.globalAlpha = (0.14 + 0.35 * level) * (1 - 0.96 * k);
        ctx.drawImage(layer, side * (2 + 3 * Math.sin(t * 0.65)), 1.5 * Math.cos(0.8 * t), 700, 560);
        const y = 130 + 265 * (0.5 - 0.5 * Math.cos(t * 0.56 + side * 0.9));
        orb(350 + side * 86, y, 202, warm ? "#803519" : "#245fa9", 0.46);
        ctx.restore();
      }
      vessel(t, k);
      for (const [px, py, s, fPhase] of dust) {
        ctx.globalAlpha = (0.12 + 0.7 * s * s) * (0.6 + 0.4 * Math.sin(fPhase + t * 0.75));
        ctx.fillStyle = px < 350 ? "#b6d9ff" : "#ffe0bf";
        ctx.fillRect(px + Math.sin(fPhase + t * 0.38) * 4, py + Math.cos(fPhase + t * 0.29) * 7, 0.4 + s * 0.97, 0.4 + s * 0.97);
      }
      ctx.globalAlpha = 1 - 0.93 * k;
      const pulse = 0.5 + 0.5 * Math.cos(t * 0.9);
      orb(x, 249, 35 + 22 * pulse, "rgba(255,225,187,.38)");
      orb(x, 249, 10, "#ffc285");
      orb(x, 249, 55, "rgba(255,238,220,.5)", 0.018);
      orb(x, 249, 76, "rgba(255,245,228,.64)", 0.011);
      ctx.fillStyle = "#fff8e9";
      ctx.beginPath();
      ctx.moveTo(x, 230);
      ctx.quadraticCurveTo(x + 1, 248, x + 10, 249);
      ctx.quadraticCurveTo(x + 1, 250, x, 268);
      ctx.quadraticCurveTo(x - 1, 250, x - 10, 249);
      ctx.quadraticCurveTo(x - 1, 248, x, 230);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    function resize() {
      if (!c || !ctx || !g) return;
      const width = c.getBoundingClientRect().width;
      if (!width) return;
      w = Math.min(1550, Math.round(width * Math.min(window.devicePixelRatio || 1, 2)));
      if (w !== c.width || !ratio) {
        c.width = layer.width = w;
        c.height = layer.height = Math.round(w * 0.8);
        ratio = w / 700;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        etch();
        turn();
        paint();
      }
    }

    function tick(now: number) {
      if (!playingRef.current || !seen || document.hidden) return;
      if (!last || now - last >= 1000 / 26) {
        time += last ? Math.min(0.1, (now - last) / 1000) : 0;
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (playingRef.current && seen && !document.hidden) {
        frame = requestAnimationFrame(tick);
      }
    }
    syncRef.current = sync;

    const onReduce = () => {
      playingRef.current = !reduce.matches;
      setPlaying(!reduce.matches);
      sync();
    };
    const onVis = () => sync();
    const io = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      sync();
    });
    const ro = new ResizeObserver(resize);

    reduce.addEventListener("change", onReduce);
    document.addEventListener("visibilitychange", onVis);
    io.observe(c);
    ro.observe(c);
    resize();
    sync();

    return () => {
      syncRef.current = null;
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change", onReduce);
      document.removeEventListener("visibilitychange", onVis);
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  const togglePlay = () => {
    const next = !playingRef.current;
    playingRef.current = next;
    setPlaying(next);
    syncRef.current?.();
  };

  return (
    <figure className="relative flex items-center justify-center w-full h-[214px] sm:h-[290px] md:h-[440px] lg:h-[500px] select-none">
      <canvas
        ref={canvasRef}
        width={700}
        height={560}
        role="img"
        aria-label="Two profiles lit in blue and copper. The space between them forms a vase."
        className="w-full max-w-[460px] md:max-w-none h-full object-contain"
        style={{
          maskImage: "radial-gradient(ellipse 51% 52% at 50% 48%, black 39%, rgba(0,0,0,0.93) 58%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 51% 52% at 50% 48%, black 39%, rgba(0,0,0,0.93) 58%, transparent 100%)",
        }}
      />
      <figcaption className="absolute right-0 bottom-1 md:bottom-3 flex items-center gap-2.5 text-[10px] tracking-[0.1em] uppercase text-ash">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause film" : "Play film"}
          className="w-9 h-9 rounded-full border border-[#454850] text-bone hover:bg-[#30343a] flex items-center justify-center transition-colors"
        >
          {playing ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 6V18M15 6V18" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 4L19 12L6 20Z" />
            </svg>
          )}
        </button>
        <span className="hidden md:inline">
          Double Take <span className="text-dim mx-1">/</span> Rubin&rsquo;s Vase
        </span>
      </figcaption>
    </figure>
  );
}
