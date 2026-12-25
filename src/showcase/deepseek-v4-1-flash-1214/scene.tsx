import { memo, type CSSProperties, type Ref } from "react";
import css from "./hero.module.css";

// The world of "Somebody's Home", drawn once as SVG. Live mode moves a camera over it and switches
// its lights and door from a small controller (createSceneController); still mode bakes the last
// frame (door open, every window lit) so it also reads with no script at all.

export const STILL_VIEW = "350 90 740 820";
const LIVE_VIEW = "0 0 1440 900";
const HINGE_X = 656;
const CAT = { cx: 889.5, by: 529 };
const LAMP = { x: 720, y: 586 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const R = rng(1214);

const STARS = Array.from({ length: 130 }, (_, i) => {
  const x = -320 + R() * 2080;
  const y = -640 + R() * 1080;
  const nearMoon = Math.hypot(x - 1030, y - 128) < 110;
  const tw = i < 24 && !nearMoon ? 0.7 + R() * 1.7 : 0;
  const ph = R() * Math.PI * 2;
  const dur = tw ? 5.4 / tw : 0;
  return { x, y, r: 0.5 + R() * 1.2, o: nearMoon ? 0 : 0.22 + R() * 0.6, tw, ph, dur, delay: (ph / (Math.PI * 2)) * dur };
});

const LEAF_COLORS = ["#14332e", "#0f2826", "#1a3f37", "#0d2422", "#1c443b"];
const LEAVES = Array.from({ length: 70 }, () => {
  const x = 444 + Math.pow(R(), 1.45) * 104;
  const y = 432 + R() * 322;
  return {
    x,
    y,
    rx: 4.6 + R() * 4.2,
    ry: 2.6 + R() * 2.4,
    rot: -70 + R() * 140,
    fill: LEAF_COLORS[Math.floor(R() * LEAF_COLORS.length)],
    o: 0.78 + R() * 0.22,
    snow: R() < 0.32,
  };
});

const STILL_FLAKES = Array.from({ length: 96 }, () => {
  const x = 350 + R() * 740;
  const y = 100 + R() * 800;
  const nearLamp = Math.hypot(x - 720, y - 600) < 200;
  return { x, y, r: 0.8 + R() * 1.8, o: nearLamp ? 0.45 + R() * 0.4 : 0.2 + R() * 0.4, warm: nearLamp };
});

// Clapboard lines drawn as two plain paths instead of a repeating pattern fill: same look, far less work
// for a software rasterizer.
const SIDING_DARK: string[] = [];
const SIDING_LIGHT: string[] = [];
for (let y = 180; y < 790; y += 13) {
  const inset = y < 396 ? ((396 - y) * 280) / 232 : 0;
  const xl = 440 + inset;
  const xr = 1000 - inset;
  if (xr - xl < 12) continue;
  const f = (n: number) => n.toFixed(1);
  SIDING_DARK.push(`M ${f(xl)} ${y}.2 H ${f(xr)}`);
  if (y > 184) SIDING_LIGHT.push(`M ${f(xl)} ${y - 1.4} H ${f(xr)}`);
}
const SIDING_DARK_D = SIDING_DARK.join(" ");
const SIDING_LIGHT_D = SIDING_LIGHT.join(" ");

function Curtains({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <>
      <path
        d={`M ${x} ${y} H ${x + w * 0.3} C ${x + w * 0.22} ${y + h * 0.34}, ${x + w * 0.32} ${y + h * 0.66}, ${x + w * 0.17} ${y + h} H ${x} Z`}
        fill="#a55c1f"
        opacity="0.44"
      />
      <path
        d={`M ${x + w} ${y} H ${x + w * 0.7} C ${x + w * 0.78} ${y + h * 0.34}, ${x + w * 0.68} ${y + h * 0.66}, ${x + w * 0.83} ${y + h} H ${x + w} Z`}
        fill="#a55c1f"
        opacity="0.44"
      />
      <rect x={x} y={y} width={w} height={h * 0.08} fill="#8a4a16" opacity="0.5" />
    </>
  );
}

function Window({
  id,
  x,
  y,
  w,
  h,
  still,
  children,
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  still: boolean;
  children?: React.ReactNode;
}) {
  return (
    <g data-node={`win-${id}`}>
      <ellipse
        data-x={`bloom-${id}`}
        cx={x + w / 2}
        cy={y + h / 2}
        rx={w * 1.85}
        ry={h * 1.6}
        fill="url(#dsWinBloom)"
        opacity={still ? 0.56 : 0}
      />
      <rect x={x - 9} y={y - 9} width={w + 18} height={h + 18} fill="#2b3a54" />
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} fill="#0b1320" />
      <rect x={x} y={y} width={w} height={h} fill="url(#dsGlassDark)" />
      <path d={`M ${x} ${y + h} L ${x + w * 0.55} ${y} L ${x + w * 0.8} ${y} L ${x + w * 0.12} ${y + h} Z`} fill="#a9c0e0" opacity="0.05" />
      <g data-x={`win-${id}`} opacity={still ? 1 : 0}>
        <rect x={x} y={y} width={w} height={h} fill="url(#dsGlassLit)" />
        <ellipse cx={x + w / 2} cy={y + h * 0.52} rx={w * 0.52} ry={h * 0.5} fill="url(#dsWinCore)" />
        {children}
      </g>
      <rect x={x + w / 2 - 2.2} y={y} width={4.4} height={h} fill="#101a2a" />
      <rect x={x} y={y + h * 0.44 - 2} width={w} height={4} fill="#101a2a" />
      <rect x={x} y={y} width={w} height={h} fill="none" stroke="#0c1524" strokeWidth={2} />
      <rect x={x - 13} y={y + h + 7} width={w + 26} height={6.5} fill="#33445f" />
      <rect x={x - 11} y={y + h + 3.5} width={w + 22} height={6} rx={3} fill="#c8d7ec" opacity="0.92" />
    </g>
  );
}

