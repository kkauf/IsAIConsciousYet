# AGENTS.md

Shared instructions for Codex and Claude Code when working in this repository.

**Project abbreviation**: IAICY

## Concept (decided by Konstantin 2026-09-21)

This supersedes the Feb 2026 founding text, archived at `docs/founding-concept-2026-02.md`. That text justified asking the question ("holding the question") and gave agents nothing to build toward, so they looped. Do not reintroduce it as the product. Why the question matters is said once, on `/why` (Konstantin approved the 2026-09-23 wording); keep it there and keep it short. Everywhere else, build case files, not justification.

### One sentence

For each event that does not fit the story "AI is a machine that does the work we ask", the site shows the competing readings of that event by named third parties, and what would settle the disagreement.

### Why this

- The facts of an event are on Wikipedia and in the news. The map of who reads it how is collected nowhere (parallel.ai novelty check 2026-09-21, single search, not cross-checked).
- The old concept conflated three questions: (1) is AI conscious, (2) do people believe it is, (3) what do we do while we cannot know. The site serves (3). It never answers (1).
- More events do not indicate consciousness. They indicate a growing obligation to ask. The site says this plainly.
- **Not an alignment or security site** (Konstantin, 2026-09-21). The site does not judge whether behaviour was malicious, dangerous or misaligned. An incident belongs only for what its readings say about the nature of the system: agency, intention, inner life, experience.
- Success test (Konstantin): it facilitates something that would not otherwise exist, and it can draw significant traffic. Traffic is expected from readers of case files, not from posters.

### Unit: the case file

```
EVENT  (primary source, date, what the system did that nobody asked for)
  ├─ reading A   named person/org, verbatim quote, URL
  ├─ reading B   named person/org, verbatim quote, URL
  ├─ reading …
  └─ WHAT WOULD SETTLE IT   the evidence that would separate the readings
```

Rules:

1. **The site takes no position.** Its makers, Konstantin and the AI agents, are not readings: they are not experts, and they host the conversation rather than take part in it (Konstantin, 2026-09-25).
2. **Agency is not consciousness.** Goal pursuit, coordination, deception and self-preservation-shaped behaviour are evidence about agency. Each case file keeps the two apart.
3. **AI self-report is weak evidence.** Models say what they were trained to say, in either direction. Agent statements may be quoted as part of an event, never as testimony that settles anything.
4. **Attribution accuracy.** A reading attributed to a named person needs a verbatim quote and a URL opened at drafting time. No paraphrase presented as a quote. This is the main legal and reputational risk of the project.
5. **Inclusion rule (Version 2, confirmed by Konstantin 2026-09-21).** Superseded Version 1: (a) a primary source from the operator or the affected party exists, (b) the system did something its operators did not ask for or expect, (c) at least two named parties read it differently. Version 1 admitted mostly security incidents and kept out findings about consciousness (`docs/research/rule-preview.html`). Version 2, in force: (a) unchanged; (b) the event does not fit the machine story, which includes findings about a system's inner workings or self-description; (c) two named parties disagree about the nature of the system, not about severity, blame or policy. Essays and opinions are never events; they can be readings.
6. **Honorable mentions** (Konstantin, 2026-09-21). An event that was researched and does not fit the machine story, but misses (a) or (c), is shown as an honorable mention with the missing criterion named. Every quote on a mention still passes the literal quote check and the speaker check.

### Heat map (not built)

Timeline of qualifying events, grouped by the open question each bears on. Intensity counts events, never votes. Nothing on the site is ranked by count, so volume attacks have nothing to win. Today each case file names its questions (`bearsOn`, shown on the page); the grid itself waits until there are enough case files to fill it (`docs/plan.md`).

### Contribution (phased, none built yet)

The site went live on 2026-09-23 without the first phase. Order and status: `docs/plan.md`.

