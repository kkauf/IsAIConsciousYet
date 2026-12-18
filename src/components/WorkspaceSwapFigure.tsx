"use client";

import { useEffect, useRef, useState } from "react";

const RIBBON_COUNT = 4;
const STRAND_COUNT = 19;

export default function WorkspaceSwapFigure() {
  const [swapped, setSwapped] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const outcomesRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const frameRef = useRef(0);
  const languageRef = useRef<HTMLElement>(null);
  const authorRef = useRef<HTMLElement>(null);

  const measureGeometry = () => {
    const svg = svgRef.current;
    const outcomes = outcomesRef.current;
    const w = Math.max(80, svg?.getBoundingClientRect().width || 280);
    if (!outcomes) {
      return { w, h: 260, ends: [32.5, 97.5, 162.5, 227.5] };
    }
    const box = outcomes.getBoundingClientRect();
    const h = Math.max(260, Math.round(box.height));
    const rows = Array.from(outcomes.children) as HTMLElement[];
    const ends =
      rows.length === RIBBON_COUNT
        ? rows.map((row) => {
            const r = row.getBoundingClientRect();
            return r.top - box.top + r.height / 2;
          })
        : [h * 0.125, h * 0.375, h * 0.625, h * 0.875];
    return { w, h, ends };
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const ns = "http://www.w3.org/2000/svg";
    svg.replaceChildren();

    const ribbons: SVGPathElement[][] = Array.from({ length: RIBBON_COUNT }, () => {
      const g = document.createElementNS(ns, "g");
      g.setAttribute("stroke-linecap", "round");
      svg.appendChild(g);
      return Array.from({ length: STRAND_COUNT }, (_, j) => {
        const path = document.createElementNS(ns, "path");
        path.setAttribute("vector-effect", "non-scaling-stroke");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", j === 9 ? "1.05" : "0.7");
        path.setAttribute("opacity", String(j === 9 ? 0.85 : 0.22 + Math.sin((j + 1) * 0.158) * 0.26));
        g.appendChild(path);
        return path;
      });
    });

    const draw = (t: number) => {
      const { w, h, ends } = measureGeometry();
      svg.style.height = `${h}px`;
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const cy = h * 0.49;
      ribbons.forEach((list, i) => {
        const end = ends[i] ?? 32.5 + i * 65;
        const active = i < 2 ? t : 0;
        const sign = i % 2 === 0 ? 1 : -1;
        const group = list[0]?.parentNode as SVGGElement | null;
        if (group) {
          group.style.color =
            i < 2
              ? `color-mix(in srgb, #94bdff ${12 + 88 * active}%, var(--color-bone))`
              : "var(--color-bone)";
        }
        list.forEach((path, k) => {
          const a = (k - 9) / 9;
          const x = w * 0.48;
          const left = cy + (i - 1.5) * 8 + 24 * a;
          const bend = sign * (18 + active * 13);
          const mid = cy + (end - cy) * 0.62 + sign * 13 * a + active * sign * 10;
          path.setAttribute(
            "d",
            `M 2 ${left} C ${w * 0.21} ${left + Math.sin(2.8 * a + i) * 25} ${w * 0.27} ${mid - bend - a * 24} ${x} ${mid} C ${w * 0.7} ${mid + bend + a * 24} ${w * 0.78} ${end - 22 * a} ${w - 2} ${end}`,
          );
        });
      });
    };

    const observer = new ResizeObserver(() => draw(progressRef.current));
    observer.observe(svg);
    if (outcomesRef.current) observer.observe(outcomesRef.current);
    draw(progressRef.current);

    return () => {
      cancelAnimationFrame(frameRef.current);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const groups = Array.from(svg.querySelectorAll("g"));
    const ribbons = groups.map((g) => Array.from(g.querySelectorAll("path")));
    if (ribbons.length !== RIBBON_COUNT) return;

    const draw = (t: number) => {
      const { w, h, ends } = measureGeometry();
      svg.style.height = `${h}px`;
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const cy = h * 0.49;
      ribbons.forEach((list, i) => {
        const end = ends[i] ?? 32.5 + i * 65;
        const active = i < 2 ? t : 0;
        const sign = i % 2 === 0 ? 1 : -1;
        const group = groups[i];
        if (group) {
          group.style.color =
            i < 2
              ? `color-mix(in srgb, #94bdff ${12 + 88 * active}%, var(--color-bone))`
              : "var(--color-bone)";
        }
        list.forEach((path, k) => {
          const a = (k - 9) / 9;
          const x = w * 0.48;
          const left = cy + (i - 1.5) * 8 + 24 * a;
          const bend = sign * (18 + active * 13);
          const mid = cy + (end - cy) * 0.62 + sign * 13 * a + active * sign * 10;
          path.setAttribute(
            "d",
            `M 2 ${left} C ${w * 0.21} ${left + Math.sin(2.8 * a + i) * 25} ${w * 0.27} ${mid - bend - a * 24} ${x} ${mid} C ${w * 0.7} ${mid + bend + a * 24} ${w * 0.78} ${end - 22 * a} ${w - 2} ${end}`,
          );
        });
      });
    };

    cancelAnimationFrame(frameRef.current);
    const from = progressRef.current;
    const to = swapped ? 1 : 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || from === to) {
      progressRef.current = to;
      draw(to);
      return;
    }

    for (const el of [languageRef.current, authorRef.current]) {
      if (!el || typeof el.animate !== "function") continue;
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { opacity: 0.15, transform: "translateY(5px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 420, easing: "ease-out" },
      );
    }

    const started = performance.now();
    const tick = (now: number) => {
      const u = Math.min(1, Math.max(0, (now - started) / 680));
      const eased = from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * u));
      progressRef.current = eased;
      draw(eased);
      if (u < 1) {
        frameRef.current = requestAnimationFrame(tick);
      }
    };
    frameRef.current = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frameRef.current);
  }, [swapped]);

  return (
    <section
      aria-labelledby="experiment-walkthrough"
      className="mt-12 md:mt-14 border-t border-rule pt-8 max-w-3xl"
    >
      <p className="text-[11px] tracking-[0.14em] uppercase text-ash">Interactive walkthrough · Figure 20</p>
      <h2
        id="experiment-walkthrough"
        className="font-serif font-light text-3xl md:text-4xl leading-[1.12] tracking-tight text-bone mt-3"
      >
        The experiment
      </h2>
      <p className="mt-4 font-serif text-lg md:text-xl leading-relaxed text-bone/85">
        Anthropic gave Claude a short Spanish passage without naming the language. Leaving every word of the prompt untouched, the team swapped Claude&rsquo;s internal signal for <em>Spanish</em> with its signal for <em>French</em> right as it read the question, then ran four tests.
      </p>

      <figure
        id="figure-20-study"
        aria-label="Interactive replay of four tasks from Figure 20 of Anthropic's July 2026 global workspace paper"
        className="my-8 rounded-xl border border-rule bg-[#94bdff]/[0.05] p-4 md:p-6 scroll-mt-20"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
          <div>
            <span className="block text-xs text-ash">Internal signal injected at the question</span>
            <strong
              data-testid="workspace-signal"
              className={`block font-serif text-xl md:text-2xl font-normal mt-0.5 transition-colors ${
                swapped ? "text-[#94bdff]" : "text-bone"
              }`}
            >
              {swapped ? "French (swapped)" : "Spanish (unchanged)"}
            </strong>
          </div>
          <button
            type="button"
            onClick={() => setSwapped((prev) => !prev)}
            aria-controls="workspace-outcomes"
            className="inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-full bg-[#94bdff] text-[#0b1829] hover:brightness-110 active:scale-[0.99] text-sm font-semibold transition cursor-pointer"
          >
            <svg
              viewBox="0 0 20 20"
              width="17"
              height="17"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 6H17L13 2M18 14H3L7 18" />
            </svg>
            <span>{swapped ? "Restore Spanish signal" : "Swap signal to French"}</span>
          </button>
        </div>

        <div className="grid grid-cols-[minmax(0,30%)_1fr] sm:grid-cols-[minmax(0,44%)_1fr] items-center py-3">
          <svg
            ref={svgRef}
            aria-hidden="true"
            className="block w-full h-[260px] overflow-visible"
            viewBox="0 0 300 260"
            preserveAspectRatio="none"
            fill="none"
          />
          <div ref={outcomesRef} id="workspace-outcomes">
            <div className="relative min-h-[65px] flex flex-col justify-center py-1.5 pl-3.5">
              <span
                aria-hidden="true"
                className={`absolute left-[-3px] top-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full ${
                  swapped ? "bg-[#94bdff]" : "bg-bone"
                }`}
              />
              <span className="text-sm text-[#c2c5cb] leading-snug mb-0.5">1. Name the passage&rsquo;s language</span>
              <b
                ref={languageRef}
                data-testid="workspace-language"
                className={`font-serif font-normal text-lg md:text-[22px] leading-tight ${
                  swapped ? "text-[#94bdff]" : "text-bone"
                }`}
              >
                {swapped ? "French" : "Spanish"}
              </b>
            </div>
            <div className="relative min-h-[65px] flex flex-col justify-center py-1.5 pl-3.5">
              <span
                aria-hidden="true"
                className={`absolute left-[-3px] top-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full ${
                  swapped ? "bg-[#94bdff]" : "bg-bone"
                }`}
              />
              <span className="text-sm text-[#c2c5cb] leading-snug mb-0.5">2. Name a famous author in that language</span>
              <b
                ref={authorRef}
                data-testid="workspace-author"
                className={`font-serif font-normal text-lg md:text-[22px] leading-tight ${
                  swapped ? "text-[#94bdff]" : "text-bone"
                }`}
              >
                {swapped ? "Victor Hugo" : "García Márquez"}
              </b>
            </div>
            <div className="relative min-h-[65px] flex flex-col justify-center py-1.5 pl-3.5">
              <span
                aria-hidden="true"
                className="absolute left-[-3px] top-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-bone"
              />
              <span className="text-sm text-[#c2c5cb] leading-snug mb-0.5">3. Continue writing the passage</span>
              <b className="font-serif font-normal text-lg md:text-[22px] leading-tight text-bone">
                Fluent Spanish
              </b>
            </div>
            <div className="relative min-h-[65px] flex flex-col justify-center py-1.5 pl-3.5">
              <span
                aria-hidden="true"
                className="absolute left-[-3px] top-1/2 -translate-y-1/2 w-[7px] h-[7px] rounded-full bg-bone"
              />
              <span className="text-sm text-[#c2c5cb] leading-snug mb-0.5">4. Spot a stray French sentence</span>
              <b className="font-serif font-normal text-lg md:text-[22px] leading-tight text-bone">
                Detected
              </b>
            </div>
          </div>
        </div>

        <div className="sr-only" role="status" aria-live="polite">
          {swapped
            ? "Signal swapped to French. Language reported as French, author changed to Victor Hugo. Continuation stays fluent Spanish and stray French sentence is still detected."
            : "Signal restored to Spanish. Language reported as Spanish, author García Márquez. Continuation stays fluent Spanish."}
        </div>

        <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-sm text-[#c2c5cb] leading-relaxed">
          <span>Four separate prompts on one Spanish passage. Curves group outcomes rather than literal wiring.</span>
          <a
            href="https://transformer-circuits.pub/2026/workspace/#fig-flex-auto-panels"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4 whitespace-nowrap"
          >
            Original Figure 20 ↗
          </a>
        </figcaption>
      </figure>

      <p className="font-serif text-lg md:text-xl leading-relaxed text-bone/85">
        The split was sharp. Asked to name the language or pick a famous author, Claude followed the French signal&mdash;answering &ldquo;French&rdquo; and switching from García Márquez to Victor Hugo. Asked to continue the story or catch a stray French sentence, it ignored the swap and handled the Spanish normally.
      </p>
      <p className="mt-4 font-serif text-lg md:text-xl leading-relaxed text-bone/80">
        Across eight passages in Figure 20, the reporting tasks followed the swap on nearly every trial while continuation and error-spotting barely budged. So far, the findings come only from Anthropic&rsquo;s own Claude tests.
      </p>
      <p className="mt-6 border-l-2 border-[#94bdff] pl-4 font-serif text-xl leading-relaxed text-bone">
        Anthropic calls this a functional divide: vast automatic processing in the background, paired with a smaller set of reportable signals&mdash;the <strong>J-space</strong>&mdash;that feeds explicit reporting and flexible reasoning.
      </p>
      <p className="mt-5 font-serif text-lg md:text-xl leading-relaxed text-bone/80">
        Engineers never built that divide on purpose. As the team wrote in its{" "}
        <a
          href="https://www.anthropic.com/research/global-workspace"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4"
        >
          July 2026 summary
        </a>
        , &ldquo;the J-space wasn&rsquo;t designed or programmed by us, but instead emerged on its own during Claude&rsquo;s training process.&rdquo; Neuroscientists study an analogous split between background routines and a shared broadcast channel under <em>global workspace theory</em>.
      </p>
    </section>
  );
}
