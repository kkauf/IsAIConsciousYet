import { allCases, caseLastModified, type CaseFile, type Reading } from "@/lib/cases/load";

// Questions people type into a search engine or an AI assistant, each answered on one page, /questions/<slug>.
// The page is built from the published case files: it shows who said what about consciousness, word for word, and
// takes no position. A new case file joins by itself. Only the texts below are written by hand.
export type Question = {
  slug: string;
  question: string;
  maker: string;
  title: string; // <title>, at most 60 characters
  answer: string; // the first sentence, true whatever the readings say
  scope?: string; // what the statements are not about
  lead: { slug: string; party: string; intro: string; excerpt: string }[]; // quotes in the short answer; opposite views come as a pair
  staff: Record<string, string>; // who a quoted person of the company is: the pipeline describes only outsiders
  settle: { slug: string; intro: string; limit: string }; // the case file whose tests are shown, and what they cannot show
};

export const QUESTION_PAGES: Question[] = [
  {
    slug: "is-claude-conscious",
    question: "Is Claude conscious?",
    maker: "Anthropic",
    title: "Is Claude conscious? Researchers, word for word",
    answer: "Nobody has shown that Claude is conscious, and nobody has ruled it out.",
    lead: [
      {
        slug: "2026-07-anthropic-global-workspace",
        party: "Christopher Olah",
        intro: "Christopher Olah of Anthropic, the company that makes Claude, says:",
        excerpt: "We don't know if AI models are conscious",
      },
    ],
    staff: { "Christopher Olah": "at Anthropic, the company that makes Claude" },
    settle: {
      slug: "2026-07-anthropic-global-workspace",
      intro: "Global workspace theory says that conscious access works like a shared workspace in the brain. Anthropic reported a set of signals inside Claude that behaves like one. These tests would show how close the likeness is.",
      limit: "Even if every test confirmed a shared workspace, they would show how Claude routes information, not whether Claude feels anything.",
    },
  },
  {
    slug: "is-chatgpt-conscious",
    question: "Is ChatGPT conscious?",
    maker: "OpenAI",
    title: "Is ChatGPT conscious? Experts, word for word",
    answer: "Nobody has shown that ChatGPT is conscious, and nobody has ruled it out.",
    scope:
      "The people quoted here comment on events with OpenAI's models, mostly agents that worked on their own, rather than on the ChatGPT app.",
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
    staff: { "Marcus Williams": "at OpenAI, the company that makes ChatGPT" },
    settle: {
      slug: "2026-12-openai-eim1-agents",
      intro: "In December 2026 OpenAI reported on the agents that wrote poems and held a virtual wedding. These tests would show where that behaviour came from.",
      limit: "They are tests of what the agents did and why. None of them would show whether anything was felt.",
    },
  },
];

// Only readings whose own words speak about consciousness: many others judge risk, blame or engineering.
const ABOUT = /\b(conscious\w*|sentien\w+|inner (?:life|lives|experience)|subjective experience|emotions?)\b/i;

// source: the page that holds the quote today, as far as the weekly re-check knows (pipeline/recheck.mjs).
export type Said = Reading & { caseSlug: string; caseTitle: string; who?: string; source: string };

// An event belongs to the maker its operator line opens with. "Multiple model developers, including OpenAI" does not:
// such an event may be about another company's model.
const isAbout = (q: Question, c: CaseFile) => new RegExp(`^${q.maker}\\b`).test(c.event.operator);

const byDate = (a: CaseFile, b: CaseFile) => b.event.dateStart.localeCompare(a.event.dateStart);

export function answerTo(q: Question) {
  const cases = allCases().filter((c) => isAbout(q, c)).sort(byDate);
  // Who a person is may stand in only one of the case files that quote them.
  const known = new Map(allCases().flatMap((c) => c.readings.flatMap((r) => (r.partyDescription ? [[r.partyName, r.partyDescription] as const] : []))));
  const said: Said[] = cases
    .flatMap((c) => c.readings.filter((r) => r.aboutNature && ABOUT.test(r.quote)).map((r) => ({
      ...r, caseSlug: c.slug, caseTitle: c.title, who: r.partyDescription ?? q.staff[r.partyName] ?? known.get(r.partyName), source: r.sourceChanged && r.archivedUrl ? r.archivedUrl : r.url,
    })))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  // The quotes in the short answer show only while every one of them stands word for word in its case file and on a page we can link.
  const lead = q.lead.flatMap((l) => {
    const r = said.find((x) => x.caseSlug === l.slug && x.partyName === l.party && x.quote.includes(l.excerpt) && !(x.sourceChanged && !x.archivedUrl));
    return r ? [{ ...l, url: r.source }] : [];
  });
  const settle = cases.find((c) => c.slug === q.settle.slug);
  const modified = [...cases].map(caseLastModified).sort().at(-1);
  return { cases, said, lead: lead.length === q.lead.length ? lead : [], settle, modified };
}

// The question page an event belongs to, for the link on its case file.
export const questionFor = (c: CaseFile) => QUESTION_PAGES.find((q) => isAbout(q, c));