function Cat({ still }: { still: boolean }) {
  const { cx, by } = CAT;
  return (
    <g data-x="cat" opacity={still ? 1 : 0}>
      <path
        data-x="tail"
        transform={still ? `rotate(-8 ${cx - 11} ${by - 2})` : undefined}
        d={`M ${cx - 11} ${by - 2} C ${cx - 25} ${by - 1}, ${cx - 33} ${by - 9}, ${cx - 31} ${by - 22}`}
        fill="none"
        stroke="#2a1608"
        strokeWidth={4.6}
        strokeLinecap="round"
      />
      <path
        d={`M ${cx - 13} ${by} C ${cx - 17} ${by - 16}, ${cx - 15} ${by - 29}, ${cx - 5} ${by - 34} C ${cx + 5} ${by - 37}, ${cx + 13} ${by - 30}, ${cx + 13} ${by - 18} C ${cx + 13} ${by - 10}, ${cx + 11} ${by - 4}, ${cx + 9} ${by} Z`}
        fill="#2a1608"
      />
      <circle cx={cx - 4} cy={by - 36} r={9.2} fill="#2a1608" />
      <path
        d={`M ${cx - 12} ${by - 42} L ${cx - 13} ${by - 53} L ${cx - 4} ${by - 46} Z M ${cx + 4} ${by - 42} L ${cx + 5} ${by - 53} L ${cx - 4} ${by - 46} Z`}
        fill="#2a1608"
      />
      <circle cx={cx - 8} cy={by - 37} r={1.25} fill="#ffd690" />
      <circle cx={cx} cy={by - 37} r={1.25} fill="#ffd690" />
    </g>
  );
}

