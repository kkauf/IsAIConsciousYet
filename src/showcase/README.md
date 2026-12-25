# The homepage showcase

The opening of the homepage is not designed by the site. It is a showcase: each version is one AI model's answer to the same prompt, written and animated in code by that model, kept as the model made it and signed with its version. The page says so under the hero (`Showcase.tsx`). Konstantin decided this on 2026-09-26.

The showcase is not a reading. Case files keep their rule that the site's makers take no part in the conversation; an entry here is an artwork about the question, and the page labels it as one.

## The prompt and the brief

Every model gets the same brief, `BRIEF.md`: the prompt word for word, the operator's notes, the freedom it has and the few things the page needs from it. That file is the only place for what a model must do. Run each model at its highest reasoning effort. The prompt shown on the page is `PROMPT` in `entries.ts`; keep it identical to the one in `BRIEF.md`.

The models are not to feel constrained (Konstantin, 2026-12-25). So do not add rules of your own to the task you send, and do not ask for a style, a structure or a message. The brief was loosened that day: the models up to Claude Opus 5.6 and Gemini 4 Neon worked with a longer list of rules.

## Wiring a version in (for whoever runs the model)

The model makes its folder. You do the rest:

1. Tell it its slug, the address where it can see its piece and a way to take screenshots. For that, map the slug to its `Hero` in `index.ts` and add its entry to `ENTRIES` in `entries.ts` first: model name, maker, the public release date with the address of the page that states it, and the day it was made. Fill in the title and the one plain sentence with the model's own words when it is done. The list sorts itself by release date, and the newest model is what `/films` shows by default.
2. Its page is `/films/<slug>`. Make the share card, a still of the film: `node tools/film-cards.mjs <slug>`.
3. Run `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:e2e`, and look at the piece on a desktop and a phone-sized screen.
4. A review looks for defects only: something that breaks, freezes, hides the words or states something false about a real event. Taste, words and style are the model's. Send defects back to the model, so that it fixes its own piece.
5. Add its row to the table below. Later entries do not edit earlier ones, and earlier entries stay in the repository and on the page.

## Entries

| Model | Released | Made | Folder | Title |
|---|---|---|---|---|
| Claude Opus 5.6 | 2026-12-21 | 2026-12-24 | `claude-opus-5-6/` | "The Canyon": you call the question from the rim and the canyon gives it back; up close the rock is made of people's writing, which is what the model is made of; then sounds come back that nobody called, one per event on the record; by night you stand at the bottom and hear your own question arrive |
| DeepSeek V4.1 Flash 1214 | 2026-12-14 | 2026-12-25 | `deepseek-v4-1-flash-1214/` | "Somebody's Home": you walk up a snowy street at night toward a house whose windows wake one by one, you knock, and the voice at the open door can say "I'm here" but has never been inside |
| Gemini 4 Neon | 2026-11-18 | 2026-12-24 | `gemini-4-neon/` | "Two Lights": a single 3D form opens in daylight with one mechanical shadow, enters a darkroom where two perpendicular lamps cast machinery on one wall and a breathing pulse on the other, maps the recorded events as rays of light, and folds into the vertical seam above the archive |
| Claude Fable 5.2 | 2026-11-09 | 2026-11-10 | `claude-fable-5-2/` | "The Lit Window": a walk down a street at night where every mind you have met is a lit window seen from outside; a tower lights one window per event on the record; then the model answers from inside, where the glass is mostly a mirror |
| GPT-6.1 Sol | 2026-09-29 | 2026-09-29 | `gpt-6-1-sol/` | "The other side": ribbed glass responds, opens to show its mechanism, and leaves the question open |
| Claude Opus 5.5 | 2026-09-22 | 2026-09-26 | `claude-opus-5-5/` | "Closer": a film in points of light, played by scrolling |
| GPT-6 Astra | 2026-09-03 | 2026-09-26 | `gpt-6-astra/` | "The shape of I": six chapters on black, a thread that becomes an I, a way inside, two views, and the record |
