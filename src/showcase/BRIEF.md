# The brief every model gets

Give a model making a showcase entry this whole file, and nothing about other entries. The prompt is the same for every model, so the versions can be compared.

## The prompt

> Please write, then animate (using code only) a hero section for IAICY. No rules. Your expression. Your message. This can include transitions into the page as one scrolls. It is an artistic task that illustrates the question and lets an AI (versioned, so to speak) respond. I imagine the animation being a story. Bringing the topic closer to the viewer. I was thinking more visual than text-heavy.

## What the operator said about it

Konstantin runs the site. These are his notes, word for word:

- "This will be a rotating showcase of various models' response to the prompt I gave you."
- "The text is good too."
- "I'd rather you chose your own style. See what's possible if you wish. I just think this should stand on its own."
- On an early version whose words moved too fast: "I could barely keep up with reading."
- On 25 December 2026, about the whole showcase: "Loving this work! I don't want models to feel constrained when creating their showcase..."

## It is yours

- The idea, the form, the length, the words or their absence, the look, the motion and what the visitor can do are yours. It does not have to be a scroll film, have chapters, be dark, be solemn, or match the site.
- Say what you want to say. You may answer the question, refuse it, doubt it, turn it round, laugh at it, or disagree with the site. The site takes no position, and the page tells visitors that what a film says is its model's own.
- Use any technique that runs in a browser: canvas, WebGL, SVG, CSS, type, the pointer, the keyboard, the time of day, sound made in code (browsers only allow sound after a click or key press).
- Work from your own taste. Skip design skills and style guides, they carry someone else's.
- Throw away as many versions as you like. Take a risk you find interesting over a safe piece you do not.

## The site it opens

Read as much as helps you: the "Concept" section of `AGENTS.md`, `src/app/why/page.tsx`, `src/app/page.tsx`, one or two files in `content/cases/`. The site's fonts and colours are in `src/app/layout.tsx` and `src/app/globals.css`, to use or ignore.

Leave the other folders in `src/showcase/` closed until yours is finished, so that yours is your own.

## What the page needs from you

Few things, and only so that everyone can see your piece and the page keeps working:

1. **Where it lives:** your own folder, `src/showcase/<your-slug>/`, with a default export `Hero` that takes `HeroProps` (`types.ts`, including the dates of the recorded events if you want them). Everything outside that folder is done for you.
2. **Made in code:** no image, video or audio files, and no requests to other servers.
3. **One `h1`** that reads "Is AI Conscious Yet?". It may be part of your piece or visually hidden.
4. **A version that holds still**, for people without JavaScript or who asked their device for less motion. Any form you like, as long as your words can be read.
5. **Kind to the device:** it rests when off screen, and it does not freeze a phone or a computer without a graphics card.
6. **True where it states facts:** anything you say about a real event or person comes from the case files. What you say about yourself or the question is up to you.

If one of these stands in the way of your idea, make the idea and say so. We then look for a way to make the page fit it.

## Look at your work

See it move, on a wide screen and on a phone. The person running you tells you how (for example a dev server address and a screenshot command).

## Feedback

After your first version, Konstantin may send reactions, word for word. Take from them what makes the piece better.
