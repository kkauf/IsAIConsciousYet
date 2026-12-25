import { Fragment } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { allCases, caseLastModified, getCase, dateRange, shortDate, isIsoDate, SITE_URL, type Reading, type Source } from "@/lib/cases/load";
import { questionFor } from "@/lib/questions";
import SeamEye from "@/components/eye/SeamEye";
import WorkspaceSwapFigure from "@/components/WorkspaceSwapFigure";
import { QUESTIONS } from "../../../../pipeline/contract.mjs";

export const dynamicParams = false;
export const generateStaticParams = () => allCases().map((c) => ({ slug: c.slug }));

const rows = QUESTIONS as Record<string, string>;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = getCase((await params).slug);
  if (!c) return { title: "Not found" };
  const description = `${c.event.unaskedBehaviour} ${c.readings.length} named readings, quoted word for word, and what would settle it.`;
  const url = `${SITE_URL}/cases/${c.slug}`;
  return {
    title: c.searchTitle ?? `${c.title} | Is AI Conscious Yet?`,
    description,
    alternates: { canonical: url, types: { "application/json": `${url}.json`, "application/atom+xml": "/feed.xml" } },
    openGraph: { type: "article", url, title: c.title, description, publishedTime: c.provenance.checkedAt },
    twitter: { card: "summary_large_image", title: c.title, description },
  };
}

const ROLE: Record<string, string> = {
  operator: "ran the system", affected: "was affected", evaluator: "investigated it",
  scientist: "scientist", commentator: "commentator",
};
const REPO = "https://github.com/kkauf/IsAIConsciousYet";
const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

const BUTLIN_P22_URL = "https://assets.claude.com/cc4be2488d65e54a6ed06492f8968398ddc18ebe.pdf#page=22";

