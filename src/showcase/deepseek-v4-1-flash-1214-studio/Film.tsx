"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CAPTIONS, JUMP_AT } from "./copy";
import { FilmEngine, TIERS } from "./engine";
import styles from "./Hero.module.css";
import { Signature, Title } from "./parts";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type Announcement = { seq: number; text: string };

export default function Film({ model, dateLabel }: { model: string; dateLabel: string }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const apertureRef = useRef<HTMLDivElement>(null);
  const captionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const railRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hintRef = useRef<HTMLDivElement>(null);
  const wakeRef = useRef<(() => void) | null>(null);

  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [announce, setAnnounce] = useState<Announcement | null>(null);
  const pausedRef = useRef(false);

  const togglePause = useCallback(() => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    wakeRef.current?.();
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
    const c = CAPTIONS[i];
    setAnnounce((prev) => ({ seq: (prev?.seq ?? 0) + 1, text: `${c.n}: ${c.text}` }));
  }, []);

  const onRailKeys = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
      const target = e.target as HTMLElement | null;
      const curAttr = target?.closest?.("button")?.getAttribute("data-index");
      const cur = curAttr != null ? Number(curAttr) : active;
      let next = cur;
      if (e.key === "ArrowRight") next = Math.min(CAPTIONS.length - 1, cur + 1);
      else if (e.key === "ArrowLeft") next = Math.max(0, cur - 1);
      else if (e.key === "Home") next = 0;
      else next = CAPTIONS.length - 1;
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
    let lastTick = 0;
    let lastCb = 0;
    let prevWork = 0;
    let pendingSample = false;
    let pCur = 0;
    let t = 0;
    let intro = 0;
    let activeIdx = -1;
    let dirty = true;
    let nextPaintAt = 0;
    let scrollAt = -1e9;

    // Adaptive quality: when the machine cannot keep up, step down a tier.
    // Slow frame gaps open a probe; the probe forces the canvas to finish
    // rasterising (a 1px readback) and measures real drawing cost, so an
    // externally busy machine never lowers the picture by itself.
    let tierIdx = 0;
    let vsync = 42;
    let slowRun = 0;
    let bigRun = 0;
    let cooldownUntil = 0;
    let probing = false;
    let probeUntil = 0;
    let probeCosts: number[] = [];
    const warmupUntil = performance.now() + 800;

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
        TIERS[tierIdx],
      );
      dirty = true;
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

    const degrade = () => {
      if (tierIdx >= TIERS.length - 1) {
        probing = false;
        return;
      }
      tierIdx += 1;
      stage.dataset.tier = String(tierIdx);
      slowRun = 0;
      bigRun = 0;
      probeCosts = [];
      pendingSample = false;
      nextPaintAt = 0;
      if (tierIdx >= TIERS.length - 1) probing = false;
      measure();
    };

    const evaluate = (now: number, gap: number, work: number) => {
      if (gap < 6) return;
      if (gap < vsync) vsync = Math.max(8, gap);
      if (now < warmupUntil) return;
      if (probing) {
        // work here is JS time plus a forced raster flush, so it is real cost.
        probeCosts.push(work);
        if (probeCosts.length >= 4 || now > probeUntil) {
          const sorted = [...probeCosts].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)];
          probeCosts = [];
          if (sorted.length >= 2 && median > 30) {
            degrade();
            if (!probing) cooldownUntil = now + 1200;
          } else {
            // Slow gaps, but the drawing itself is cheap: leave the picture alone.
            probing = false;
            slowRun = 0;
            bigRun = 0;
            cooldownUntil = now + 1200;
          }
        }
        return;
      }
      if (now < cooldownUntil) return;
      const slowGap = gap > Math.max(vsync * 1.85, 30);
      const bigGap = gap > Math.max(vsync * 4.5, 90);
      const slowWork = work > 24;
      const fastGap = gap < Math.max(vsync * 1.45, 18);
      if (slowGap || slowWork) slowRun = Math.min(3, slowRun + 1);
      else if (fastGap) slowRun = Math.max(0, slowRun - 1);
      if (bigGap) bigRun = Math.min(3, bigRun + 1);
      else if (fastGap) bigRun = Math.max(0, bigRun - 1);
      if (slowRun >= 3 || bigRun >= 2) {
        probing = true;
        probeCosts = [];
        probeUntil = now + 3000;
        slowRun = 0;
        bigRun = 0;
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const cbNow = typeof now === "number" ? now : performance.now();
      const paused = pausedRef.current;
      if (pendingSample) {
        pendingSample = false;
        if (!paused && lastCb > 0) evaluate(performance.now(), cbNow - lastCb, prevWork);
      }
      const dt = lastTick > 0 ? Math.min(0.1, Math.max(0, (cbNow - lastTick) / 1000)) : 0;
      lastTick = cbNow;

      const target = readProgress();
      const ease = 1 - Math.exp(-dt * 7.5);
      pCur += (target - pCur) * ease;
      if (Math.abs(target - pCur) < 0.0003) pCur = target;
      const settling = Math.abs(target - pCur) > 0.0002;
      if (!paused) {
        t += dt;
        if (intro < 1) intro = Math.min(1, intro + dt / 1.9);
      }

      const tier = TIERS[tierIdx];
      const scrolling = cbNow - scrollAt < 150;
      const moving = settling || scrolling || dirty || (!paused && intro < 1);
      const throttled =
        !paused && !moving && !probing && tier.ambientMs > 0 && cbNow < nextPaintAt;
      let painted = false;
      if (!throttled) {
        const w0 = performance.now();
        paint();
        if (probing) {
          // Force the pending canvas raster to finish, so the timing is honest.
          ctx.getImageData(0, 0, 1, 1);
        }
        prevWork = performance.now() - w0;
        painted = true;
        dirty = false;
        lastCb = cbNow;
        if (!moving) nextPaintAt = cbNow + tier.ambientMs;
      } else {
        lastCb = 0;
      }
      pendingSample = painted;
      if (paused && !settling && !dirty) {
        // Paused and still: let the frame loop sleep until something moves.
        pendingSample = false;
        lastTick = 0;
        lastCb = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastTick = 0;
      lastCb = 0;
      pendingSample = false;
    };

    const wake = () => {
      if (disposed || raf || !visible || document.hidden) return;
      raf = requestAnimationFrame(frame);
    };

    stage.dataset.tier = "0";
    measure();
    pCur = readProgress();
    paint();
    dirty = false;
    wakeRef.current = wake;

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        stage.dataset.onscreen = visible && !document.hidden ? "true" : "false";
        if (visible && !document.hidden) wake();
        else stop();
      },
      { threshold: 0, rootMargin: "-1px 0px -1px 0px" },
    );
    io.observe(section);

    const onVisibility = () => {
      stage.dataset.onscreen = visible && !document.hidden ? "true" : "false";
      if (document.hidden) stop();
      else wake();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const onScroll = () => {
      scrollAt = performance.now();
      wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const ro = new ResizeObserver(() => {
      measure();
      wake();
    });
    ro.observe(stage);
    ro.observe(aperture);
    ro.observe(section);

    document.fonts?.ready
      ?.then(() => {
        if (disposed) return;
        engine.setSerif(serif);
        dirty = true;
        wake();
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      wakeRef.current = null;
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section ref={sectionRef} className={styles.film} aria-labelledby="iaicy-title">
      <div
        ref={stageRef}
        className={styles.stage}
        data-onscreen="false"
        data-paused={paused ? "true" : "false"}
        data-tier="0"
      >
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
                    data-index={i}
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
      <p className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
        {announce ? <span key={announce.seq}>{announce.text}</span> : null}
      </p>
    </section>
  );
}
