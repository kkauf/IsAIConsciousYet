"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CAPTIONS, JUMP_AT } from "./copy";
import { FilmEngine } from "./engine";
import styles from "./Hero.module.css";
import { Signature, Title } from "./parts";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export default function Film({ model, dateLabel }: { model: string; dateLabel: string }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apertureRef = useRef<HTMLDivElement>(null);
  const captionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const railRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hintRef = useRef<HTMLDivElement>(null);

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  const togglePause = useCallback(() => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
  }, []);

  const jumpTo = useCallback((i: number) => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;
    const stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
    const travel = Math.max(1, section.offsetHeight - stage.offsetHeight);
    const rect = section.getBoundingClientRect();
    const docTop = window.scrollY + rect.top;
    const target = JUMP_AT[i] ?? 0;
    window.scrollTo({ top: Math.max(0, docTop - stickyTop + target * travel), behavior: "smooth" });
  }, []);

  const onRailKeys = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      let next = -1;
      if (e.key === "ArrowRight") next = Math.min(CAPTIONS.length - 1, active + 1);
      else if (e.key === "ArrowLeft") next = Math.max(0, active - 1);
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = CAPTIONS.length - 1;
      if (next < 0) return;
      e.preventDefault();
      jumpTo(next);
      railRefs.current[next]?.focus();
    },
    [active, jumpTo],
  );

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const aperture = apertureRef.current;
    if (!section || !stage || !canvas || !aperture) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const serifVar = getComputedStyle(document.body).getPropertyValue("--font-newsreader").trim();
    const serif = serifVar ? `${serifVar}, Georgia, serif` : "Georgia, serif";
    const engine = new FilmEngine(ctx, {
      count: window.innerWidth < 720 ? 950 : 1750,
      serif,
    });

    let stickyTop = 0;
    let travel = 1;
    let raf = 0;
    let disposed = false;
    let visible = true;
    let last = 0;
    let pCur = 0;
    let t = 0;
    let intro = 0;
    let activeIdx = -1;

    const readProgress = () => {
      const rect = section.getBoundingClientRect();
      return clamp01((stickyTop - rect.top) / travel);
    };

    const measure = () => {
      const stageBox = stage.getBoundingClientRect();
      const ap = aperture.getBoundingClientRect();
      const w = Math.max(1, Math.round(stageBox.width));
      const h = Math.max(1, Math.round(stageBox.height));
      const maxPixels = 4.2e6;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w * h * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (w * h));
      dpr = Math.max(1, dpr);
      stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
      travel = Math.max(1, section.offsetHeight - stage.offsetHeight);
      engine.resize(
        w,
        h,
        dpr,
        { x: ap.left - stageBox.left, y: ap.top - stageBox.top, w: ap.width, h: ap.height },
        w < 900,
      );
    };

    const paint = () => {
      const introEase = smooth(0, 1, intro);
      engine.draw({ p: pCur, t, intro });
      let idx = 0;
      for (let i = 0; i < CAPTIONS.length; i++) {
        const c = CAPTIONS[i];
        const el = captionRefs.current[i];
        if (pCur >= c.start - 0.0005) idx = i;
        if (!el) continue;
        const fin = c.start <= 0 ? 1 : smooth(c.start, c.start + 0.018, pCur);
        const fout = c.end >= 1 ? 1 : 1 - smooth(c.end - 0.018, c.end, pCur);
        const o = Math.min(fin, fout) * introEase;
        el.style.opacity = o.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - fin) * 16 - (1 - fout) * 10).toFixed(2)}px, 0)`;
      }
      if (hintRef.current) hintRef.current.style.opacity = (1 - smooth(0.004, 0.045, pCur)).toFixed(3);
      const seg = clamp01((pCur - CAPTIONS[idx].start) / (CAPTIONS[idx].end - CAPTIONS[idx].start));
      stage.style.setProperty("--seg", seg.toFixed(4));
      if (idx !== activeIdx) {
        activeIdx = idx;
        setActive(idx);
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const target = readProgress();
      const ease = 1 - Math.exp(-dt * 7.5);
      pCur += (target - pCur) * ease;
      if (Math.abs(target - pCur) < 0.0003) pCur = target;
      if (!pausedRef.current) {
        t += dt;
        if (intro < 1) intro = Math.min(1, intro + dt / 1.9);
      }
      paint();
    };

    const start = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    measure();
    pCur = readProgress();
    paint();

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible && !document.hidden) start();
        else stop();
      },
      { threshold: 0, rootMargin: "-1px 0px -1px 0px" },
    );
    io.observe(section);

    const onVisibility = () => {
      if (document.hidden) stop();
      else if (visible) start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);
    ro.observe(aperture);
    ro.observe(section);

    document.fonts?.ready
      ?.then(() => {
        if (disposed) return;
        engine.setSerif(serif);
        if (!raf && visible && !document.hidden) start();
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    <section ref={sectionRef} className={styles.film} aria-labelledby="iaicy-title">
      <div ref={stageRef} className={styles.stage}>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        <div className={styles.grid}>
          <Title />
          <div ref={apertureRef} className={styles.aperture} aria-hidden="true" />
          <div className={styles.captions} aria-label="The story in six lines">
            {CAPTIONS.map((c, i) => (
              <div
                key={c.n}
                ref={(el) => {
                  captionRefs.current[i] = el;
                }}
                className={styles.caption}
              >
                <span className={styles.capNum} aria-hidden="true">
                  {c.n}
                </span>
                <span className={styles.capText}>{c.text}</span>
              </div>
            ))}
          </div>
          <div className={styles.foot}>
            <div ref={hintRef} className={styles.hint} aria-hidden="true">
              <span className={styles.hintTrack}>
                <span className={styles.hintBead} />
              </span>
              Scroll to look
            </div>
            <Signature model={model} dateLabel={dateLabel} />
            <div className={styles.controls}>
              <button
                type="button"
                className={styles.pause}
                data-paused={paused ? "true" : "false"}
                onClick={togglePause}
              >
                {paused ? "Play" : "Pause"}
              </button>
              <nav className={styles.rail} aria-label="Chapters" onKeyDown={onRailKeys}>
                {CAPTIONS.map((c, i) => (
                  <button
                    key={c.n}
                    ref={(el) => {
                      railRefs.current[i] = el;
                    }}
                    type="button"
                    className={styles.tick}
                    aria-label={`${c.n}: ${c.text}`}
                    aria-current={active === i ? "step" : undefined}
                    onClick={() => jumpTo(i)}
                  >
                    <span className={styles.tickNum} aria-hidden="true">
                      {c.n}
                    </span>
                    <span className={styles.tickBar} aria-hidden="true" />
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
