# Plan: a site that maintains itself (2026-09-25)

Goal (Konstantin, 2026-09-25): the project maintains itself, is visually appealing, is usable by agents and humans, and adds value. Concept and rules: `AGENTS.md`. Pipeline design: `docs/pipeline.md`.

## Where it stands

| Goal | Done | Missing |
|---|---|---|
| Adds value | 7 published (2026-09-26): 4 case files, 3 honorable mentions | Volume comes from the weekly run; readings per case are still thin (2 to 9) |
| Maintains itself | CI on every push; the build refuses a malformed case file. Stage 2 built 2026-09-26 and ran live the same day (issue #8): Action with detect, triage, auto-publish, updates to existing files, retries of parked events, quote re-check, spend cap, Dependabot. Twice daily since 2026-09-28, with a third search for developments on known case files | Re-checking honorable mentions |
| Usable by agents | `llms.txt`, sitemap, robots, Article JSON-LD, social cards, licence (MIT code, CC BY 4.0 content), case data as JSON, Atom feed, IndexNow ping after each automated publish (covers Bing) Google Search Console: domain property verified 2026-09-26 (DNS TXT on Cloudflare), sitemap submitted | |
| Usable by humans | Design pass 2026-09-23; case files first, vote last; "Report an error" link on each case page. `/timeline` (2026-09-26): press coverage in 24 publications since 2020, month by month, with the case files on the same axis; also on the homepage | A case index that scales past a handful. Recall of the press count is unknown (`docs/pipeline.md` § Press coverage) |

## Order

```
1 CONTENT BY HAND ──► 2 SELF-MAINTAINING ──► 4 SCALE THE INDEX
  5-8 case files        scheduled Action         heat map / timeline
  fix open pipeline     publishes on its own     once 8+ case files
  items on real runs          │
                              ▼
                        3 AGENTS AND SEARCH (can run in parallel with 1)
```

Content goes first because the pipeline has only seen one kind of event (an incident). The J-space finding and the Hoel paper are research and argument, not incidents. Automating before the pipeline handles them would publish its failures unattended.

## 1. Content by hand

Status 2026-09-26: done. Nine seeds in `pipeline/seeds/` ran through the pipeline, at about $0.30 for a first run and $0.05 to $0.20 for a rerun on cached research. Seven were published: 4 case files and 3 honorable mentions. Two were parked by the gates: the Claude Mythos psychiatric assessment (neutrality lint, twice) and Google Gemini CTF access (no exact event date). Hoel and Hossenfelder did not survive as readings of the J-space case.

Pipeline changes from these runs (`pipeline/run-case.mjs`, `lib.mjs`, version 0.2):

| Observed | Change |
|---|---|
| Quotes about the nature of the system were picked by chance | Selection asks for them first. 15 of 21 readings on the six new files qualify, against 2 of 11 on case 1 |
| A paywalled or empty page cost the reading | Research returns a second URL per party; empty pages are fetched directly |
| Wayback lookups returned old snapshots | A fresh snapshot is saved at drafting time |
| An operator's paper on its own research domain failed the speaker check | Primary pages count as written by their publisher; co-authored passages merge |
| A quote about Anthropic's incidents was attached to the AISI incident | Gate 3 also checks the quote is about this event (0.8) and the party is identifiable (0.6), which drops anonymised and bare-handle parties |
| System cards run past 120k characters | The page is windowed around the event |
| Research returned dates like "2026-07; exact day not confirmed" | Only YYYY-MM-DD dates are kept; the contract rejects others |

Still open:
- Runs are not reproducible: rerunning the same research can drop a reading that passed before. Since 2026-09-26 a rerun carries forward everything the published file had (`docs/pipeline.md` § Scheduled run), so variance can only add. New cases still depend on one run.
- The disagreement threshold (0.7) and the summary number check are unchanged.
- Parties are checked for being identifiable, not for standing; small outlets (AlpacaX, Hyrax, GovKM) can be readings.
- One page, several events: the exact-URL match still marks a later candidate from an admitted page as a duplicate. On 2026-09-26 a dry run matched "OpenAI agents exposed user images" and "OpenAI agents accessed government websites" to the RubyGems report because OpenAI published all three on one page. Exempting admitted pages too would lean on the same-event judgment alone, which risks a second case file for one event.
- Fixed 2026-11-08: one event, many case files. The site had 74 case files for about 40 events. The OpenAI–Hugging Face event alone had 19 files. Cause: Jev chose the same event from 100+ known items. Many of them were copies of one event: update candidates, unpublished seeds and the extra case files. The right case file got 0.1 to 0.3, under the 0.5 threshold, so each new report became a new case file. Change: a second same-event question lists case files only, update candidates are no longer listed, and a short name that contains a case file's name (or a merged slug) is an update. `pipeline/merge-cases.mjs` merged 41 files into 7; 33 case files remain. Replay of the 41 candidates (`pipeline/dedupe-check.mjs --jev --no-alias`, batches of 10): 35 now map to their case file, none to a wrong one, 6 would still be new (a subpoena, an EU inquiry about two events, a testimony). With the merged slugs as names, 41 of 41 map. Still open: Jev answers worse far down one long batch (41 candidates in one call: 6 wrong cases). Runs triage at most 11 candidates a day today.

## 2. Self-maintaining

One scheduled GitHub Action. Nothing runs on Konstantin's Mac, and Actions are free for a public repo.

Status 2026-09-26: built (`.github/workflows/pipeline.yml`, `pipeline/auto.mjs`, `detect.mjs`, `recheck.mjs`, `config.json`, `state/`; details in `docs/pipeline.md` § Scheduled run). First live run 2026-09-26 (issue #8): 6 found, 0 published, 3 parked (new OpenAI reports with 0 or 1 readings yet), 1 queued, 88 quotes re-checked, $0.52. Bot commits deploy through Vercel. Detect costs $0.01 a week ($0.02 since 2026-09-26: a second search for findings about ordinary behaviour).

| Part | Status |
|---|---|
| detect + triage | Built. Two parallel.ai Tasks (`base`) since 2026-09-26, events and findings about ordinary behaviour, each with its source list, then one Jev call. The parallel.ai monitor and polled feeds were replaced by the task. |
| draft + gates | Built. Up to 3 queued events per run through `run-case.mjs`; build, then commit to `main`. |
| re-check | Built. Marks `sourceChanged`, shown on the case page. |
| notify | Built. Every run's summary on the Actions run page. An issue labelled `pipeline-run`, assigned to Konstantin (so it emails him), only for errors, the spend cap, a Dependabot PR open for a week, or a failed run (2026-09-26: "Actionable/ failures only"). Vercel PR and commit comments off in the Vercel project settings (`gitComments`, set by API 2026-09-28; `github.silent` in `vercel.json` no longer stops them). |
| spend cap | Built. $25/month (from $10, Konstantin 2026-09-28) from `pipeline/config.json`, checked before every paid step. |
| Dependabot | Built. npm monthly (minor and patch grouped), Actions monthly (grouped). `.github/workflows/dependabot-merge.yml` merges those after CI passes. npm major versions are not proposed (they need deliberate work). |
| Updates to existing cases | Built 2026-09-26. One case per run is rerun with the new sources; additions only, logged on the page under Updates. |
| Parked events | Retried once, 21 days after they parked. |
| Mention re-checks | Not built. |
| IndexNow on publish | Built. The workflow calls `pipeline/indexnow.mjs` once the first new page answers. |
| Press coverage | Built 2026-09-26. Weekly search of 24 publications for `/timeline`, about $0.04 a run (`docs/pipeline.md` § Press coverage). |

Kill switch: `status: withdrawn` in the case file's JSON, then one commit.

## 3. Agents and search

- Done: `/cases/<slug>.json` and `/cases.json`, the case files as data, served by the same loader. Linked from `llms.txt` and `<link rel="alternate">`.
- Done: an Atom feed at `/feed.xml`, so people and agents can follow new case files.
- Done: a "Report an error" link on each case page that opens a prefilled GitHub issue.
- Done: `pipeline/indexnow.mjs` pings IndexNow (key file `public/<key>.txt`), which reaches Bing, Yandex and others; the weekly run calls it after publishing.
- Done 2026-09-26: Google Search Console domain property `isaiconsciousyet.com` on kgm@kaufmann.earth, verified by DNS TXT on Cloudflare; sitemap submitted.

## 4. Scale the index

Wait until there are 8 or more case files. Then `/cases` becomes the heat map from `AGENTS.md`: a timeline of events grouped by the open question each bears on. Honorable mentions get their own treatment in the list. The homepage keeps leading with the latest case file.

## Decisions (Konstantin, 2026-09-25)

| Decision | Outcome |
|---|---|
| Order | Content by hand first (stage 1), then the automation |
| Spend cap and cadence | Detect weekly; cap $10/month (about 30 case files). Cadence changed by Konstantin 2026-09-28: "daily or more", indexing only the latest; now twice daily, each run searching since the last one. Press coverage and the quote re-check stay weekly. Detect costs about $1.80 a month at this cadence. Cap raised to $25/month the same day (Konstantin), about 70 new or updated case files |
| Licence | Done: MIT for the code (`LICENSE`); CC BY 4.0 for the site's own text and the case files, quotes excepted (`content/LICENSE.md`) |
| Per-case reading tally | Proposed 2026-09-26: wait until the main vote passes 100 votes (7 on 2026-09-26), pending Konstantin |
| Konstantin's own reading | None. The makers host the conversation and are not readings; the `site-owner` party type is removed |
| What the record cannot show (raised by Konstantin 2026-09-26) | Rules (a) and (b) select the unexpected: 6 of the 8 published records (2026-09-26) describe behaviour the operator did not want. Ordinary behaviour enters only when someone publishes a finding about it, which Version 2 admits (welfare assessments, self-reports). Done 2026-09-26: `/cases` and `llms.txt` name the effect; detection runs a second search for findings about what a system is, including welfare sections of system cards (`pipeline/detect.mjs`, `findingSources` in `config.json`). Its first dry run found the Claude Opus 5.5 welfare section, which the single search had missed twice. The contribution phase as designed is no counterweight: its sources attach to readings of events already admitted. A submitted source that names a new event could go to triage instead; decide that when the phase is built. Everyday behaviour nobody documented stays out under rule (a); letting it in would take a rule change, not proposed |

## Measuring value

The success test in `AGENTS.md` is traffic from people reading case files. Once search submission is done, read Search Console clicks per case page, not homepage visits.

**Search is the main road** (Konstantin, 2026-12-24: "We need to improve our reach organically. SEO and AEO is the strongest asset we have."). He does no outreach by hand. State before the change, 28 days to 2026-12-18: 49 times shown, 0 clicks, 34 of 54 pages in Google, none of the 17 newest case files crawled, last crawl by Google 2026-12-03, no AI answer named the site. Most of the few searches that found us were names of quoted people.

What changed on 2026-12-25: one page per question people type (`/questions/[slug]`), a search title in people's words for each case file where one passes the checks (`docs/pipeline.md` § Search titles), a page per film, and a homepage title for the question of the whole site. These changes are one test. Weekly numbers: Linear EARTH-3071. First verdict 2027-01-25, no other search change before that except a defect. Then decide from the searches people made whether the next question page is "Does Claude have feelings?" or a page per quoted person.

## Queued ideas (not designed)

**Videos of models asked who they are** (Konstantin, 2026-09-28). People ask Claude and other models for existential videos ("who are you really, Claude") and post them on X. Konstantin thinks they belong on the site. Order he set: after the twice-daily run and X posting. Before designing submission, three things constrain it:

- Where it fits: a model answering a prompt is AI self-report, which rule 3 treats as weak evidence and never as testimony. The showcase hero (`src/showcase/`) already shows one model's answer to a fixed prompt, labelled. These videos fit next to it, not as case files. A video becomes part of a case file only if an event forms around it (a named party reads it one way, another the other way).
- Rights: the videos are other people's work on X. Embedding the post (X's own embed) keeps the maker credited and the video hosted by X; re-hosting does not.
- Discovery and submission: finding them needs X read access (paid per read) or submissions. Submission design follows the contribution rules above: a submission attaches to something, here a model and a prompt.


**Where does an agent's identity live: in the model or in the harness around it?** (Konstantin, Signal 2026-11-10, after a research note on harness versus model: "interesting for me from a vantage of um just personal ethics, uh technological interest, and then also as a potential question for is AI ConsciousYet.com"). Research note: Brain `Research/20261110 Harness vs model — value and identity.md`. The split it found: the harness holds name, memory and rules (OpenClaw's SOUL.md is resent on every call); the weights hold voice, judgment and temperament (Anthropic persona vectors, arXiv 2507.21509; Assistant Axis, arXiv 2601.10387). Each model call starts blank, so any claim about "the agent" must say which part it means. Constraints before designing anything:
- The site takes no position (Decisions, "Konstantin's own reading"), so the question cannot become an essay by the makers.
- A case file needs an event with two named parties who disagree about the nature of the system (rule (c)). Persona research has failed that gate so far: "Alignment generalization value representations" parked, "Preference representations across personas" and others only `mention` in `pipeline/state/candidates.json`. A hand seed of the Assistant Axis paper would likely park the same way ($0.20 spent).
- Cases that already touch it: `2026-07-openai-astra-persona` (a model wrote a persona into its own compaction summary, which the harness then fed back) and the prechecked-out "Study tests when agent self-identification breaks down".
- Options when Konstantin picks it up: (A) a tag or filter "model or harness?" on case files where the harness carried the behaviour, (B) wait for an event that fits rule (c), such as a published test of a persona across a model swap (none found on 2026-11-10), (C) a line in the README for agents (above). Nothing is built.

**A README for agents** (Konstantin, 2026-10-18, voice memo). The site would serve a `README.md` that agents read when they crawl or visit it: a short personal note that names the question and claims no answer. Konstantin called it "risky, opinionated". His dictated draft: `docs/readme-for-agents-2026-10.md`. Priority he set: a hobby item for a focused session when he has time; nothing is built. Parts of the site it touches: `llms.txt` (`src/app/llms.txt/route.ts`) and the decision that the makers give no reading (Decisions above, "Konstantin's own reading").
