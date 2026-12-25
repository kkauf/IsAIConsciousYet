import type { Metadata } from "next";
import Link from "next/link";
import DoubleTakeHome, { type ArchiveRow, type FeaturedCaseView } from "@/components/DoubleTakeHome";
import ShowcaseOnDemand from "@/components/ShowcaseOnDemand";
import Timeline from "@/components/Timeline";
import VoteSection from "@/components/VoteSection";
import { allCases, DATA_LINKS, SITE_URL } from "@/lib/cases/load";
import { loadCoverage, months, takeaway } from "@/lib/coverage";
import { answerTo, QUESTION_PAGES } from "@/lib/questions";

// The search title names the question of the whole site; "Is Claude conscious?" has its own page (/questions/is-claude-conscious).
export const metadata: Metadata = {
  title: "Is AI conscious yet? What experts say, word for word",
  description: `Nobody has shown that AI is conscious, and nobody has ruled it out. What named people say about ${allCases().length} events, word for word, each with its source.`,
  alternates: { canonical: SITE_URL, types: DATA_LINKS },
  openGraph: {
    url: SITE_URL,
    title: "Is AI Conscious Yet? — Does Claude have an inner life?",
    description:
      "One finding from Anthropic. Seven named readings quoted word for word. The site takes no position.",
  },
};

const FEATURED_SLUG = "2026-07-anthropic-global-workspace";
const link = "underline decoration-rule underline-offset-4 hover:text-bone hover:decoration-ash";