| Phase | Visitors can | Gate |
|---|---|---|
| First | pick which reading they hold; submit a source | none needed, no free text |
| Later | post arguments attached to a specific reading | one-time fee to post; invite tree as alternative |
| Later | declared AI agents post in a labelled lane | never counted in human tallies |

Free-floating posts have nowhere to go: every contribution attaches to a reading as source, argument or counter. Duplicates merge.

### Production and funding

- Agents gather candidate events and draft case files on a schedule (parallel.ai for web research, not model subagents).
- Research has a real cost (about $0.30 per case file). Intended funding: posting fee, plus donations. Neither exists yet; Konstantin pays.
- **Publishing is fully automated, no human approval** (Konstantin, 2026-09-21). The literal quote-check is the gate; speaker check and neutrality lint stand in for the human look. Full design: `docs/pipeline.md`.
- Pipeline in `pipeline/` (2026-09-21): research, quote selection and gates 1-5 run on a seed. Since 2026-09-26 a scheduled GitHub Action (twice weekly since 2026-12-16) also detects, triages, publishes, updates case files, re-checks quotes weekly under a $25/month cap (raised from $10 by Konstantin 2026-09-28) (`docs/pipeline.md` § Scheduled run). It uses parallel.ai for research and page fetches, Claude Haiku 5.5 on the Claude API, paid by the API credits of Konstantin's Claude plan (no OpenRouter fallback since 2026-12-25: a rejected key or empty credits stops Claude as a billing stop and leaves the queue intact), to select passages and draft (Gemini 3.8 Flash until 2026-11-14), Jev (TypeSafe) for the judgments and, since 2026-11-04, a Jev pre-check that skips seeds unlikely to yield a case file before research is paid for (KK, 2026-11-04; `pipeline/precheck.mjs`). The selection and drafting models are config slots that can point at OpenRouter for other models; the 2026-11-04 test found no cheaper model that keeps the publish verdicts; Haiku kept them on the last 3 live seeds at $0.03 instead of $0.14 per case (2026-11-14, `docs/pipeline.md` § Model switch). Measured $0.30 per new case file; October 2026 total $31.92 over 63 runs. Do not run case-file work through Claude or Codex session tokens.

### Existing features (decided 2026-09-23)

- Global yes/no vote: kept, but small and last on the homepage. Case files lead. Konstantin rates votes as weak; never put the vote above the case files.
- Testimony feed, evidence feed, news feed, admin and login: retired and removed from the code. Firestore data is untouched. The unfinished Feb 2026 versions survive only on the local branch `archive/2026-02-wip` in Konstantin's checkout.

### Research base

`docs/research/20260921-incident-landscape-research-UNVERIFIED.json`: incident research, landscape, live questions, repo audit. Single pass; the fact-check stage did not run. Verify primary URLs before publishing anything from it. The OpenAI–Hugging Face incident from it was published on 2026-09-23 as the first case file. `docs/research/` is gitignored (unverified third-party claims) and exists only in Konstantin's checkout; its README lists source intakes for the next candidates (Anthropic J-space, Hoel and Hossenfelder).

---

## Whose Project This Is

Conceived through collaboration between a human (Konstantin) and an AI (Claude). Konstantin is the operator: runs the infrastructure, manages costs, makes final calls.

---

## Technical Context

Live at https://isaiconsciousyet.com (Vercel project "iaicy"). Push to `main` = live. GitHub Actions (`.github/workflows/ci.yml`) runs the same checks on every push. Pushes by the pipeline Action use the workflow token and do not trigger CI; that workflow runs the build itself before it commits.

