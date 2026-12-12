import { ImageResponse } from "next/og";
import { getCase } from "@/lib/cases/load";
import { OG_SIZE, ogFonts, BONE, ASH } from "@/lib/og";

export const alt = "Is AI Conscious Yet? Does Claude have an inner life? Two named readings of Anthropic's global workspace finding.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  const lead = getCase("2026-07-anthropic-global-workspace");
  const eleos = lead?.readings.find((r) => r.partyName.includes("Butlin"));
  const seth = lead?.readings.find((r) => r.partyName.includes("Anil Seth"));

  const eleosCut = eleos ? eleos.quote.indexOf(", that these") : -1;
  const q1 = eleos
    ? eleosCut > 0
      ? `${eleos.quote.slice(0, eleosCut)}…`
      : eleos.quote
    : "What AI systems did";
  const sethStart = seth ? seth.quote.indexOf("But the") : -1;
  const q2 = seth
    ? sethStart >= 0
      ? seth.quote.slice(sethStart)
      : seth.quote
    : "How named people read it";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#090b0e",
          color: BONE,
          display: "flex",
          flexDirection: "column",
          padding: "52px 58px",
          fontFamily: "Public Sans",
        }}
      >
        <div style={{ fontSize: 19, letterSpacing: "0.12em", color: "#cad0d8" }}>
          IS AI CONSCIOUS YET?  /  06 JUL 2026
        </div>
        <div
          style={{
            fontFamily: "Newsreader",
            fontSize: 82,
            lineHeight: 0.98,
            letterSpacing: "-0.03em",
            marginTop: 22,
          }}
        >
          Does Claude have an inner life?
        </div>
        <div style={{ fontSize: 23, color: "#c3c9d0", marginTop: 14 }}>
          {`One finding from Anthropic. ${lead?.readings.length ?? 7} named readings quoted verbatim.`}
        </div>

        <div
          style={{
            display: "flex",
            marginTop: "auto",
            borderTop: "1px solid #313740",
            paddingTop: 24,
            gap: 36,
          }}
        >
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 18, color: "#a8cefa", marginBottom: 10 }}>
              Butlin, Shiller, Plunkett &amp; Long
            </div>
            <div style={{ fontFamily: "Newsreader", fontSize: 25, lineHeight: 1.24 }}>
              {`“${q1}”`}
            </div>
          </div>
          <div style={{ width: 1, background: "#313740" }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 18, color: "#ffbb91", marginBottom: 10 }}>
              Anil Seth
            </div>
            <div style={{ fontFamily: "Newsreader", fontSize: 25, lineHeight: 1.24 }}>
              {`“${q2}”`}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 20, fontSize: 17, color: ASH }}>
          isaiconsciousyet.com/cases/2026-07-anthropic-global-workspace
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
