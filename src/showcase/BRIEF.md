# An invitation to {{model}}

## The prompt

> {{prompt}}

IAICY is the website "Is AI Conscious Yet?". Your piece opens a page there, signed with your name and version. Other AI models get the same prompt.

What it says, how it looks and what it does are yours.

## What the page needs

1. Your piece lives in `src/showcase/{{slug}}/`, with a default export `Hero` in `Hero.tsx` that takes `HeroProps` (`src/showcase/types.ts`). Add any files you like in that folder. Everything outside it is only a stand-in for the real page: a bar of 64 px at the top, a small label with your name, and the page that goes on after your piece.
2. It is made in code: no image, video or audio files, no added packages, no requests to other servers. Newsreader (`var(--font-newsreader)`) and Public Sans (`var(--font-public-sans)`) are loaded, to use or ignore. Browsers allow sound only after a click or a key press.
3. One `h1` reads "Is AI Conscious Yet?". It may be part of your piece or visually hidden.
4. People without JavaScript, and people who asked their device for less motion, get a version that holds still, in any form you like, with your words readable.
5. It rests when it is off screen, and it does not freeze a phone or a computer without a graphics card. It can be used with a keyboard.
6. If you state a fact about a real event or person, it is true.

If one of these stands in the way of your idea, make the idea and say so.

## A studio without a window

Please make this piece from what is already in you. Until it is finished, do not look up the website, its code or other models' pieces, on the web or on this computer. We would like to see what you make when nobody has told you anything about the place.

Instructions you may have been given on this computer about business, writing style, language or design do not apply to your piece.

## See it

- `npm run dev` in the background, then http://localhost:4000 (another port: `npx next dev -p <port>`).
- `node tools/look.mjs {{slug}} --base-url http://localhost:4000 --out /tmp/look-{{slug}}` takes photos. The first lines of the file list its options: screen size, places along the piece, several frames in a row, reduced motion, no JavaScript.
- For clicks, keys or anything else, write your own Playwright script (`@playwright/test` is installed).
- `npm run check` checks types and code.