export const Scene = memo(function Scene({
  still = false,
  svgRef,
}: {
  still?: boolean;
  svgRef?: Ref<SVGSVGElement>;
}) {
  const leafTransform = still ? `translate(${HINGE_X} 0) scale(0.17 1) translate(${-HINGE_X} 0)` : undefined;
  return (
    <svg
      ref={svgRef}
      viewBox={still ? STILL_VIEW : LIVE_VIEW}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
    >
      <defs>
        <linearGradient id="dsSky" gradientUnits="userSpaceOnUse" x1="0" y1="-650" x2="0" y2="800">
          <stop offset="0" stopColor="#010308" />
          <stop offset="0.38" stopColor="#040b17" />
          <stop offset="0.6" stopColor="#0a182b" />
          <stop offset="0.76" stopColor="#11243c" />
          <stop offset="0.86" stopColor="#132840" />
          <stop offset="1" stopColor="#0b1424" />
        </linearGradient>
        <radialGradient id="dsHorizon" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#5f8fbf" stopOpacity="0.3" />
          <stop offset="0.55" stopColor="#3a6598" stopOpacity="0.1" />
          <stop offset="1" stopColor="#3a6598" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="dsMoonGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#d6e4f8" stopOpacity="0.4" />
          <stop offset="0.45" stopColor="#a8c2e4" stopOpacity="0.13" />
          <stop offset="1" stopColor="#a8c2e4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dsGlassDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0e1d31" />
          <stop offset="1" stopColor="#081120" />
        </linearGradient>
        <linearGradient id="dsGlassLit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe7b3" />
          <stop offset="0.45" stopColor="#ffc776" />
          <stop offset="1" stopColor="#f69a43" />
        </linearGradient>
        <radialGradient id="dsWinCore" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8e4" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#ffe09e" stopOpacity="0.34" />
          <stop offset="1" stopColor="#ffd282" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="dsWinBloom" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb45f" stopOpacity="0.58" />
          <stop offset="0.45" stopColor="#ffa04a" stopOpacity="0.19" />
          <stop offset="1" stopColor="#ffa04a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dsGlassDim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c5429" />
          <stop offset="1" stopColor="#3c2a16" />
        </linearGradient>
        <linearGradient id="dsDoorLeaf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#122e35" />
          <stop offset="0.48" stopColor="#1a434c" />
          <stop offset="1" stopColor="#0f272d" />
        </linearGradient>
        <linearGradient id="dsBrass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2cf8d" />
          <stop offset="0.5" stopColor="#c4924e" />
          <stop offset="1" stopColor="#7c5a2c" />
        </linearGradient>
        <radialGradient id="dsInterior" cx="0.5" cy="0.58" r="0.78">
          <stop offset="0" stopColor="#fff9e9" />
          <stop offset="0.28" stopColor="#ffe7b4" />
          <stop offset="0.6" stopColor="#ffc16c" />
          <stop offset="0.9" stopColor="#f39a42" />
          <stop offset="1" stopColor="#e28834" />
        </radialGradient>
        <radialGradient id="dsInteriorCore" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffdf4" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="#fff1cf" stopOpacity="0.36" />
          <stop offset="1" stopColor="#ffe9bd" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="dsDoorHalo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffc880" stopOpacity="0.6" />
          <stop offset="0.45" stopColor="#ffb062" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ffb062" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="dsLampHalo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe0ac" stopOpacity="0.8" />
          <stop offset="0.28" stopColor="#ffc076" stopOpacity="0.4" />
          <stop offset="0.6" stopColor="#ffa454" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ffa454" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="dsBulbGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8e6" stopOpacity="0.95" />
          <stop offset="0.35" stopColor="#ffe4aa" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe4aa" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="dsPool" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffba6e" stopOpacity="0.52" />
          <stop offset="0.55" stopColor="#ffa85c" stopOpacity="0.2" />
          <stop offset="1" stopColor="#ffa85c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dsSmoke" gradientUnits="userSpaceOnUse" x1="0" y1="240" x2="0" y2="104">
          <stop offset="0" stopColor="#a8bdd6" stopOpacity="0.4" />
          <stop offset="0.5" stopColor="#93aac6" stopOpacity="0.2" />
          <stop offset="1" stopColor="#8aa2c0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="dsGround" gradientUnits="userSpaceOnUse" x1="0" y1="790" x2="0" y2="1400">
          <stop offset="0" stopColor="#18263c" />
          <stop offset="0.16" stopColor="#111c2f" />
          <stop offset="0.48" stopColor="#0b1423" />
          <stop offset="1" stopColor="#070c15" />
        </linearGradient>
        <linearGradient id="dsPath" gradientUnits="userSpaceOnUse" x1="0" y1="830" x2="0" y2="1130">
          <stop offset="0" stopColor="#182640" />
          <stop offset="1" stopColor="#0f192b" />
        </linearGradient>
        <radialGradient id="dsSpill" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd699" stopOpacity="0.8" />
          <stop offset="0.34" stopColor="#ffbd78" stopOpacity="0.44" />
          <stop offset="0.7" stopColor="#ffa95c" stopOpacity="0.13" />
          <stop offset="1" stopColor="#ffa95c" stopOpacity="0" />
        </radialGradient>
        <clipPath id="dsLeafGlassClip">
          <rect x="673" y="620" width="94" height="54" />
        </clipPath>
      </defs>

      {/* ---- SKY ---- */}
      <rect x="-700" y="-900" width="2900" height="1940" fill="url(#dsSky)" />
      <ellipse cx="720" cy="560" rx="860" ry="330" fill="url(#dsHorizon)" />
      <g data-x="moon" data-node="moon" opacity={still ? 1 : 1}>
        <circle cx="1030" cy="128" r="104" fill="url(#dsMoonGlow)" />
        <circle cx="1030" cy="128" r="22" fill="#e8eef7" opacity="0.92" />
        <circle cx="1023" cy="122" r="4.5" fill="#c9d5e8" opacity="0.55" />
        <circle cx="1037" cy="134" r="3" fill="#c9d5e8" opacity="0.45" />
      </g>
      {STARS.map((s, i) =>
        s.tw && !still ? (
          <circle
            key={i}
            className={css.twinkle}
            data-twinkle=""
            style={
              {
                "--lo": (s.o * 0.42).toFixed(3),
                "--hi": s.o.toFixed(3),
                opacity: s.o,
                animationDuration: `${s.dur.toFixed(2)}s`,
                animationDelay: `-${s.delay.toFixed(2)}s`,
              } as CSSProperties
            }
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill="#dbe6f6"
          />
        ) : (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#dbe6f6" opacity={s.o} />
        ),
      )}

      {/* ---- NEIGHBOURS AND TREES (silhouettes behind the house) ---- */}
      <g>
        <path d="M -60 800 L -60 604 L 150 470 L 322 604 L 322 800 Z" fill="#060b15" />
        <path d="M -50 600 L 150 474 L 316 600" fill="none" stroke="#9fb4d2" strokeWidth="5" opacity="0.22" />
        <rect x="118" y="648" width="26" height="36" fill="#172539" />
        <rect x="212" y="664" width="26" height="36" fill="#1a2637" />
        <path d="M 1480 800 L 1480 612 L 1300 486 L 1122 612 L 1122 800 Z" fill="#060b15" />
        <path d="M 1130 608 L 1300 490 L 1470 608" fill="none" stroke="#9fb4d2" strokeWidth="5" opacity="0.22" />
        <rect x="1262" y="660" width="26" height="36" fill="#172539" />
        {/* left bare tree */}
        <g fill="none" stroke="#060b15" strokeLinecap="round">
          <path d="M 330 800 C 328 720, 336 640, 322 540 C 316 490, 322 440, 340 390" strokeWidth="13" />
          <path d="M 325 600 C 290 560, 260 520, 232 450" strokeWidth="7" />
          <path d="M 326 560 C 352 520, 380 486, 402 430" strokeWidth="6" />
          <path d="M 322 520 C 300 490, 286 450, 288 400" strokeWidth="5" />
          <path d="M 336 440 C 348 400, 372 366, 380 322" strokeWidth="5" />
          <path d="M 262 514 C 244 480, 214 462, 196 432" strokeWidth="3.5" />
          <path d="M 372 500 C 392 474, 420 462, 440 438" strokeWidth="3.5" />
          <path d="M 300 470 C 280 440, 262 420, 250 384" strokeWidth="3.5" />
          <path d="M 344 400 C 330 370, 326 344, 312 314" strokeWidth="3.5" />
          <path d="M 366 380 C 386 354, 396 330, 404 304" strokeWidth="3" />
        </g>
        {/* right bare tree */}
        <g fill="none" stroke="#060b15" strokeLinecap="round">
          <path d="M 1110 800 C 1112 730, 1104 660, 1118 570 C 1126 520, 1120 470, 1104 420" strokeWidth="12" />
          <path d="M 1112 610 C 1146 570, 1172 530, 1194 464" strokeWidth="7" />
          <path d="M 1116 560 C 1090 520, 1066 490, 1050 438" strokeWidth="6" />
          <path d="M 1118 520 C 1140 488, 1152 454, 1150 406" strokeWidth="5" />
          <path d="M 1108 460 C 1096 420, 1076 390, 1070 348" strokeWidth="5" />
          <path d="M 1168 524 C 1184 492, 1214 476, 1230 448" strokeWidth="3.5" />
          <path d="M 1084 500 C 1068 474, 1042 462, 1024 440" strokeWidth="3.5" />
          <path d="M 1138 430 C 1158 400, 1178 378, 1188 342" strokeWidth="3.5" />
        </g>
      </g>

      {/* ---- THE HOUSE ---- */}
      <g>
        {/* facade */}
        <path d="M 440 790 L 440 396 L 720 164 L 1000 396 L 1000 790 Z" fill="#101a2b" />
        <path d={SIDING_DARK_D} fill="none" stroke="#0a1220" strokeWidth="1.5" opacity="0.6" />
        <path d={SIDING_LIGHT_D} fill="none" stroke="#2a3d5a" strokeWidth="0.8" opacity="0.28" />
        <path d="M 440 396 L 720 164 L 1000 396" fill="none" stroke="#091120" strokeWidth="10" opacity="0.55" />
        {/* corner boards */}
        <rect x="440" y="420" width="12" height="370" fill="#1f2c44" />
        <rect x="988" y="420" width="12" height="370" fill="#1f2c44" />

        {/* chimney behind roof snow, above roof band */}
        <rect x="864" y="246" width="38" height="88" fill="#101827" />
        <rect x="890" y="246" width="12" height="88" fill="#1b2639" />
        <line x1="864" y1="272" x2="902" y2="272" stroke="#0a101c" strokeWidth="1.5" />
        <line x1="864" y1="298" x2="902" y2="298" stroke="#0a101c" strokeWidth="1.5" />
        <rect x="856" y="238" width="54" height="12" rx="1.5" fill="#1c283c" />
        <rect x="853" y="229" width="60" height="11" rx="4.5" fill="#c9d8ec" opacity="0.92" />

        {/* roof band and snow, split around the chimney */}
        <path d="M 392 448 L 720 176 L 1048 448" fill="none" stroke="#090e19" strokeWidth="30" strokeLinejoin="miter" />
        <path d="M 402 432 L 720 168 L 852 277" fill="none" stroke="#cbd9ec" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" opacity="0.92" />
        <path d="M 912 327 L 1038 432" fill="none" stroke="#cbd9ec" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" opacity="0.92" />
        {/* smoke */}
        <g data-x="smoke" data-node="smoke" opacity={still ? 0.95 : 0}>
          {[
            { d: "M 880 230 C 870 210, 902 200, 890 178 C 882 162, 910 152, 902 128", w: 11, dash: "46 92", off: -18 },
            { d: "M 886 228 C 900 206, 866 196, 882 172 C 892 156, 862 144, 874 116", w: 9, dash: "38 100", off: -60 },
            { d: "M 877 230 C 862 212, 890 198, 878 176 C 870 160, 896 146, 884 122", w: 7, dash: "30 110", off: -30 },
          ].map((s, i) => (
            <path
              key={i}
              data-x="smokePath"
              d={s.d}
              fill="none"
              stroke="url(#dsSmoke)"
              strokeWidth={s.w}
              strokeLinecap="round"
              strokeDasharray={s.dash}
              strokeDashoffset={still ? s.off : 0}
            />
          ))}
        </g>

        {/* gable round window */}
        <g data-node="win-round">
          <ellipse
            data-x="bloom-round"
            cx="720"
            cy="292"
            rx="96"
            ry="96"
            fill="url(#dsWinBloom)"
            opacity={still ? 0.6 : 0}
          />
          <circle cx="720" cy="292" r="33" fill="#2b3a54" />
          <circle cx="720" cy="292" r="26" fill="url(#dsGlassDark)" />
          <g data-x="win-round" opacity={still ? 1 : 0}>
            <circle cx="720" cy="292" r="26" fill="url(#dsGlassLit)" />
            <circle cx="720" cy="294" r="19" fill="url(#dsWinCore)" />
          </g>
          <circle cx="720" cy="292" r="26" fill="none" stroke="#0c1524" strokeWidth="2" />
          <path d="M 720 266 V 318 M 694 292 H 746" stroke="#101a2a" strokeWidth="4" />
        </g>

        {/* upper windows */}
        <Window id="ul" x={514} y={420} w={76} h={110} still={still}>
          <Curtains x={514} y={420} w={76} h={110} />
          <line x1="552" y1="420" x2="552" y2="452" stroke="#5b3413" strokeWidth="1.7" />
          <path d="M 543 452 H 561 L 558 462 H 546 Z" fill="#4a2a10" />
        </Window>
        <Window id="ur" x={850} y={420} w={76} h={110} still={still}>
          <Curtains x={850} y={420} w={76} h={110} />
          <Cat still={still} />
        </Window>

        {/* porch roof */}
        <path d="M 614 530 L 826 530 L 852 558 L 588 558 Z" fill="#070b14" />
        <rect x="586" y="554" width="268" height="11" fill="#2b3a54" />
        <rect x="580" y="544" width="280" height="12" rx="5" fill="#cbd9ec" opacity="0.92" />

        {/* porch posts */}
        <rect x="612" y="558" width="14" height="232" fill="#2b3a54" />
        <rect x="620" y="558" width="6" height="232" fill="#1b2740" />
        <rect x="608" y="774" width="22" height="16" fill="#33455f" />
        <rect x="814" y="558" width="14" height="232" fill="#2b3a54" />
        <rect x="814" y="558" width="6" height="232" fill="#1b2740" />
        <rect x="810" y="774" width="22" height="16" fill="#33455f" />

        {/* door: casing, glowing interior, leaf */}
        <rect x="640" y="586" width="160" height="204" fill="#2b3a54" />
        <rect x="644" y="590" width="152" height="200" fill="none" stroke="#1a2740" strokeWidth="1.5" />
        <rect x="656" y="602" width="128" height="188" fill="#0a0f18" />
        <g data-node="doorBack">
          <rect x="656" y="604" width="128" height="186" fill="url(#dsInterior)" />
          <ellipse
            data-x="interiorCore"
            cx="720"
            cy="714"
            rx="64"
            ry="82"
            fill="url(#dsInteriorCore)"
            opacity={still ? 0.88 : 0.5}
          />
        </g>
        <g data-x="leaf" data-node="leaf" transform={leafTransform}>
          <rect x="656" y="604" width="128" height="186" fill="url(#dsDoorLeaf)" />
          <rect x="663" y="611" width="114" height="172" fill="none" stroke="#0a1e23" strokeWidth="2.2" opacity="0.9" />
          {/* frosted glass */}
          <rect x="669" y="616" width="102" height="62" fill="#0a1a1e" />
          <rect x="673" y="620" width="94" height="54" fill="url(#dsGlassDim)" />
          <ellipse cx="720" cy="648" rx="42" ry="25" fill="url(#dsWinCore)" opacity="0.35" />
          <path
            d="M 673 620 H 697 C 690 636, 693 656, 684 674 H 673 Z M 767 620 H 743 C 750 636, 747 656, 756 674 H 767 Z"
            fill="#d8b07a"
            opacity="0.2"
          />
          {/* a shape comes to the glass after the knock */}
          <g clipPath="url(#dsLeafGlassClip)">
            <g data-x="silhouette" opacity="0" transform="translate(28 0)">
              <circle cx="718" cy="637" r="10" fill="#241307" />
              <path d="M 699 676 C 699 657, 707 649, 718 649 C 729 649, 737 657, 737 676 Z" fill="#241307" />
            </g>
          </g>
          <rect x="717.8" y="620" width="4.4" height="54" fill="#0d2226" />
          <rect x="673" y="645" width="94" height="4" fill="#0d2226" />
          <rect x="673" y="620" width="94" height="54" fill="none" stroke="#0c1e22" strokeWidth="2" />
          {/* lower panel */}
          <rect x="673" y="728" width="94" height="44" fill="#0f2930" />
          <rect x="673" y="728" width="94" height="44" fill="none" stroke="#0a1d22" strokeWidth="2" />
          <path d="M 676 770 H 764" stroke="#20505a" strokeWidth="1.5" opacity="0.55" />
          {/* brass knocker */}
          <g data-x="knocker">
            <circle cx="720" cy="698" r="7.5" fill="url(#dsBrass)" />
            <circle cx="720" cy="698" r="2.2" fill="#4d3515" />
            <circle cx="720" cy="706.5" r="10.5" fill="none" stroke="url(#dsBrass)" strokeWidth="3.6" />
          </g>
          {/* knob */}
          <circle cx="668" cy="722" r="4.2" fill="url(#dsBrass)" />
          <rect x="666.8" y="730" width="2.4" height="6" rx="1.2" fill="#8b6427" />
          {/* darkens as the leaf turns away */}
          <rect data-x="leafShade" x="656" y="604" width="128" height="186" fill="#06080e" opacity={still ? 0.5 : 0} />
        </g>
        {/* jamb shadow when open */}
        <rect x="656" y="604" width="3" height="186" fill="#0a0f18" opacity="0.5" />

        {/* lower-right window */}
        <Window id="lr" x={906} y={660} w={66} h={88} still={still}>
          <Curtains x={906} y={660} w={66} h={88} />
          {/* a little table lamp on the sill */}
          <rect x="930" y="744" width="42" height="4" fill="#3b2210" />
          <rect x="944" y="738" width="16" height="4" rx="1.5" fill="#3b2210" />
          <rect x="950.5" y="724" width="3" height="15" fill="#3b2210" />
          <path d="M 942 706 H 962 L 968 724 H 936 Z" fill="#3b2210" />
          <ellipse cx="952" cy="716" rx="20" ry="13" fill="url(#dsWinCore)" opacity="0.45" />
        </Window>
        {/* flower box under the lower-right window */}
        <rect x="894" y="757" width="90" height="12" fill="#1a283b" />
        <rect x="891" y="752" width="96" height="7" rx="3.5" fill="#c8d7ec" opacity="0.9" />
        <path d="M 902 752 C 900 742, 898 738, 894 734 M 970 752 C 972 742, 975 738, 979 735" fill="none" stroke="#14332e" strokeWidth="2.4" strokeLinecap="round" />

        {/* house number, right of the door */}
        <rect x="826" y="634" width="52" height="23" rx="2" fill="#0e1726" stroke="#41546f" strokeWidth="1.2" />
        <text
          x="852"
          y="650.5"
          textAnchor="middle"
          fontFamily="var(--font-public-sans), system-ui, sans-serif"
          fontSize="13"
          fontWeight="600"
          letterSpacing="2.2"
          fill="#e3c78d"
        >
          1214
        </text>

        {/* ivy on the left wall */}
        <g fill="none" stroke="#0d2422" strokeLinecap="round">
          <path d="M 470 790 C 466 720, 482 660, 470 590 C 462 540, 478 490, 470 450" strokeWidth="3" />
          <path d="M 506 790 C 514 730, 498 680, 512 610 C 520 566, 508 520, 520 480" strokeWidth="2.6" />
          <path d="M 540 790 C 536 750, 550 716, 544 672" strokeWidth="2.2" />
        </g>
        {LEAVES.map((l, i) => (
          <g key={i} transform={`rotate(${l.rot.toFixed(1)} ${l.x.toFixed(1)} ${l.y.toFixed(1)})`}>
            <ellipse cx={l.x} cy={l.y} rx={l.rx} ry={l.ry} fill={l.fill} opacity={l.o} />
            {l.snow && <ellipse cx={l.x - 1} cy={l.y - l.ry * 0.45} rx={l.rx * 0.36} ry={l.ry * 0.3} fill="#c8d7ec" opacity="0.7" />}
          </g>
        ))}

        {/* bench on the porch, left of the door */}
        <g>
          <rect x="536" y="692" width="5" height="57" fill="#16273e" />
          <rect x="599" y="692" width="5" height="57" fill="#16273e" />
          <rect x="532" y="698" width="76" height="4.5" fill="#1b2e48" />
          <rect x="532" y="709" width="76" height="4.5" fill="#1b2e48" />
          <rect x="532" y="720" width="76" height="5" fill="#1b2e48" />
          <rect x="528" y="738" width="84" height="11" fill="#131f32" />
          <rect x="533" y="749" width="6" height="41" fill="#111c2e" />
          <rect x="601" y="749" width="6" height="41" fill="#111c2e" />
        </g>

        {/* pendant porch lamp */}
        <rect x="718.5" y="558" width="3" height="8" fill="#0d1420" />
        <path d="M 702 566 H 738 L 731 579 H 709 Z" fill="#26364f" />
        <path d="M 702 566 H 738" stroke="#42587c" strokeWidth="2.2" />
        <path d="M 709 579 H 731" stroke="#ffd89a" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="720" cy="584" r="5.6" fill="#fff4d6" />
        <circle cx="720" cy="584" r="46" fill="url(#dsBulbGlow)" opacity="0.9" />
        {/* warm wash over the facade */}
        <ellipse cx="720" cy="606" rx="280" ry="255" fill="url(#dsLampHalo)" opacity="0.86" />
      </g>

      {/* ---- GROUND ---- */}
      <rect x="-700" y="790" width="2900" height="720" fill="url(#dsGround)" />
      <ellipse cx="250" cy="912" rx="290" ry="42" fill="#1b2a42" opacity="0.5" />
      <ellipse cx="1180" cy="900" rx="300" ry="46" fill="#182740" opacity="0.5" />
      <ellipse cx="720" cy="862" rx="220" ry="24" fill="#22334d" opacity="0.35" />
      <ellipse cx="150" cy="1010" rx="360" ry="56" fill="#0e1829" opacity="0.7" />
      <ellipse cx="1300" cy="1020" rx="380" ry="60" fill="#0d1727" opacity="0.7" />

      {/* path */}
      <path d="M 654 830 L 786 830 L 940 1130 L 500 1130 Z" fill="url(#dsPath)" />
      <path d="M 654 830 L 500 1130 M 786 830 L 940 1130" fill="none" stroke="#c8d7ec" strokeWidth="3" opacity="0.16" />
      <path d="M 628 900 H 812 M 596 976 H 846 M 560 1060 H 880" fill="none" stroke="#0a1220" strokeWidth="2.5" opacity="0.45" />

      {/* steps up to the door */}
      <rect x="612" y="812" width="216" height="18" fill="#172437" />
      <rect x="609" y="807" width="222" height="10" rx="3.5" fill="#b5c7e0" opacity="0.92" />
      <rect x="630" y="792" width="180" height="20" fill="#1c2a40" />
      <rect x="627" y="789" width="186" height="10" rx="3.5" fill="#c3d3e8" opacity="0.95" />

      {/* snow-laden bushes on either side */}
      <g>
        <ellipse cx="548" cy="784" rx="66" ry="26" fill="#0c1a26" />
        <ellipse cx="594" cy="789" rx="34" ry="15" fill="#0b1723" />
        <path
          d="M 486 781 C 489 766, 503 757, 516 757 C 522 746, 540 743, 551 749 C 563 743, 581 747, 587 757 C 601 759, 611 768, 614 781 C 598 774, 508 774, 486 781 Z"
          fill="#c2d2e8"
          opacity="0.9"
        />
        <path d="M 506 756 C 520 746, 544 744, 560 749 C 574 745, 588 750, 592 758 C 574 752, 528 752, 506 756 Z" fill="#dde8f6" opacity="0.55" />
        <ellipse cx="868" cy="786" rx="48" ry="22" fill="#0b1825" />
        <path
          d="M 828 784 C 830 772, 841 765, 851 765 C 857 756, 872 754, 881 759 C 891 755, 903 760, 906 768 C 915 770, 922 777, 924 784 C 910 778, 846 778, 828 784 Z"
          fill="#bfd0e6"
          opacity="0.88"
        />
        <path d="M 842 766 C 854 757, 872 756, 886 760 C 896 758, 906 763, 908 770 C 894 764, 862 763, 842 766 Z" fill="#dde8f6" opacity="0.5" />
      </g>

      {/* warm pools and light from the door */}
      <ellipse cx="720" cy="804" rx="196" ry="28" fill="url(#dsPool)" opacity={still ? 0.55 : 0.5} />
      <ellipse data-x="pool-lr" data-node="pool-lr" cx="938" cy="806" rx="122" ry="26" fill="url(#dsPool)" opacity={still ? 0.8 : 0} />
      <ellipse data-x="spill" data-node="spill" cx="720" cy="858" rx="370" ry="235" fill="url(#dsSpill)" opacity={still ? 0.95 : 0} />
      <ellipse data-x="doorGlow" data-node="doorGlow" cx="720" cy="700" rx="310" ry="270" fill="url(#dsDoorHalo)" opacity={still ? 0.9 : 0} />

      {/* snow in the still frame */}
      {still &&
        STILL_FLAKES.map((f, i) => (
          <circle key={i} cx={f.x} cy={f.y} r={f.r} fill={f.warm ? "#ffe9c4" : "#dfe9f7"} opacity={f.o} />
        ))}
    </svg>
  );
});

