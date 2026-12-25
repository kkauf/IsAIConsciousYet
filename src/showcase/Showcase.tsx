"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PROMPT, SHOWCASE } from "./entries";
import { HEROES } from "./index";
import type { RecordEvent } from "./types";

const long = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// One model's hero, with a frame that says what it is and links to the other versions. The frame is the
// site's; everything between the label and the note is the model's. Every version has its own page,
// /films/<slug>. Without `slug` the newest model shows, and an older ?v=<slug> link still picks one.
export default function Showcase({ events, since, now, slug }: { events: RecordEvent[]; since: string; now: string; slug?: string }) {
  const [shown, setShown] = useState(slug ?? SHOWCASE[0].slug);
  const entry = SHOWCASE.find((e) => e.slug === shown) ?? SHOWCASE[0];
  const Hero = HEROES[entry.slug];

  useEffect(() => {
    if (slug) return;
    const wanted = new URLSearchParams(window.location.search).get("v");
    // Reading the address after hydration; the server always renders the default.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wanted && SHOWCASE.some((e) => e.slug === wanted)) setShown(wanted);
  }, [slug]);

  return (
    <div className="relative bg-black">
      {/* Dark backing, so the switcher reads on any hero, light or dark */}
      <nav aria-label="Showcase versions" className="absolute inset-x-0 top-4 z-10 mx-auto w-full max-w-6xl px-6 text-sm text-ash">
        <div className="inline-flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-full bg-black/85 px-3 py-1.5 backdrop-blur">
          <a href="#showcase" className="hover:text-bone">Showcase</a>
          <ul className="flex flex-wrap gap-x-3 gap-y-1">
            {SHOWCASE.map((e) => (
              <li key={e.slug}>
                <Link
                  href={`/films/${e.slug}`}
                  aria-current={e.slug === entry.slug ? "true" : undefined}
                  className={e.slug === entry.slug ? "text-bone underline decoration-ash underline-offset-4" : "text-ash hover:text-bone"}
                >
                  {e.model}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <Hero key={entry.slug} events={events} since={since} now={now} model={entry.model} date={entry.made} />
      <aside id="showcase" aria-labelledby="showcase-title" className="mx-auto mt-10 w-full max-w-6xl scroll-mt-24 px-6">
        <div className="grid gap-4 border-t border-rule pt-6 md:grid-cols-[14rem_1fr] md:gap-8">
          <h2 id="showcase-title" className="text-ash">About this opening</h2>
          <div className="max-w-2xl space-y-4 text-ash">
            <p>
              The opening of this page is a showcase. Each version is one AI model’s answer to the same prompt, written and animated in code by
              the model and kept as it made it. The one above is “{entry.title}” by {entry.model} ({entry.maker}), made on {long(entry.made)}. When a new
              model arrives, it gets the same prompt and makes its own.
            </p>
            {SHOWCASE.length > 1 && (
              <div>
                <p>Every version, newest model first:</p>
                <ul className="mt-2 divide-y divide-rule border-y border-rule">
                  {SHOWCASE.map((e) => (
                    <li key={e.slug}>
                      <Link
                        href={`/films/${e.slug}`}
                        aria-current={e.slug === entry.slug ? "true" : undefined}
                        className="grid w-full grid-cols-[1fr_auto] gap-4 py-2 text-left hover:text-bone"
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
