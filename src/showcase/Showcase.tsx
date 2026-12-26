"use client";

import Link from "next/link";
import { PROMPT, SHOWCASE } from "./entries";
import { HEROES } from "./index";
import type { RecordEvent } from "./types";
import { VISITS } from "./visits";

const long = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const renderInline = (text: string) =>
  text
    .replaceAll("`", "")
    .split(/(\[[^\]]+\]\(https:\/\/[^)]+\))/g)
    .map((chunk, idx) => {
      const linkMatch = /^\[([^\]]+)\]\((https:\/\/[^)]+)\)$/.exec(chunk);
      if (linkMatch) {
        return (
          <a key={idx} href={linkMatch[2]} className="underline decoration-rule underline-offset-4 hover:text-bone">
            {linkMatch[1]}
          </a>
        );
      }
      return chunk.split("*").map((part, i) => (i % 2 ? <em key={`${idx}-${i}`}>{part}</em> : part));
    });

// One model's hero, with a frame that says what it is and links to the other versions. The frame is the
// site's; everything between the label and the note is the model's. Every version has its own page,
// /films/<slug>; without `slug` the newest model shows.
export default function Showcase({ events, since, now, slug }: { events: RecordEvent[]; since: string; now: string; slug?: string }) {
  const entry = SHOWCASE.find((e) => e.slug === slug) ?? SHOWCASE[0];
  const Hero = HEROES[entry.slug];
  const pair = SHOWCASE.find((e) => e.slug === entry.pair);
  const visit = VISITS[entry.slug];

  return (
    <div className="relative bg-black">
      {/* One small line, so the stage belongs to the film. Dark backing, so it reads on any film, light or dark. */}
      <nav aria-label="Showcase versions" className="absolute left-0 top-4 z-10 max-w-full px-6 text-sm text-ash lg:left-[max(0px,calc(50%-36rem))]">
        <details key={entry.slug} className="w-fit rounded-2xl bg-black/85 px-4 py-1.5 backdrop-blur">
          <summary className="cursor-pointer hover:text-bone">
            <span className="text-bone">{entry.model}</span>, one of {SHOWCASE.length} films
          </summary>
          <ul className="space-y-1 pb-1 pt-2">
            {SHOWCASE.map((e) => (
              <li key={e.slug}>
                <Link
                  href={`/films/${e.slug}`}
                  aria-current={e.slug === entry.slug ? "true" : undefined}
                  className={e.slug === entry.slug ? "text-bone underline decoration-ash underline-offset-4" : "text-ash hover:text-bone"}
                >
                  {e.model}
                </Link>{" "}
                <span className="text-dim">{e.title}</span>
              </li>
            ))}
          </ul>
        </details>
      </nav>
      <Hero key={entry.slug} events={events} since={since} now={now} model={entry.model} date={entry.made} />
      <aside id="showcase" aria-labelledby="showcase-title" className="mx-auto mt-10 w-full max-w-6xl scroll-mt-24 px-6">
        <div className="grid gap-4 border-t border-rule pt-6 md:grid-cols-[14rem_1fr] md:gap-8">
          <h2 id="showcase-title" className="text-ash">About this opening</h2>
          <div className="max-w-2xl space-y-4 text-ash">
            <p>
              The opening of this page is a showcase. Each version is one AI model’s answer to the same prompt, written and animated in code by
              the model and kept as it made it. The one above is “{entry.title}” by {entry.model} ({entry.maker}), made on {long(entry.made)}. {" "}
              {entry.knew === "site"
                ? "The model was told about this site and its rules first, and that can show."
                : "The model worked in an empty studio: it had the prompt and had not seen this site."}{" "}
              What the film says is the model’s own. This site takes no position. When a new model arrives, it gets the same prompt and makes its own.
            </p>
            {pair && (
              <p>
                The same model made two films that day, and neither run knew of the other:{" "}
                <Link href={`/films/${pair.slug}`} className="text-bone/85 underline decoration-rule underline-offset-4 hover:text-bone">
                  “{pair.title}”
                </Link>{" "}
                {pair.knew === "site" ? "was made after it was told about this site." : "was made in an empty studio, with only the prompt."}
              </p>
            )}
            {visit && (
              <div className="space-y-3">
                <p>When this film was finished, the model visited this site. It ended its answer with:</p>
                <blockquote className="border-l border-rule pl-4 font-serif text-lg text-bone/85">“{visit.quote}”</blockquote>
                <details>
                  <summary className="cursor-pointer text-bone/85 hover:text-bone">Its full answer</summary>
                  <p className="mt-3">
                    {visit.asked} This is its answer, word for word. It is what a model says when asked, not evidence of what it is.
                    {visit.note && ` ${visit.note}`}
                  </p>
                  <div className="mt-3 space-y-3 border-l border-rule pl-4 font-serif text-lg text-bone/85">
                    {visit.answer.map((p) =>
                      p.startsWith("## ") ? (
                        <p key={p} className="pt-2 text-bone">{p.slice(3)}</p>
                      ) : (
                        <p key={p}>{renderInline(p)}</p>
                      ),
                    )}
                  </div>
                </details>
              </div>
            )}
            {SHOWCASE.length > 1 && (
              <div>
                <p>Every version, newest model first:</p>
                <ul className="mt-2 divide-y divide-rule border-y border-rule">
                  {SHOWCASE.map((e) => (
                    <li key={e.slug}>
                      <Link
                        href={`/films/${e.slug}`}
                        aria-current={e.slug === entry.slug ? "true" : undefined}
                        className="grid w-full gap-x-4 py-2 text-left hover:text-bone sm:grid-cols-[1fr_auto]"
                      >
                        <span className={e.slug === entry.slug ? "text-bone" : undefined}>
                          {e.title} <span className="text-dim">by {e.model} ({e.maker})</span>
                        </span>
                        <span className="text-dim tabular-nums">model released {long(e.released)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <details>
              <summary className="cursor-pointer text-bone/85 hover:text-bone">The prompt</summary>
              <blockquote className="mt-3 border-l border-rule pl-4 font-serif text-lg text-bone/85">“{PROMPT}”</blockquote>
            </details>
          </div>
        </div>
      </aside>
    </div>
  );
}