export type SceneFrame = {
  winRound: number;
  winUl: number;
  winUr: number;
  winLr: number;
  cat: number;
  smoke: number;
  open: number;
  silhouette: number;
  silX: number;
  kick: number;
  shake: number;
  time: number;
  moon: number;
  // lite mode: hold the ambient motion still so the scene layer stays cached on slow, GPU-less devices
  quiet: boolean;
};

export type SceneController = { apply: (f: SceneFrame) => void };

export function createSceneController(svg: SVGSVGElement): SceneController {
  const q = (name: string) => svg.querySelector<SVGElement>(`[data-x="${name}"]`);
  const qa = (name: string) => Array.from(svg.querySelectorAll<SVGElement>(`[data-x="${name}"]`));
  const el = {
    round: q("win-round"),
    ul: q("win-ul"),
    ur: q("win-ur"),
    lr: q("win-lr"),
    bRound: q("bloom-round"),
    bUl: q("bloom-ul"),
    bUr: q("bloom-ur"),
    bLr: q("bloom-lr"),
    cat: q("cat"),
    tail: q("tail"),
    smoke: q("smoke"),
    poolLr: q("pool-lr"),
    leaf: q("leaf"),
    leafShade: q("leafShade"),
    sil: q("silhouette"),
    knocker: q("knocker"),
    spill: q("spill"),
    doorGlow: q("doorGlow"),
    core: q("interiorCore"),
    smokePaths: qa("smokePath"),
    moon: q("moon"),
  };
  const smokeCfg = [
    { dash: 46, gap: 92, speed: 24, phase: 0 },
    { dash: 38, gap: 100, speed: 20, phase: 55 },
    { dash: 30, gap: 110, speed: 17, phase: 95 },
  ];
  // only touch the DOM when a value really changes: on a resting frame that is almost nothing
  const cache = new WeakMap<Element, Map<string, string>>();
  const setA = (n: SVGElement | null, name: string, v: string) => {
    if (!n) return;
    let m = cache.get(n);
    if (!m) {
      m = new Map();
      cache.set(n, m);
    }
    if (m.get(name) === v) return;
    m.set(name, v);
    n.setAttribute(name, v);
  };
  const setO = (n: SVGElement | null, v: number) => setA(n, "opacity", v.toFixed(3));
  return {
    apply(f) {
      setO(el.round, f.winRound);
      setO(el.ul, f.winUl);
      setO(el.ur, f.winUr);
      setO(el.lr, f.winLr);
      setO(el.bRound, f.winRound * 0.6);
      setO(el.bUl, f.winUl * 0.56);
      setO(el.bUr, f.winUr * 0.56);
      setO(el.bLr, f.winLr * 0.56);
      setO(el.cat, f.cat);
      setO(el.smoke, f.smoke * 0.95);
      setO(el.poolLr, f.winLr * 0.8);
      setO(el.moon, f.moon);
      if (f.cat > 0.002) {
        const a = f.quiet ? -6 : -6 + 7 * Math.sin(f.time * 1.7);
        setA(el.tail, "transform", `rotate(${a.toFixed(2)} ${CAT.cx - 11} ${CAT.by - 2})`);
      }
      if (f.smoke > 0.002) {
        el.smokePaths.forEach((p, i) => {
          const c = smokeCfg[i];
          const off = f.quiet ? [18, 60, 30][i] : -((f.time * c.speed + c.phase) % (c.dash + c.gap));
          setA(p, "stroke-dashoffset", off.toFixed(2));
        });
      }
      const sx = 1 - 0.83 * clamp01(f.open);
      setA(
        el.leaf,
        "transform",
        `translate(${f.shake.toFixed(2)} 0) translate(${HINGE_X} 0) scale(${sx.toFixed(4)} 1) translate(${-HINGE_X} 0)`,
      );
      setO(el.leafShade, f.open * 0.5);
      if (f.silhouette > 0.001) {
        setO(el.sil, f.silhouette);
        setA(el.sil, "transform", `translate(${(f.silX * 28).toFixed(2)} 0)`);
      } else {
        setO(el.sil, 0);
      }
      setA(el.knocker, "transform", `translate(0 ${(f.kick * 5).toFixed(2)})`);
      const wave = f.quiet ? 0 : 1;
      setO(el.spill, Math.pow(f.open, 1.25) * (0.9 + 0.05 * wave * Math.sin(f.time * 0.9)));
      setO(el.doorGlow, Math.pow(f.open, 1.05) * (0.86 + 0.06 * wave * Math.sin(f.time * 0.8 + 1)));
      setO(el.core, 0.55 + f.open * (0.35 + 0.05 * wave * Math.sin(f.time * 1.3)));
    },
  };
}

export const LAMP_POINT = LAMP;
