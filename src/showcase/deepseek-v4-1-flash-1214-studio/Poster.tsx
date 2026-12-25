import { CAPTIONS } from "./copy";
import { makeRng } from "./figure";
import styles from "./Hero.module.css";
import { Signature, Title } from "./parts";

type Dot = { x: number; y: number; r: number; o: number; c: string };

function makeDots(): Dot[] {
  const rng = makeRng(20261225);
  const dots: Dot[] = [];
  // motes drifting outside the window
  for (let i = 0; i < 30; i++) {
    const x = 30 + rng() * 560;
    const y = 40 + rng() * 620;
    const insideArch =
      x > 156 && x < 464 && y < 624 && (y >= 262 || (x - 310) ** 2 + (y - 262) ** 2 < 154 ** 2);
    if (insideArch) continue;
    dots.push({
      x,
      y,
      r: 0.7 + rng() * 1.2,
      o: 0.07 + rng() * 0.2,
      c: rng() < 0.5 ? "#ffc784" : "#a9c8ff",
    });
  }
  // dust held in the lamplight inside the arch
  let n = 0;
  while (n < 110) {
    const x = 174 + rng() * 272;
    const y = 148 + rng() * 458;
    if (y < 262) {
      const dx = x - 310;
      const dy = y - 262;
      if (dx * dx + dy * dy > 140 * 140) continue;
    }
    dots.push({
      x,
      y,
      r: 0.8 + rng() * 1.9,
      o: 0.14 + rng() * 0.62,
      c: x < 310 ? "#ffc784" : "#a9c8ff",
    });
    n++;
  }
  return dots;
}

const DOTS = makeDots();
const OUTSIDE = DOTS.filter((d) => d.x < 160 || d.x > 460 || d.y > 620);
const INSIDE = DOTS.filter((d) => !(d.x < 160 || d.x > 460 || d.y > 620));

function PosterArt() {
  return (
    <svg
      viewBox="0 0 620 690"
      role="presentation"
      focusable="false"
      aria-hidden="true"
      className={styles.artSvg}
    >
      <defs>
        <radialGradient id="iaicy-lamp" cx="50%" cy="64%" r="66%">
          <stop offset="0%" stopColor="#ffc478" stopOpacity="0.62" />
          <stop offset="34%" stopColor="#dd8642" stopOpacity="0.32" />
          <stop offset="70%" stopColor="#5e3118" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#1b0f09" stopOpacity="0.04" />
        </radialGradient>
        <linearGradient id="iaicy-q" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffc47c" />
          <stop offset="44%" stopColor="#ffe4c4" />
          <stop offset="58%" stopColor="#e2ebff" />
          <stop offset="100%" stopColor="#9cc2ff" />
        </linearGradient>
        <filter id="iaicy-blur-lg" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="20" />
        </filter>
      </defs>

      <g>
        {OUTSIDE.map((d, i) => (
          <circle key={i} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r={d.r.toFixed(2)} fill={d.c} opacity={d.o.toFixed(2)} />
        ))}
      </g>

      <ellipse cx="310" cy="390" rx="215" ry="255" fill="#ffab5f" opacity="0.13" filter="url(#iaicy-blur-lg)" />

      <path d="M160 620 L160 262 A150 150 0 0 1 460 262 L460 620 Z" fill="#0d0806" opacity="0.55" />
      <path d="M160 620 L160 262 A150 150 0 0 1 460 262 L460 620 Z" fill="url(#iaicy-lamp)" />

      <g>
        {INSIDE.map((d, i) => (
          <circle key={i} cx={d.x.toFixed(1)} cy={d.y.toFixed(1)} r={d.r.toFixed(2)} fill={d.c} opacity={d.o.toFixed(2)} />
        ))}
      </g>

      <text x="294" y="522" textAnchor="middle" fontSize="440" fontWeight="500" fill="#ffad60" opacity="0.5" filter="url(#iaicy-blur-lg)" className={styles.artGlyph}>
        ?
      </text>
      <text x="326" y="522" textAnchor="middle" fontSize="440" fontWeight="500" fill="#8fb8ff" opacity="0.45" filter="url(#iaicy-blur-lg)" className={styles.artGlyph}>
        ?
      </text>
      <text x="310" y="522" textAnchor="middle" fontSize="440" fontWeight="500" fill="url(#iaicy-q)" className={styles.artGlyph}>
        ?
      </text>

      <g stroke="#ffd7a8" strokeWidth="1.6" opacity="0.24">
        <line x1="310" y1="112" x2="310" y2="620" />
        <line x1="160" y1="262" x2="460" y2="262" />
      </g>
      <path d="M160 620 L160 262 A150 150 0 0 1 460 262 L460 620 Z" fill="none" stroke="#ffcb92" strokeOpacity="0.6" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M170 620 L170 262 A140 140 0 0 1 450 262 L450 620 Z" fill="none" stroke="#ffd8aa" strokeOpacity="0.16" strokeWidth="1.2" />

      <line x1="128" y1="620" x2="492" y2="620" stroke="#ffd2a0" strokeOpacity="0.55" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="154" y1="620" x2="154" y2="634" stroke="#ffd2a0" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" />
      <line x1="466" y1="620" x2="466" y2="634" stroke="#ffd2a0" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function Poster({ model, dateLabel }: { model: string; dateLabel: string }) {
  return (
    <section className={styles.poster} aria-labelledby="iaicy-title">
      <div className={styles.posterGrid}>
        <Title />
        <div className={styles.posterArt} aria-hidden="true">
          <PosterArt />
        </div>
        <ol className={styles.poem} aria-label="The story in six lines">
          {CAPTIONS.map((c) => (
            <li key={c.n} className={styles.poemLine}>
              <span className={styles.poemNum} aria-hidden="true">
                {c.n}
              </span>
              <span className={styles.poemText}>{c.text}</span>
            </li>
          ))}
        </ol>
        <Signature model={model} dateLabel={dateLabel} />
      </div>
    </section>
  );
}
