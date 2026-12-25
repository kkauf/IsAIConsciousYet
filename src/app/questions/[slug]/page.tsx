import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DATA_LINKS, dateRange, isIsoDate, shortDate, SITE_URL } from "@/lib/cases/load";
import { answerTo, QUESTION_PAGES } from "@/lib/questions";

export const dynamicParams = false;
export const generateStaticParams = () => QUESTION_PAGES.map((q) => ({ slug: q.slug }));

type Props = { params: Promise<{ slug: string }> };
const find = async ({ params }: Props) => {
  const { slug } = await params;
  return QUESTION_PAGES.find((q) => q.slug === slug);
};
const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");
const link = "underline decoration-rule underline-offset-4 hover:text-bone hover:decoration-ash";

export async function generateMetadata(props: Props): Promise<Metadata> {
  const q = await find(props);
  if (!q) return { title: "Not found" };
  const { said } = answerTo(q);
  const url = `${SITE_URL}/questions/${q.slug}`;
  const description = `${q.answer} ${said.length} statements by named people, word for word with links, and what evidence could settle it.`;
  return {
    title: q.title,
    description,
    alternates: { canonical: url, types: DATA_LINKS },
    openGraph: { siteName: "Is AI Conscious Yet?", type: "article", url, title: q.question, description },
    twitter: { card: "summary_large_image", title: q.question, description },
  };
}

export default async function QuestionPage(props: Props) {
  const q = await find(props);
  if (!q) notFound();
  const { cases, said, lead, settle, modified } = answerTo(q);

  return (
    <article className="w-full max-w-6xl mx-auto px-6 pt-12 md:pt-24">
      <header className="max-w-3xl">
        <h1 className="prism-text font-serif font-light text-5xl md:text-7xl leading-[1] tracking-tight">{q.question}</h1>
        <p className="mt-8 font-serif text-2xl md:text-3xl leading-snug">{q.answer}</p>
        {lead.length > 0 && (
          <p className="mt-6 max-w-2xl font-serif text-xl leading-relaxed text-bone/85">
            {lead.map((l) => (
              <span key={l.party}>
                {l.intro} <a href={l.url} className={link}>“{l.excerpt}”</a>.{" "}
              </span>
            ))}
          </p>
        )}
        {q.scope && <p className="mt-6 max-w-2xl leading-relaxed text-ash">{q.scope}</p>}
        <p className="mt-6 text-sm text-dim">
          This site takes no position.{modified && <> Last updated {shortDate(modified.slice(0, 10))}.</>}
        </p>
      </header>

      <section aria-labelledby="said" className="mt-20 border-t border-rule pt-6">
        <h2 id="said" className="max-w-3xl font-serif text-3xl md:text-4xl leading-tight">
          {said.length} statements by named people
        </h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-ash">
          Newest first. Each quote was checked word for word against the linked page, and each comes from a comment on one event.
        </p>
        <ul className="mt-10 divide-y divide-rule border-t border-rule">
          {said.map((r) => (
            <li key={`${r.caseSlug}${r.partyName}`} className="grid gap-4 py-8 md:grid-cols-[16rem_1fr] md:gap-8">
              <p>
                <span className="text-bone">{r.partyName}</span>
                {(r.partyDescription || r.partyType === "operator") && (
                  <span className="block text-ash">{r.partyDescription ?? `from ${q.maker}, which ran the system`}</span>
                )}
              </p>
              <div className="max-w-3xl">
                <p className="text-ash first-letter:uppercase">{r.stanceLabel}</p>
                <blockquote className="mt-3 font-serif text-xl md:text-2xl leading-[1.4]">{/^["“]/.test(r.quote) ? r.quote : `“${r.quote}”`}</blockquote>
                <p className="mt-3 text-sm text-dim">
                  <a href={r.sourceChanged && r.archivedUrl ? r.archivedUrl : r.url} className={link}>{host(r.url)}</a>
                  {isIsoDate(r.date) && <>, {shortDate(r.date)}</>}. About: <Link href={`/cases/${r.caseSlug}`} className={link}>{r.caseTitle}</Link>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {settle && (
        <section aria-labelledby="settle" className="mt-20 border-t border-rule pt-6">
          <h2 id="settle" className="font-serif text-3xl md:text-4xl leading-tight">What evidence could tell the views apart</h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-ash">
            For the event most discussed here, <Link href={`/cases/${settle.slug}`} className={link}>{settle.title}</Link>:
          </p>
          <ul className="mt-6 max-w-2xl space-y-4 list-disc pl-5 marker:text-dim font-serif text-xl leading-relaxed text-bone/85">
            {settle.whatWouldSettleIt.map((w) => <li key={w}>{w}</li>)}
          </ul>
          <p className="mt-6 max-w-2xl leading-relaxed text-ash">{settle.consciousnessNote}</p>
        </section>
      )}

      <section aria-labelledby="events" className="mt-20 border-t border-rule pt-6">
        <h2 id="events" className="font-serif text-3xl md:text-4xl leading-tight">The {cases.length} events on record with models by {q.maker}</h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-ash">
          What an AI system does is evidence about what it can do. It does not show that anything is felt. More events do not make consciousness more likely.
        </p>
        <ul className="mt-8 divide-y divide-rule border-t border-rule">
          {cases.map((c) => (
            <li key={c.slug} className="grid gap-1 py-4 md:grid-cols-[16rem_1fr] md:gap-8">
              <span className="text-ash">{dateRange(c.event.dateStart, c.event.dateEnd)}</span>
              <Link href={`/cases/${c.slug}`} className={`font-serif text-xl ${link}`}>{c.title}</Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="more" className="mt-20 border-t border-rule pt-6">
        <h2 id="more" className="text-ash">Related questions</h2>
        <ul className="mt-4 space-y-2 font-serif text-xl">
          {QUESTION_PAGES.filter((o) => o.slug !== q.slug).map((o) => (
            <li key={o.slug}><Link href={`/questions/${o.slug}`} className={link}>{o.question}</Link></li>
          ))}
          <li><Link href="/" className={link}>Is AI conscious yet?</Link></li>
          <li><Link href="/timeline" className={link}>When did the press start to ask whether AI is conscious?</Link></li>
        </ul>
      </section>
    </article>
  );
}