function SettleItem({ text }: { text: string }) {
  const colon = text.indexOf(":");
  const hasLead = colon > 0 && colon < 48;
  const lead = hasLead ? text.slice(0, colon + 1) : "";
  const rest = hasLead ? text.slice(colon + 1) : text;
  const cite = "(Butlin et al., p. 22)";
  const citeIdx = rest.indexOf(cite);

  return (
    <li>
      {lead && <strong className="font-normal text-bone">{lead}</strong>}
      {citeIdx >= 0 ? (
        <>
          {rest.slice(0, citeIdx)}
          (
          <a
            href={BUTLIN_P22_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4"
          >
            Butlin et al., p. 22 ↗
          </a>
          )
          {rest.slice(citeIdx + cite.length)}
        </>
      ) : (
        rest
      )}
    </li>
  );
}

// Set by the weekly re-check (pipeline/recheck.mjs) when the page is readable but no longer holds the quote.
function ChangedLine({ archivedUrl, label }: { archivedUrl?: string; label?: string }) {
  return (
    <span className="block text-sm text-dim mt-1">
      {label && <>{label}: </>}The source page changed after this quote was checked.
      {archivedUrl && (
        <> <a href={archivedUrl} className="underline decoration-rule underline-offset-2 hover:text-bone">archived copy</a></>
      )}
    </span>
  );
}

function SourceLine({ r }: { r: Reading }) {
  return (
    <>
      <p className="text-sm text-dim mt-3">
        <a href={r.url} className="underline decoration-rule underline-offset-2 hover:text-bone">{host(r.url)}</a>
        {isIsoDate(r.date) && <>, {shortDate(r.date)}</>}
        {r.archivedUrl && (
          <>, <a href={r.archivedUrl} className="underline decoration-rule underline-offset-2 hover:text-bone">archived copy</a></>
        )}
      </p>
      {r.sourceChanged && <ChangedLine archivedUrl={r.archivedUrl} />}
    </>
  );
}

export default async function CasePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = getCase((await params).slug);
  if (!c) notFound();

  const nature = c.readings.filter((r) => r.aboutNature);
  const others = c.readings.filter((r) => !r.aboutNature);
  const question = rows[c.bearsOn[0]];
  const asked = questionFor(c);
  const faceOff = nature.length === 2;
  const report = `${REPO}/issues/new?${new URLSearchParams({
    title: `Correction: ${c.title}`,
    body: `Case file: ${SITE_URL}/cases/${c.slug}\n\nWhich quote or attribution is wrong?\n\n\nLink showing the correct version:\n`,
  })}`;
  const publishers = [...c.event.primarySources.reduce((m, s) => m.set(s.publisher, [...(m.get(s.publisher) ?? []), s]), new Map<string, Source[]>())];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: c.title,
    description: c.event.unaskedBehaviour,
    datePublished: c.provenance.checkedAt,
    url: `${SITE_URL}/cases/${c.slug}`,
    publisher: { "@type": "Organization", name: "Is AI Conscious Yet?", url: SITE_URL },
    license: "https://creativecommons.org/licenses/by/4.0/",
    // Not "@type": "Event": Google validates that as a ticketed event and flags a missing location (Search Console, 2026-09-30).
    temporalCoverage: c.event.dateEnd ? `${c.event.dateStart}/${c.event.dateEnd}` : c.event.dateStart,
    mentions: [{ "@type": "Organization", name: c.event.operator }],
    isBasedOn: c.event.primarySources.map((s) => s.url),
    citation: c.readings.map((r) => ({ "@type": "CreativeWork", url: r.url, author: { "@type": "Thing", name: r.partyName }, text: r.quote })),
  };

  const isInteractive = c.slug === "2026-07-anthropic-global-workspace";

  return (
    <article className={`w-full max-w-6xl mx-auto px-6 ${isInteractive ? "pt-6 md:pt-10" : "pt-12 md:pt-24"}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* The event */}
      <header className="max-w-3xl">
        <p className="text-ash">
          <Link href="/cases" className="underline decoration-rule underline-offset-4 hover:text-bone">{c.tier === "mention" ? "Honorable mention" : "Case file"}</Link>
          <span className="text-dim"> / </span>
          {dateRange(c.event.dateStart, c.event.dateEnd)}, {c.event.operator}
        </p>
        <h1 className={`prism-text font-serif font-light tracking-tight mt-4 ${isInteractive ? "text-3xl md:text-5xl leading-[1.08]" : "text-5xl md:text-7xl leading-[1] mt-5"}`}>
          {c.title}
        </h1>
        <p className={`font-serif leading-snug text-bone/80 ${isInteractive ? "text-xl md:text-2xl mt-4" : "text-2xl md:text-3xl mt-8"}`}>
          {c.event.unaskedBehaviour}
        </p>
        {c.tier === "mention" && c.missingCriterion && (
          <p className="mt-6 border-l-2 border-mention pl-4 text-mention">
            Honorable mention, not a full case file. {c.missingCriterion}
          </p>
        )}
      </header>

      {/* Interactive Figure 20 walkthrough for the Anthropic global workspace case */}
      {c.slug === "2026-07-anthropic-global-workspace" && <WorkspaceSwapFigure />}

      {/* The disagreement: readings that say what the system is */}
      {nature.length > 0 && (
        <section aria-labelledby="question" className="mt-20 md:mt-28 border-t border-rule pt-6 scroll-mt-20">
          <h2 id="question" className="max-w-3xl text-ash">
            The question this event raises
            <span className="block font-serif text-bone text-3xl md:text-4xl leading-tight mt-8">{question}</span>
          </h2>
          <div className={`mt-14 grid gap-12 ${faceOff ? "md:grid-cols-[1fr_1px_1fr] md:gap-12" : "md:grid-cols-2"}`}>
            {nature.map((r, i) => (
              <Fragment key={r.partyName}>
                {faceOff && i === 1 && <><SeamEye orientation="horizontal" className="relative h-px md:hidden" /><SeamEye className="relative hidden w-px md:block" /></>}
                <figure className="flex flex-col">
                  <p className="mb-4 text-ash first-letter:uppercase">{r.stanceLabel}</p>
                  <blockquote className="font-serif text-2xl md:text-[1.875rem] leading-[1.35]">
                    “{r.quote}”
                  </blockquote>
                  <figcaption className="mt-5">
                    <span className="text-bone">{r.partyName}</span>
                    <span className="text-ash">, {ROLE[r.partyType] ?? r.partyType}</span>
                    <SourceLine r={r} />
                  </figcaption>
                </figure>
              </Fragment>
            ))}
          </div>
          <p className="mt-10 text-sm text-dim max-w-3xl">
            These readings say something about what the system is, not only about what it did. A language model scored each reading on that, and the ones above a fixed cutoff appear here. The site takes no position.
          </p>
        </section>
      )}

      {/* What happened */}
      <section aria-labelledby="happened" className="mt-24 border-t border-rule pt-6 grid gap-10 md:grid-cols-[2fr_1fr] md:gap-16 scroll-mt-20">
        <div className="max-w-2xl">
          <h2 id="happened" className="text-ash">What happened</h2>
          <p className="mt-6 font-serif text-xl leading-relaxed text-bone/85">{c.event.summary}</p>
        </div>
        <div>
          <h2 className="text-ash">First-hand sources</h2>
          <ul className="mt-6 space-y-4">
            {publishers.map(([publisher, docs]) => (
              <li key={publisher}>
                <span className="text-bone">{publisher}</span>
                <span className="block text-[#b5b8bf]">
                  {docs.map((s, i) => (
                    <Fragment key={s.url}>
                      {i > 0 && ", "}
                      <a href={s.url} className="underline decoration-rule underline-offset-2 hover:text-bone">
                        {isIsoDate(s.published) ? shortDate(s.published) : host(s.url)}
                      </a>
                    </Fragment>
                  ))}
                </span>
                {docs.filter((s) => s.sourceChanged).map((s) => (
                  <ChangedLine key={s.url} archivedUrl={s.archivedUrl} label={docs.length > 1 ? (s.published ? shortDate(s.published) : host(s.url)) : undefined} />
                ))}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Other readings */}
      {others.length > 0 && (
        <section aria-labelledby="record" className="mt-24 border-t border-rule pt-6">
          <h2 id="record" className="text-ash">
            {nature.length ? "Also on the record" : `${others.length} readings of this event`}
          </h2>
          <p className="mt-6 font-serif text-xl leading-relaxed text-bone/85 max-w-2xl">
            {nature.length ? "These readings describe what happened or judge how dangerous it was. " : ""}
            Each quote appears word for word on the linked page.
          </p>
          <ul className="mt-8 divide-y divide-rule border-t border-rule">
            {others.map((r) => (
              <li key={r.partyName} className="grid gap-2 py-6 md:grid-cols-[14rem_1fr] md:gap-8">
                <p>
                  <span className="text-bone">{r.partyName}</span>
                  <span className="block text-ash">{ROLE[r.partyType] ?? r.partyType}</span>
                </p>
                <div className="max-w-3xl">
                  <blockquote className="font-serif text-lg leading-relaxed text-bone/90">“{r.quote}”</blockquote>
                  <SourceLine r={r} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* What would settle it */}
      <section aria-labelledby="settle" className="mt-24 border-t border-rule pt-6 grid gap-10 md:grid-cols-[2fr_1fr] md:gap-16 scroll-mt-20">
        <div className="max-w-2xl">
          <h2 id="settle" className="text-ash">
            {c.slug === "2026-07-anthropic-global-workspace" ? "Three tests that could narrow it down" : "What would settle it"}
          </h2>
          {c.slug === "2026-07-anthropic-global-workspace" && (
            <p className="mt-4 text-bone/75 leading-relaxed">
              Commentators on the paper point to three checks that would separate a true shared workspace from a bundle of task-specific shortcuts:
            </p>
          )}
          <ul className="mt-6 space-y-5 font-serif text-xl leading-relaxed text-bone/85 list-disc pl-5 marker:text-dim">
            {c.whatWouldSettleIt.map((w) => <SettleItem key={w} text={w} />)}
          </ul>
          {c.slug === "2026-07-anthropic-global-workspace" && (
            <p className="mt-8 rounded-lg border border-rule bg-bone/[0.03] px-4 py-3.5 text-sm leading-relaxed text-bone/85">
              <strong className="font-medium text-bone">What stays open:</strong> {c.consciousnessNote}
            </p>
          )}
        </div>
        <div className="space-y-8 text-bone/75 leading-relaxed">
          <div>
            <h2 className="text-ash">About agency</h2>
            <p className="mt-2">{c.agencyNote}</p>
          </div>
          {c.slug !== "2026-07-anthropic-global-workspace" && (
            <div>
              <h2 className="text-ash">About consciousness</h2>
              <p className="mt-2">{c.consciousnessNote}</p>
            </div>
          )}
          {asked && (
            <p>
              <Link href={`/questions/${asked.slug}`} className="underline decoration-rule underline-offset-4 hover:text-bone">
                {asked.question} What named people say
              </Link>
            </p>
          )}
        </div>
      </section>

      {/* Written by the scheduled run (pipeline/auto.mjs) when a rerun added readings or sources */}
      {c.updates.length > 0 && (
        <section aria-labelledby="updates" className="mt-24 border-t border-rule pt-6 grid gap-4 md:grid-cols-[14rem_1fr] md:gap-8">
          <h2 id="updates" className="text-ash">Updates</h2>
          <ul className="space-y-3 text-bone/75 max-w-2xl">
            {c.updates.map((u) => (
              <li key={`${u.date}${u.sourceUrl}`}>
                <span className="text-dim">{shortDate(u.date)}</span> {u.change}{" "}
                <a href={u.sourceUrl} className="underline decoration-rule underline-offset-2 hover:text-bone">{host(u.sourceUrl)}</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-24 pt-6 border-t border-rule text-sm text-dim">
        Drafted by {c.provenance.draftedBy}. Every quote was checked against its source (last updated {shortDate(caseLastModified(c).slice(0, 10))}).{" "}
        {c.provenance.humanReviewed ? "" : "No human reviewed this page before publication. "}
        <Link href="/cases" className="underline decoration-rule underline-offset-2 hover:text-bone">How case files are made</Link>
        {". "}
        <a href={report} className="underline decoration-rule underline-offset-2 hover:text-bone">Report an error</a>
      </footer>
    </article>
  );
}