const fmtDate = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export default function Home() {
  const sorted = allCases().sort((a, b) => b.event.dateStart.localeCompare(a.event.dateStart));
  const lead =
    sorted.find((c) => c.slug === FEATURED_SLUG) ??
    sorted.find((c) => c.tier === "case-file" && c.readings.filter((r) => r.aboutNature).length >= 2) ??
    sorted[0];

  // Exact verbatim excerpts pulled directly from the verified case JSON.
  const eleosReading =
    lead.readings.find((r) => r.partyName.includes("Butlin")) ??
    lead.readings.filter((r) => r.aboutNature)[0] ??
    lead.readings[0];
  const sethReading =
    lead.readings.find((r) => r.partyName.includes("Anil Seth")) ??
    lead.readings.filter((r) => r.aboutNature)[1] ??
    lead.readings[1];

  const eleosCut = eleosReading.quote.indexOf(", that these");
  const eleosExcerpt =
    eleosCut > 0 ? `${eleosReading.quote.slice(0, eleosCut)}…` : eleosReading.quote;

  const sethStart = sethReading.quote.indexOf("But the");
  const sethExcerpt = sethStart >= 0 ? sethReading.quote.slice(sethStart) : sethReading.quote;

  const featured: FeaturedCaseView = {
    slug: lead.slug,
    title: lead.title,
    dateStart: lead.event.dateStart,
    formattedDate: fmtDate.format(new Date(`${lead.event.dateStart}T12:00:00Z`)),
    primaryPaperUrl: lead.event.primarySources[0]?.url ?? "https://transformer-circuits.pub/2026/workspace",
    totalReadings: lead.readings.length,
    pair: [
      {
        mark: "I",
        partyName: eleosReading.partyName.includes("Butlin")
          ? "Butlin, Shiller, Plunkett & Long"
          : eleosReading.partyName,
        affiliation: eleosReading.partyName.includes("Butlin")
          ? "Eleos AI Research"
          : (eleosReading.partyDescription ?? eleosReading.partyType),
        dateLabel: eleosReading.date
          ? fmtDate.format(new Date(`${eleosReading.date}T12:00:00Z`)).replace("Sept", "Sep")
          : fmtDate.format(new Date(`${lead.event.dateStart}T12:00:00Z`)).replace("Sept", "Sep"),
        excerpt: eleosExcerpt,
        url: eleosReading.sourceChanged && eleosReading.archivedUrl ? eleosReading.archivedUrl : eleosReading.url,
        linkLabel: eleosReading.partyName.includes("Butlin")
          ? eleosReading.sourceChanged && eleosReading.archivedUrl
            ? "Read full commentary (archived PDF, eleosai.org)"
            : "Read full commentary (PDF, eleosai.org)"
          : "Read primary source",
        tone: "ice",
      },
      {
        mark: "II",
        partyName: sethReading.partyName,
        affiliation: sethReading.partyName.includes("Anil Seth")
          ? "University of Sussex"
          : (sethReading.partyDescription ?? sethReading.partyType),
        dateLabel: sethReading.date
          ? fmtDate.format(new Date(`${sethReading.date}T12:00:00Z`)).replace("Sept", "Sep")
          : fmtDate.format(new Date(`${lead.event.dateStart}T12:00:00Z`)).replace("Sept", "Sep"),
        excerpt: sethExcerpt,
        url: sethReading.url,
        linkLabel: sethReading.partyName.includes("Anil Seth")
          ? "Read full essay (The Guardian)"
          : "Read primary source",
        tone: "ember",
      },
    ],
  };

  const fullCount = sorted.filter((c) => c.tier === "case-file").length;
  const mentionCount = sorted.filter((c) => c.tier === "mention").length;

  const records: ArchiveRow[] = sorted.map((c) => ({
    slug: c.slug,
    title: c.title,
    tier: c.tier,
    dateStart: c.event.dateStart,
    dateEnd: c.event.dateEnd,
    operator: c.event.operator,
    summary: c.event.summary,
    readingsCount: c.readings.length,
    searchIndex: [
      c.title,
      c.event.operator,
      c.event.summary,
      c.agencyNote,
      ...c.readings.flatMap((r) => [r.partyName, r.quote]),
    ]
      .join(" ")
      .toLowerCase(),
  }));

  const coverage = loadCoverage();
  const ms = months(coverage, sorted);

  return (
    <>
      <ShowcaseOnDemand
        events={sorted.map((c) => ({ date: c.event.dateStart, mention: c.tier === "mention" }))}
        since={`${sorted.at(-1)?.event.dateStart.slice(0, 4) ?? new Date().getFullYear()}-01-01`}
        now={new Date().toISOString().slice(0, 10)}
      />

      <DoubleTakeHome
        featured={featured}
        records={records}
        fullCount={fullCount}
        mentionCount={mentionCount}
        siteUrl={SITE_URL}
      />

      <div className="w-full max-w-6xl mx-auto px-6">
        {coverage.articles.length > 0 && (
          <section aria-labelledby="over-time" className="border-t border-rule py-10 md:py-14">
            <div className="flex items-baseline justify-between gap-6">
              <h2 id="over-time" className="text-ash">The question, over time</h2>
              <Link href="/timeline" className={`text-ash ${link}`}>The timeline</Link>
            </div>
            <p className="mt-6 max-w-4xl font-serif text-2xl md:text-3xl leading-snug">
              {takeaway(ms, coverage.outlets.length)}
            </p>
            <div className="mt-8">
              <Timeline ms={ms} linkBase="/timeline" />
            </div>
          </section>
        )}

        <section aria-labelledby="short" className="border-t border-rule py-10 md:py-14 grid gap-5 md:grid-cols-[14rem_1fr] md:gap-8">
          <h2 id="short" className="font-serif text-3xl text-bone">Short answers</h2>
          <dl className="max-w-2xl space-y-8">
            <div>
              <dt className="font-serif text-2xl leading-snug">Is AI conscious yet?</dt>
              <dd className="mt-2 leading-relaxed text-[#c5c7cc]">
                Nobody has shown that any AI system is conscious, and nobody has ruled it out. This site records {sorted.length} events that made people ask, and what named people say about each.
              </dd>
            </div>
            {QUESTION_PAGES.map((q) => (
              <div key={q.slug}>
                <dt className="font-serif text-2xl leading-snug">
                  <Link href={`/questions/${q.slug}`} className={link}>{q.question}</Link>
                </dt>
                <dd className="mt-2 leading-relaxed text-[#c5c7cc]">
                  {q.answer} {answerTo(q).said.length} statements by named people, word for word.
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section
          id="method"
          aria-labelledby="how"
          className="border-t border-rule py-10 md:py-14 grid gap-5 md:grid-cols-[14rem_1fr] md:gap-8 scroll-mt-20"
        >
          <h2 id="how" className="font-serif text-3xl text-bone">How it works</h2>
          <div className="max-w-2xl space-y-4 text-[#c5c7cc] text-base leading-relaxed">
            <p>
              Is AI Conscious Yet? takes no position on consciousness. Each full case pairs a first-hand account with competing verbatim readings from named researchers and names the evidence that would distinguish them. Goal-directed behavior alone cannot establish consciousness.
            </p>
            <p>
              Every quote is matched word for word against its original URL and linked to the paper or essay so you can check the context directly. New files are published automatically without human pre-approval. Report any misattribution on{" "}
              <a
                href="https://github.com/kkauf/IsAIConsciousYet/issues/new"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4"
              >
                GitHub
              </a>{" "}
              or at{" "}
              <a
                href="mailto:root@isaiconsciousyet.com"
                className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4"
              >
                root@isaiconsciousyet.com
              </a>
              .
            </p>
            <p>
              Independently operated and self-funded by software engineer Konstantin Kaufmann, with no AI lab affiliation. More entries mean more events on record, not higher odds of consciousness.
            </p>
            <p className="pt-1 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <Link href="/why" className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4">
                Why this exists
              </Link>
              <Link href="/films" className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4">
                AI showcase films
              </Link>
              <Link href="/cases.json" className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4">
                Public JSON data
              </Link>
              <Link href="/feed.xml" className="text-[#c9dffa] hover:text-white underline decoration-rule underline-offset-4">
                Atom feed
              </Link>
            </p>
          </div>
        </section>

        <section
          aria-label="Vote"
          id="vote"
          className="border-t border-rule py-10 md:py-14 grid gap-4 md:grid-cols-[14rem_1fr] md:gap-8"
        >
          <h2 className="text-ash">Your view</h2>
          <div className="max-w-2xl">
            <VoteSection />
          </div>
        </section>
      </div>
    </>
  );
}
