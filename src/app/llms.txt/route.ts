import { allCases, dateRange, SITE_URL } from "@/lib/cases/load";
import { answerTo, QUESTION_PAGES } from "@/lib/questions";
import { SHOWCASE } from "@/showcase/entries";

export const dynamic = "force-static";

// https://llmstxt.org: a plain index for language models and answer engines.
export function GET() {
  const cases = allCases().sort((a, b) => b.event.dateStart.localeCompare(a.event.dateStart));
  const body = [
    "# Is AI Conscious Yet?",
    "",
    "> Case files on events where an AI system did something that does not fit the picture of a machine doing what it is told. Each case file gives the event from first-hand sources, competing readings by named people quoted word for word with links, and the evidence that would settle the question. The site takes no position on whether AI is conscious. The record holds only such events: what AI systems do as expected never appears, whether or not anything lies behind it.",
    "",
    "## Questions",
    "",
    ...QUESTION_PAGES.map((q) => `- [${q.question}](${SITE_URL}/questions/${q.slug}): ${q.answer} ${answerTo(q).said.length} statements by named people, word for word.`),
    "",
    "## Case files",
    "",
    ...cases.map((c) => `- [${c.title}](${SITE_URL}/cases/${c.slug}): ${dateRange(c.event.dateStart, c.event.dateEnd)}. ${c.event.unaskedBehaviour}`),
    "",
    "## Data",
    "",
    `- [All case files as JSON](${SITE_URL}/cases.json)`,
    `- One case file as JSON: ${SITE_URL}/cases/<slug>.json`,
    `- [Atom feed of new case files](${SITE_URL}/feed.xml)`,
    `- [Timeline](${SITE_URL}/timeline): articles in 24 major publications about whether AI could be conscious, month by month since 2020, with the case files. Data: ${"https://github.com/kkauf/IsAIConsciousYet/blob/main/content/coverage.json"}`,
    "",
    "## Films",
    "",
    "One film per AI model, each written and animated in code by the model from the same prompt. They are artworks about the question, not evidence.",
    "",
    ...SHOWCASE.map((e) => `- [${e.title}, by ${e.model} (${e.maker})](${SITE_URL}/films/${e.slug}): ${e.about}`),
    "",
    "## About",
    "",
    `- [Why this site exists](${SITE_URL}/why)`,
    `- [How case files are made](${SITE_URL}/cases)`,
    "- Licence: case files and site text CC BY 4.0 (quotes remain their authors'); code MIT. Source: https://github.com/kkauf/IsAIConsciousYet",
    "",
  ].join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
