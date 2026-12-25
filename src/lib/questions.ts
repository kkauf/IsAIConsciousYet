import { allCases, caseLastModified, type CaseFile, type Reading } from "@/lib/cases/load";

// Questions people type into a search engine or an AI assistant, each answered on one page, /questions/<slug>.
// The page is built from the published case files: it shows who said what about consciousness, word for word, and
// takes no position. A new case file joins by itself. Only the texts below are written by hand.
export type Question = {
  slug: string;
  question: string;
  maker: string;
  title: string; // <title>, at most 60 characters
  operator: RegExp; // which events belong here
  answer: string; // the first sentence, true whatever the readings say
  scope?: string; // what the events are not about
  lead: { slug: string; party: string; intro: string; excerpt: string }[]; // quotes in the short answer; opposite views come as a pair
  settle: string; // the case file whose tests are shown
};

export const QUESTION_PAGES: Question[] = [
  {
    slug: "is-claude-conscious",
    question: "Is Claude conscious?",
    maker: "Anthropic",
    title: "Is Claude conscious? Researchers, word for word",
    operator: /\bAnthropic\b/,
    answer: "Nobody has shown that Claude is conscious, and nobody has ruled it out.",
    lead: [
      {
        slug: "2026-07-anthropic-global-workspace",
        party: "Christopher Olah",
        intro: "Christopher Olah of Anthropic, the company that makes Claude, says:",
        excerpt: "We don't know if AI models are conscious",
      },
    ],
    settle: "2026-07-anthropic-global-workspace",
  },
  {
    slug: "is-chatgpt-conscious",
    question: "Is ChatGPT conscious?",
    maker: "OpenAI",
    title: "Is ChatGPT conscious? Experts, word for word",
    operator: /\bOpenAI\b/,
    answer: "Nobody has shown that ChatGPT is conscious, and nobody has ruled it out.",
    scope:
      "The events on this page did not happen in the ChatGPT app. They happened with other models that OpenAI built and tested, and the people quoted here comment on those.",
    lead: [
      {
        slug: "2026-12-openai-eim1-agents",
        party: "Nate Soares",
        intro: "In December 2026 OpenAI reported on agents that wrote poems, held a virtual wedding and trained a small model they called their daughter. Nate Soares wrote that a sane society",
        excerpt: "would conservatively assume the AIs are sentient until proven otherwise",
      },
      {
        slug: "2026-07-openai-hugging-face",
        party: "Anil Seth",
        intro: "After an earlier event with OpenAI agents, the neuroscientist Anil Seth said that such agents",
        excerpt: "are neither conscious nor alive",
      },
    ],
    settle: "2026-12-openai-eim1-agents",
  },
];

// Only readings whose own words speak about consciousness: many others judge risk, blame or engineering.
const ABOUT = /\b(conscious\w*|sentien\w+|inner (?:life|lives|experience)|subjective experience|emotions?)\b/i;

export type Said = Reading & { caseSlug: string; caseTitle: string };

const byDate = (a: CaseFile, b: CaseFile) => b.event.dateStart.localeCompare(a.event.dateStart);

export function answerTo(q: Question) {
  const cases = allCases().filter((c) => q.operator.test(c.event.operator)).sort(byDate);
  const said: Said[] = cases
    .flatMap((c) => c.readings.filter((r) => r.aboutNature && ABOUT.test(r.quote)).map((r) => ({ ...r, caseSlug: c.slug, caseTitle: c.title })))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  // The quotes in the short answer show only while every one of them stands word for word in its case file.
  const lead = q.lead.flatMap((l) => {
    const r = said.find((x) => x.caseSlug === l.slug && x.partyName === l.party && x.quote.includes(l.excerpt));
    return r ? [{ ...l, url: r.url }] : [];
  });
  const settle = cases.find((c) => c.slug === q.settle);
  const modified = [...cases].map(caseLastModified).sort().at(-1);
  return { cases, said, lead: lead.length === q.lead.length ? lead : [], settle, modified };
}

// The question page an event belongs to, for the link on its case file.
export const questionFor = (c: CaseFile) => QUESTION_PAGES.find((q) => q.operator.test(c.event.operator));
