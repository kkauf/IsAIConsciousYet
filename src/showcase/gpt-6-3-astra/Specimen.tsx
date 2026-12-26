import { abdomen, feeler, fore, hind, plume } from "./anatomy";
import styles from "./Hero.module.css";

// The print is available in the first response, before any canvas exists.
export default function Specimen() {
  return (
    <svg className={styles.print} aria-hidden="true" viewBox="-540 -440 1080 950">
      <defs>
        <linearGradient id="astraSilk" x1="25%" x2="58%" y2="100%">
          <stop stopColor="#ffe8ae" />
          <stop offset=".32" stopColor="#cfefc1" />
          <stop offset=".73" stopColor="#76bfa6" />
          <stop offset="1" stopColor="#317695" />
        </linearGradient>
        <linearGradient id="astraFur">
          <stop stopColor="#ae5633" />
          <stop offset=".5" stopColor="#ffedac" />
          <stop offset="1" stopColor="#8c4832" />
        </linearGradient>
        <radialGradient id="astraGlow">
          <stop stopColor="#fffbd5" />
          <stop offset=".1" stopColor="#fff2b7" />
          <stop offset=".11" stopColor="#ffac49" />
          <stop offset=".28" stopColor="#ff5018" stopOpacity=".5" />
          <stop offset="1" stopColor="#fa4114" stopOpacity="0" />
        </radialGradient>
        <g id="astraWing" strokeLinecap="round" strokeLinejoin="round">
          {[hind, fore].map(({outline, ridge, band, veins, eye: [x, y, a, s]}, i) => (
            <g key={i}>
              <path d={outline} fill="url(#astraSilk)" stroke="#ffdd9d" strokeWidth="5" />
              <path d={outline} fill="none" stroke="#863643" strokeWidth="3" />
              <path d={band} fill="none" stroke="#124469" strokeWidth="6" opacity=".26" />
              <path d={veins.join(" ")} stroke="#256469" fill="none" opacity=".54" strokeWidth="2" />
              <path d={ridge} stroke="#843246" fill="none" strokeWidth="12" />
              <path d={ridge} stroke="#ffc07b" fill="none" strokeWidth="4" />
              <g transform={`translate(${x} ${y}) rotate(${a * 57.3}) scale(${s})`}>
                <ellipse rx="41" ry="34" fill="#421d31" stroke="#ffe193" strokeWidth="4" />
                <ellipse rx="32" ry="25" fill="#ffae59" />
                <ellipse cy="-5" rx="29" ry="20" fill="#0a2131" />
                <path d="M -17 0 Q -2 -18 19 -4 Q 7 -4 -1 5 Q -14 16 -17 0" fill="#fff7d6" />
              </g>
            </g>
          ))}
          <path d={plume} fill="#df8e47" />
          <path d={feeler} fill="none" stroke="#ffd89a" strokeWidth="3" />
        </g>
      </defs>
      <circle cx="158" cy="-332" r="286" fill="url(#astraGlow)" />
      <g transform="rotate(22)">
        <use href="#astraWing" />
        <use href="#astraWing" transform="scale(-1 1)" />
        <g fill="url(#astraFur)">
          <path d={abdomen} />
          <ellipse cy="-57" rx="22" ry="25" />
          <ellipse cy="-13" rx="38" ry="53" />
        </g>
      </g>
    </svg>
  );
}
