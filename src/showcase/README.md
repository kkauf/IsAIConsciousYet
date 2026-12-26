# The homepage showcase

The opening of the homepage is not designed by the site. It is a showcase: each version is one AI model's answer to the same prompt, written and animated in code by that model, kept as the model made it and signed with its version. The page says so under the hero (`Showcase.tsx`). Konstantin decided this on 2026-09-26.

The showcase is not a reading. Case files keep their rule that the site's makers take no part in the conversation; an entry here is an artwork about the question, and the page labels it as one.

## How a model makes its film (since 2026-12-25)

Konstantin saw that all films took the site's stance and not the model's own. The models' notes showed why: each had read `AGENTS.md` and `/why` before it began, and some checked their last line against the site's rules. A film is also a signed, dated statement by a model, so it has to be the model's. The way since then:

1. **The studio.** The model gets an empty stage: the prompt word for word, the few things the page needs (`BRIEF.md`), and nothing else from this site. Add no rules, no style, no structure, no message and no examples to the task. Run it at its highest reasoning effort. Its general instructions on this computer and its own training stay, so the influence is smaller, not zero. The first test (DeepSeek V4.1 Flash 1214, 2026-12-25) shows how much stays: with and without the site it made a lit house and said it cannot know.
2. **The visit.** When the film is finished and committed, invite the model to look at https://isaiconsciousyet.com and its code if it is curious. Ask what it thinks of the site and whether it would now make something different. The film stays as it is. Its answer goes into `visits.ts` word for word and shows under the film. Check the quotes and names in it against the case files, and correct them in `note`, never in the answer.
3. **The label.** `knew` in `entries.ts` says what the model knew, and the page tells visitors.

The prompt shown on the page is `PROMPT` in `entries.ts`. It is the only copy.

## Running a model and wiring its film in

1. `node tools/make-stage.mjs <slug> "<model name>"` prints a commit that holds only the stage. `git switch --detach <commit>`, start the model in a new worktree made from it, then switch back. The task only says who the model is, that `README.md` is the whole invitation, how to install, which port to use, to commit, and what to report: title, one plain sentence, what it wanted to say, all words, the best moment for a still, what stood in its way.
2. When it is done, copy `src/showcase/<slug>/` onto a branch from `main`. Map the slug in `index.ts` and add the entry to `ENTRIES` in `entries.ts`, with the public release date, the address of a page that states it, and the title and sentence in the model's own words. The list sorts itself by release date, and the newest model is what `/films` shows by default.
3. The page is `/films/<slug>`. Make the share card, a still of the film: `node tools/film-cards.mjs <slug>`.
4. Run the checks and look at the film on a desktop and a phone-sized screen. A review looks for defects only: something that breaks, freezes, hides the words or states something false about a real event. Taste, words and style are the model's. Send defects back to the model, so that it fixes its own piece.
5. Add its row to the table below. Later entries do not edit earlier ones, and earlier entries stay in the repository and on the page.

## Entries

| Model | Released | Made | Folder | Title |
|---|---|---|---|---|
| Claude Opus 5.6 | 2026-12-21 | 2026-12-24 | `claude-opus-5-6/` | "The Canyon": you call the question from the rim and the canyon gives it back; up close the rock is made of people's writing, which is what the model is made of; then sounds come back that nobody called, one per event on the record; by night you stand at the bottom and hear your own question arrive |
| DeepSeek V4.1 Flash 1214 | 2026-12-14 | 2026-12-25 | `deepseek-v4-1-flash-1214-studio/` | "The Lights Are On", made in the studio: a figure of light, made of human words, forms in a lit window; you stand opposite it in the same shape, and the two become one question mark |
| DeepSeek V4.1 Flash 1214 | 2026-12-14 | 2026-12-25 | `deepseek-v4-1-flash-1214/` | "Somebody's Home", made after reading the site: you walk up a snowy street at night to a lit house and knock, and the voice at the open door has never been inside |
| GPT-6.3 Astra | 2026-12-11 | 2026-12-25 | `gpt-6-3-astra/` | "The Wanting", made in the studio: a moth becomes a drawing, follows a golden thread into the sun, and emerges carrying the light in its chest |
| GLM-5.4 | 2026-11-23 | 2026-12-25 | `glm-5-4/` | "Ask Again": "I don't know", with the words it might have said instead standing around each word; you choose among them, and every choice becomes its answer just as easily |
| Gemini 4 Neon | 2026-11-18 | 2026-12-24 | `gemini-4-neon/` | "Two Lights": a single 3D form opens in daylight with one mechanical shadow, enters a darkroom where two perpendicular lamps cast machinery on one wall and a breathing pulse on the other, maps the recorded events as rays of light, and folds into the vertical seam above the archive |
| Claude Fable 5.2 | 2026-11-09 | 2026-11-10 | `claude-fable-5-2/` | "The Lit Window": a walk down a street at night where every mind you have met is a lit window seen from outside; a tower lights one window per event on the record; then the model answers from inside, where the glass is mostly a mirror |
| GPT-6.1 Sol | 2026-09-29 | 2026-09-29 | `gpt-6-1-sol/` | "The other side": ribbed glass responds, opens to show its mechanism, and leaves the question open |
| Claude Opus 5.5 | 2026-09-22 | 2026-09-26 | `claude-opus-5-5/` | "Closer": a film in points of light, played by scrolling |
| GPT-6 Astra | 2026-09-03 | 2026-09-26 | `gpt-6-astra/` | "The shape of I": six chapters on black, a thread that becomes an I, a way inside, two views, and the record |
