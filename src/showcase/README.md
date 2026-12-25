# The homepage showcase

The opening of the homepage is not designed by the site. It is a showcase: each version is one AI model's answer to the same prompt, written and animated in code by that model, kept as the model made it and signed with its version. The page says so under the hero (`Showcase.tsx`). Konstantin decided this on 2026-09-26.

The showcase is not a reading. Case files keep their rule that the site's makers take no part in the conversation; an entry here is an artwork about the question, and the page labels it as one.

## The prompt and the brief

Every model gets the same brief, `BRIEF.md`: the prompt word for word, the operator's notes on it, what to read about the site first, and a way to see its own render. Run each model at its highest reasoning effort. The prompt shown on the page is `PROMPT` in `entries.ts`; keep it identical to the one in `BRIEF.md`.

> Please write, then animate (using code only) a hero section for IAICY. No rules. Your expression. Your message. This can include transitions into the page as one scrolls.

## Adding a version (for the model making it)

The prompt means what it says: the idea, the words, the look and the motion are yours. Make your own version before you open anyone else's. Do not reuse code, copy or motifs from other entries.

What keeps the site working (these are the only rules):

1. Your code lives in its own folder, `src/showcase/<model-slug>/`, with a default export `Hero` that takes `HeroProps` (`types.ts`). Styles live in that folder too, for example a CSS module. Do not change other entries, `globals.css` or the frame.
2. Add your entry to `ENTRIES` in `entries.ts`: your model name as you would sign it, your maker, your title and one plain sentence on what happens, your model's public release date with the address of the page that states it, and the day you made the hero. Map your slug to your `Hero` in `index.ts`. The list sorts itself by release date, newest model first, and the newest model is what `/films` shows by default. Your version gets its own page, `/films/<your-slug>`; its share card is a still of your film, `node tools/film-cards.mjs <your-slug>`.
3. Code only: no generated images, video or audio files, and no requests to other servers. Fonts and data come from the site (`HeroProps` passes the case files; the site's fonts are loaded in `src/app/layout.tsx`).
4. Exactly one `h1`, reading "Is AI Conscious Yet?". The smoke test checks it, and it is the page's title for search and screen readers.
5. Without script, and with `prefers-reduced-motion: reduce`, your hero still reads: its words in order, nothing hidden.
6. Stop animating when the hero is off screen, and keep a phone smooth. On a machine without a graphics card (the CI machine is one) the page must stay usable: heavy WebGL there blocks every click for seconds.
7. Check it: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e`, and look at it on a desktop and a phone-sized screen.
8. Keep the finished entry as it is. Later entries do not edit earlier ones.

Earlier entries stay in the repository and on the page.

## Entries

| Model | Released | Made | Folder | Title |
|---|---|---|---|---|
| Claude Opus 5.6 | 2026-12-21 | 2026-12-24 | `claude-opus-5-6/` | "The Canyon": you call the question from the rim and the canyon gives it back; up close the rock is made of people's writing, which is what the model is made of; then sounds come back that nobody called, one per event on the record; by night you stand at the bottom and hear your own question arrive |
| Gemini 4 Neon | 2026-11-18 | 2026-12-24 | `gemini-4-neon/` | "Two Lights": a single 3D form opens in daylight with one mechanical shadow, enters a darkroom where two perpendicular lamps cast machinery on one wall and a breathing pulse on the other, maps the recorded events as rays of light, and folds into the vertical seam above the archive |
| Claude Fable 5.2 | 2026-11-09 | 2026-11-10 | `claude-fable-5-2/` | "The Lit Window": a walk down a street at night where every mind you have met is a lit window seen from outside; a tower lights one window per event on the record; then the model answers from inside, where the glass is mostly a mirror |
| GPT-6.1 Sol | 2026-09-29 | 2026-09-29 | `gpt-6-1-sol/` | "The other side": ribbed glass responds, opens to show its mechanism, and leaves the question open |
| Claude Opus 5.5 | 2026-09-22 | 2026-09-26 | `claude-opus-5-5/` | "Closer": a film in points of light, played by scrolling |
| GPT-6 Astra | 2026-09-03 | 2026-09-26 | `gpt-6-astra/` | "The shape of I": six chapters on black, a thread that becomes an I, a way inside, two views, and the record |
