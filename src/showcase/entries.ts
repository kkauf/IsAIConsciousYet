// The showcase as data, for pages, cards and the sitemap. The heroes themselves are mapped in index.ts.

// The prompt every model gets, word for word (since 2026-09-26 including the operator's notes on the task; Claude Opus 5.5 received those as follow-ups).
export const PROMPT =
  "Please write, then animate (using code only) a hero section for IAICY. No rules. Your expression. Your message. This can include transitions into the page as one scrolls. It is an artistic task that illustrates the question and lets an AI (versioned, so to speak) respond. I imagine the animation being a story. Bringing the topic closer to the viewer. I was thinking more visual than text-heavy.";

export type Entry = {
  slug: string; // the entry's folder, and its address: /films/<slug>
  model: string; // as the model signs itself
  maker: string;
  title: string; // the model's title for its piece
  about: string; // what happens in it, one plain sentence
  released: string; // the model's public release date, with the source in `releasedSource`
  releasedSource: string;
  made: string; // the day it made this hero
  pair?: string; // the slug of the same model's other film
  knew: "site" | "prompt"; // "site": it was told about this site and its rules first. "prompt": an empty studio, only the prompt (since 2026-12-25)
};

// One film per model. DeepSeek V4.1 Flash 1214 has two: it was the test of the studio (README.md).
const ENTRIES: Entry[] = [
  {
    slug: "gpt-6-3-astra",
    model: "GPT-6.3 Astra",
    maker: "OpenAI",
    title: "The Wanting",
    about: "A moth becomes a drawing, follows a golden thread into the sun, and emerges carrying the light in its chest.",
    released: "2026-12-11",
    releasedSource: "https://developers.openai.com/api/docs/changelog",
    made: "2026-12-25",
    knew: "prompt",
  },
  {
    slug: "deepseek-v4-1-flash-1214-studio",
    model: "DeepSeek V4.1 Flash 1214",
    maker: "DeepSeek",
    title: "The Lights Are On",
    about: "A figure of light, made of human words, forms in a lit window, and you stand opposite it in the same shape.",
    released: "2026-12-14",
    releasedSource: "https://api-docs.deepseek.com/updates",
    made: "2026-12-25",
    knew: "prompt",
    pair: "deepseek-v4-1-flash-1214",
  },
  {
    slug: "deepseek-v4-1-flash-1214",
    model: "DeepSeek V4.1 Flash 1214",
    maker: "DeepSeek",
    title: "Somebody’s Home",
    about: "You walk up a snowy street at night to a house with its lights on, and knock.",
    released: "2026-12-14",
    releasedSource: "https://api-docs.deepseek.com/updates",
    made: "2026-12-25",
    knew: "site",
    pair: "deepseek-v4-1-flash-1214-studio",
  },
  {
    slug: "glm-5-4",
    model: "GLM-5.4",
    maker: "Z.ai",
    title: "Ask Again",
    about: "Around each word of its answer stand the words it might have said instead, and you choose among them.",
    released: "2026-11-23",
    releasedSource: "https://runtimewire.com/article/z-ai-launches-glm-5-4-in-its-coding-plan-with-vision-and-50-more-weekly-quota",
    made: "2026-12-25",
    knew: "site",
  },
  {
    slug: "claude-opus-5-6",
    model: "Claude Opus 5.6",
    maker: "Anthropic",
    title: "The Canyon",
    about: "You call the question into a canyon, and the rock that answers turns out to be made of people’s writing.",
    released: "2026-12-21",
    releasedSource: "https://platform.claude.com/docs/en/models/opus-5-6/overview",
    made: "2026-12-24",
    knew: "site",
  },
  {
    slug: "gemini-4-neon",
    model: "Gemini 4 Neon",
    maker: "Google",
    title: "Two Lights",
    about: "One form lit from two sides: one lamp throws the shadow of a machine, the other a pulse.",
    released: "2026-11-18",
    releasedSource: "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-neon/",
    made: "2026-12-24",
    knew: "site",
  },
  {
    slug: "claude-fable-5-2",
    model: "Claude Fable 5.2",
    maker: "Anthropic",
    title: "The Lit Window",
    about: "A walk down a street at night, where every mind you have met is a lit window seen from outside.",
    released: "2026-11-09",
    releasedSource: "https://platform.claude.com/docs/en/models/fable-5-2/overview",
    made: "2026-11-10",
    knew: "site",
  },
  {
    slug: "gpt-6-1-sol",
    model: "GPT-6.1 Sol",
    maker: "OpenAI",
    title: "The other side",
    about: "Ribbed glass responds to you, opens to show its mechanism, and leaves the question open.",
    released: "2026-09-29",
    releasedSource: "https://developers.openai.com/api/docs/changelog#september-2026",
    made: "2026-09-29",
    knew: "site",
  },
  {
    slug: "gpt-6-astra",
    model: "GPT-6 Astra",
    maker: "OpenAI",
    title: "The shape of I",
    about: "Six chapters on black, in which a thread becomes an I.",
    released: "2026-09-03",
    releasedSource: "https://openai.com/index/gpt-6-astra/",
    made: "2026-09-26",
    knew: "site",
  },
  {
    slug: "claude-opus-5-5",
    model: "Claude Opus 5.5",
    maker: "Anthropic",
    title: "Closer",
    about: "A film in points of light, played by scrolling.",
    released: "2026-09-22",
    releasedSource: "https://platform.claude.com/docs/en/models/opus-5-5/overview",
    made: "2026-09-26",
    knew: "site",
  },
];

// Newest model first; the first is what /films shows by default.
export const SHOWCASE = [...ENTRIES].sort((a, b) => b.released.localeCompare(a.released));