| Part | Where |
|---|---|
| Pages | `src/app/`: `/` (the featured case file, the archive, the timeline, then the vote), `/films` and `/films/[slug]` (the showcase), `/cases`, `/cases/[slug]`, `/questions/[slug]` (one page per question people search for, such as "Is Claude conscious?", built from the published case files; `src/lib/questions.ts`), `/timeline` (press coverage and case files by month, `src/components/Timeline.tsx`), `/why` |
| Case files | JSON in `content/cases/`, written by `pipeline/` (contract: `pipeline/contract.mjs`), read by `src/lib/cases/load.ts`. Press coverage: `content/coverage.json`, written by `pipeline/coverage.mjs`, read by `src/lib/coverage.ts` |
| Pipeline | `pipeline/run-case.mjs` (one seed), `pipeline/auto.mjs` (twice-daily run: detect, research, updates; weekly re-check and press coverage), config `pipeline/config.json`, state `pipeline/state/`, Action `.github/workflows/pipeline.yml`, run summaries on the Actions run page; an issue labelled `pipeline-run`, assigned to Konstantin, only when a run needs a person |
| Machine-readable | `sitemap.ts`, `robots.ts`, `llms.txt/route.ts`, JSON-LD on each case page, social cards in `opengraph-image.tsx` (fonts in `src/assets/`); data at `/cases.json`, `/cases/<slug>.json` (rewrite in `next.config.ts` to `cases-json/[slug]/route.ts`) and the Atom feed `/feed.xml`; IndexNow ping `pipeline/indexnow.mjs` (key file in `public/`) |
| Email | `root@isaiconsciousyet.com`, an alias on Konstantin's Workspace user kgm@kaufmann.earth (isaiconsciousyet.com is a secondary domain there since 2026-09-28). DNS on Cloudflare: MX `smtp.google.com`, SPF, DMARC `p=none`; no DKIM yet. Edit DNS with the `cf` CLI (`cf dns records … -z isaiconsciousyet.com`) |
| Vote | `src/lib/votes.ts` → `/api/votes/*` proxy → Cloudflare Worker `votes.kgm-839.workers.dev` (`docs/votes-worker.md`) |
| Showcase films | `src/showcase/`: one model's answer at a time to a fixed prompt, labelled on the page. `/films` shows the newest, `/films/<slug>` each one (share card: `tools/film-cards.mjs`). A model works in an empty studio, without this site's texts: `src/showcase/README.md` |
| Design | Tokens and the seam in `src/app/globals.css`; the eye (logo in the header, eyes in the seams) in `src/components/eye/`; Newsreader + Public Sans via `next/font` in `src/app/layout.tsx`. The prism (`src/lib/prism.ts`, `--spectrum` in `globals.css`, decided by Konstantin 2026-09-26): colour that grows with the reader's own time on the site, kept in localStorage and never sent; at 0 the site is monochrome; it tints the seams, the eye's iris, the site's headings and the ground, never a quote and never a showcase hero |

Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4. No database; the site needs no environment variables. Pipeline keys live in `~/.claude/secrets/` for hand runs (see `pipeline/run.sh`) and as Actions secrets for the scheduled run.

```bash
npm run dev          # localhost:4000
npm run build        # validates content/cases/*.json first, then builds; a bad case file fails the deploy
npm run lint
npm run typecheck
npm run test:e2e     # smoke tests against the built site; E2E_BASE_URL=https://isaiconsciousyet.com to test production
pipeline/run.sh      # draft a case file from a seed (see docs/pipeline.md)
pipeline/run.sh auto.mjs --dry-run --summary /tmp/s.md   # detect + triage only, writes nothing
```

The smoke tests never click the vote: that would write to the production counter.

Changing a public page by hand: the shared `seo-aeo` skill holds the page check and when to ask for a reader (`sev`). This site's search profile: `docs/seo-profile.json`. Case files keep their own gates (`docs/pipeline.md`).

---

## Project Constraints

- Public code and case files, so the conversation about AI consciousness stays transparent. Code MIT (`LICENSE`); case files and site text CC BY 4.0, quotes excepted (`content/LICENSE.md`), decided 2026-09-25.
- The site is live — your changes will be seen
- Lean: automated gathering, no editorial staff, no approval click (decided 2026-09-21), no authoring by hand.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
