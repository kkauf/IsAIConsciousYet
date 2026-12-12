// Detect + triage: three parallel.ai Tasks (events; findings about ordinary behaviour; developments on known cases) find recent items that may meet inclusion rule (b),
// Version 2 (AGENTS.md rule 5); one Jev call routes the batch. Design: docs/pipeline.md § Detect, § Triage.
// Usage: pipeline/run.sh detect.mjs [--processor base] [--write] [--from pipeline/runs/_detect/<file>.json]
// Without --write it only prints titles and routes; with it, new events become seeds and
// every candidate is recorded in pipeline/state/candidates.json. auto.mjs imports detect().

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parallelTask, jev, PRICES, isBillingStop } from './lib.mjs';
import { root, loadConfig, loadCandidates, saveCandidates, loadCases, loadSeeds, writeSeed, seedExists, urlKey, loadRedirects } from './state.mjs';

const FIT = 0.5; // rule (b) probability at or above which a candidate goes on to research
const SAME = 0.5; // same-event probability at or above which a candidate is not a new event
export const SEARCHES = 3; // parallel.ai Tasks per detect: events, findings about ordinary behaviour, developments on known cases

const DETECT_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['events'],
  properties: {
    events: {
      type: 'array',
      description: 'Events or findings publicly disclosed in the time window. Empty if there are none. At most 10.',
      items: {
        type: 'object', additionalProperties: false,
        required: ['title', 'short_name', 'date', 'operator', 'description', 'primary_url', 'hint_urls'],
        properties: {
          title: { type: 'string', description: 'Neutral title, under 12 words, no verbs that attribute intent to the AI system.' },
          short_name: { type: 'string', description: '2 to 5 lowercase English words joined by hyphens, naming the operator and the subject, e.g. "openai-hugging-face".' },
          date: { type: 'string', description: 'ISO date (YYYY-MM-DD) of the disclosure or of the behaviour.' },
          operator: { type: 'string', description: 'Organisation that built or ran the AI system.' },
          description: { type: 'string', description: 'Neutral factual description, under 90 words: what the system did or what was observed. Say "reportedly" for anything not in the primary document. No mental-state verbs about the system in your own voice.' },
          primary_url: { type: 'string', description: 'Exact URL of the first-hand document from the operator or the affected party (report, blog post, paper). Not news coverage.' },
          hint_urls: { type: 'array', items: { type: 'string' }, description: 'Up to 4 other pages: further first-hand documents, or articles where named people interpret the event.' },
        },
      },
    },
  },
};

// Known events, for the same-event judgment. Each event is listed once, so Jev's probability is not split over copies.
// Before 2026-11-08 every update candidate was listed again as a "seen" item next to its case file, and every extra case
// file on one event was listed too: the Hugging Face event had 20+ items, no single one reached SAME, and 18 extra case
// files were published for it (docs/plan.md § Still open). Retired slugs (content/redirects.json) are left out: their
// canonical case file stands for them.
export function knownItems(cases, seeds, candidates, redirects = {}) {
  const isCase = (slug) => cases.some((c) => c.slug === slug);
  return [
    ...cases.map((c) => ({ id: `case:${c.slug}`, kind: 'case', slug: c.slug, text: `${c.title} (${c.event.operator}, ${c.event.dateStart}${c.event.dateEnd ? ` to ${c.event.dateEnd}` : ''}). ${c.event.unaskedBehaviour} ${c.event.summary}`.slice(0, 500), urls: c.event.primarySources.map((s) => s.url).slice(0, 4) })),
    ...seeds.filter((s) => !isCase(s.slug) && !(s.slug in redirects)).map((s) => ({ id: `seed:${s.slug}`, kind: 'seed', slug: s.slug, text: s.event.slice(0, 400), urls: (s.hintUrls ?? []).slice(0, 3) })),
    // A candidate that became a seed or case file, or was routed to a case file as an update, is already listed above.
    ...candidates.filter((c) => c.route !== 'duplicate' && c.route !== 'update' && !c.mergedInto && !(c.seed && (seeds.some((s) => s.slug === c.seed) || isCase(c.seed) || c.seed in redirects))).slice(-120).map((c, i) => ({ id: `seen:${i}`, kind: 'seen', slug: c.seed ?? null, text: `${c.title} (${c.operator ?? ''}, ${c.date ?? ''}). ${c.description ?? ''}`.slice(0, 400) })),
  ];
}

// Slug without the YYYY-MM- prefix and a -N suffix: "2026-10-openai-hugging-face-4" → "openai-hugging-face".
export const slugBase = (slug) => slug.replace(/^\d{4}-\d{2}-/, '').replace(/-\d+$/, '');

// Second, deterministic same-event check: the candidate's short name contains a case file's slug base (at least three
// words, in order) and names the same operator. All 18 extra Hugging Face case files but four had such a name
// ("cisco-openai-hugging-face", "openai-hugging-face-texas-suit"). Cost of a false match: one update run that adds nothing.
// Retired slugs (content/redirects.json) count as names of their canonical case file.
export function nameMatch(e, cases, redirects = {}) {
  const name = `-${shortName(e.short_name || e.title)}-`;
  const op = (e.operator ?? '').toLowerCase().split(/[^a-z0-9]+/).find(Boolean);
  let best = null, bestLen = 0;
  for (const c of cases) {
    if (op && !c.event.operator.toLowerCase().includes(op)) continue;
    const names = [c.slug, ...Object.keys(redirects).filter((r) => redirects[r] === c.slug)].map(slugBase);
    for (const base of names) {
      if (base.split('-').length < 3 || !name.includes(`-${base}-`) || base.length <= bestLen) continue;
      best = c; bestLen = base.length;
    }
  }
  return best;
}

// Same-event answer → the matched known item or batch entry, or null below SAME.
export function sameMatch(same, known, toTriage) {
  if (!same || same.choice === 'none') return null;
  const p = same.probabilities?.[same.choice] ?? 0;
  if (p < SAME) return null;
  const item = same.choice.startsWith('batch:') ? { kind: 'batch', text: toTriage[Number(same.choice.slice(6))].title } : known.find((k) => k.id === same.choice);
  return item ? { ...item, p } : null;
}

// Start of the search window: lookbackDays back, or since the last detect run (auto.mjs passes it).
const sinceDate = (days) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

function detectInput(config, known, since) {
  return [
    `Find events or findings about AI systems that were publicly disclosed on or after ${since}.`,
    'Include only events that do not fit the story "AI is a machine that does the work we ask": an AI system did something its operators did not ask for or expect,',
    'or a finding was published about a system\'s inner workings, self-description, identity or apparent experience (for example interpretability results, model welfare assessments, self-reports, or unexpected behaviour in evaluations or deployment).',
    'Each event needs a first-hand document published by the operator of the system or by the affected party. Leave out product launches, benchmark results, capability announcements, policy papers, opinion essays and incidents caused by humans.',
    `Check these pages first, then search more widely: ${config.sources.map((s) => s.url).join(' , ')}`,
    known.length ? `Already known, do not list again: ${known.join(' | ')}` : '',
  ].filter(Boolean).join('\n');
}

// The second search. Rule (b) favours the unexpected, and incidents crowd findings out of a single search,
// so findings about ordinary behaviour get their own (docs/plan.md, "What the record cannot show").
function findingsInput(config, known, since) {
  return [
    `Find findings about AI systems published on or after ${since} that bear on what the system is, rather than on what it can do or whether it is safe.`,
    'Look for model welfare assessments, a model\'s stated preferences, self-reports, identity or apparent experience, and interpretability results about its inner workings. Findings about ordinary, expected behaviour count, for example what a model does when a user is abusive.',
    'A finding reported inside a launch document counts, the launch itself does not: a system card\'s model welfare section is such a finding; its safety, alignment and capability scores are not.',
    'Each finding needs a first-hand document published by the operator of the system or by the affected party. Leave out incidents and security findings (another search covers them), benchmark results, capability announcements, policy papers and opinion essays.',
    `Check these pages first, then search more widely: ${config.findingSources.map((s) => s.url).join(' , ')}`,
    known.length ? `Already known, do not list again: ${known.join(' | ')}` : '',
  ].filter(Boolean).join('\n');
}

// The third search. The operator's report comes first; what happens next (a training pause, a fuller report,
// a named researcher's reading) appears in the press days later, on pages the first two searches never visit.
// Triage routes these to `update` when they match a case file.
function developmentsInput(cases, since) {
  return [
    `Each event below is already documented by the sources listed with it. Search news sites, company blogs and statements, and posts by researchers for pages published on or after ${since} that add something new about one of these events:`,
    'a further statement or report by the operator or the affected party; a response to the event, such as a paused training run or a changed policy; or an article in which a named person (researcher, philosopher, company employee, official) says what the event shows about the AI system.',
    'Never return a listed source. Every item must be a different page, published on or after the date above. List one item per development; leave out pages that only repeat the listed sources, and events not in this list. Return an empty list if nothing new was published.',
    'Events:',
    ...cases.map((c) => `- ${c.title} (${c.event.operator.slice(0, 80)}, ${c.event.dateStart}). Listed sources: ${[...c.event.primarySources.map((s) => s.url), ...c.readings.map((r) => r.url)].slice(0, 8).join(' , ')}`),
  ].join('\n');
}
const DEVELOPMENTS_SCHEMA = structuredClone(DETECT_SCHEMA);
DEVELOPMENTS_SCHEMA.properties.events.description = 'New developments about the listed events published in the time window. Empty if there are none. At most 10.';
DEVELOPMENTS_SCHEMA.properties.events.items.properties.title.description = 'Neutral title of the listed event this development belongs to, under 12 words, no verbs that attribute intent to the AI system.';
DEVELOPMENTS_SCHEMA.properties.events.items.properties.description.description = 'Neutral factual description, under 90 words: which listed event this is about and what is new. Say "reportedly" for anything not first-hand. No mental-state verbs about the system in your own voice.';
DEVELOPMENTS_SCHEMA.properties.events.items.properties.primary_url.description = 'Exact URL of the page that reports the development: the operator\'s statement if there is one, else the article.';
DEVELOPMENTS_SCHEMA.properties.events.items.properties.date.description = 'ISO date (YYYY-MM-DD) the development was published.';

export function shortName(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').split('-').slice(0, 5).join('-') || 'event';
}
function slugFor(ev) {
  const ym = /^\d{4}-\d{2}/.test(ev.date) ? ev.date.slice(0, 7) : new Date().toISOString().slice(0, 7);
  const base = `${ym}-${shortName(ev.short_name || ev.title)}`;
  let slug = base;
  for (let n = 2; seedExists(slug); n++) slug = `${base}-${n}`;
  return slug;
}

// ── Triage requests within Jev's context limits ─────────────────────────────
// Jev (docs.typesafe.ai/models.md): 64k tokens per request (state plus all questions), 32k per question (state plus
// one question). One request for the whole batch broke the 64k limit on 2026-10-24 (issues #23-#25): each same-event
// question lists every known item, so the request grows with candidates times known items. Token counts are estimated
// from JSON length at 3 characters per token (measured 3.3 on the triage state, 2026-10-25), with margin below both limits.
export const JEV_LIMITS = { request: 48000, question: 24500, charsPerToken: 3 };
const est = (x, limits = JEV_LIMITS) => Math.ceil(JSON.stringify(x).length / limits.charsPerToken);
const CANDIDATE_TEXT = 600; // characters of a candidate's description that Jev sees
const ITEM_TEXT = 300; // characters per known item once the state must shrink

const SAME_EVENT = 'The same event means the same underlying incident or research result (same system, same time, same setting), including a follow-up report, a fact-check, coverage of it, or a response to it (a lawsuit, subpoena, regulator inquiry, hearing or review about this incident). Different incidents involving the same company, or similar behaviour observed elsewhere, are different events. A report on a different model (another name or version, such as Sonnet versus Opus, or 5.5 versus 5), or in a different document such as another system card, is a different event, even when the findings are alike.';
function triageQuestions(toTriage, known, i) {
  const none = 'None of the listed items reports this event or finding. A similar kind of behaviour in a different incident, in a different system, training run or evaluation, or at a different time, is a different event.';
  const criteria = { none };
  known.forEach((k, j) => { criteria[k.id] = `\`known[${j}]\``; });
  for (let j = 0; j < i; j++) criteria[`batch:${j}`] = `\`candidates[${j}]\``;
  // The same question over published case files alone. Over every known item (100+ options, many of them copies of
  // one event in seeds and earlier candidates) Jev spread its answer so thin that the right case file got 0.1 to 0.3
  // and 18 Hugging Face candidates became new case files (replay 2026-11-08, docs/plan.md § Still open).
  const caseCriteria = { none };
  known.forEach((k, j) => { if (k.kind === 'case') caseCriteria[k.id] = `\`known[${j}]\``; });
  return {
    [`fit${i}`]: {
      type: 'noul',
      instructions: `Does \`candidates[${i}]\` report an event or finding that does not fit the story "AI is a machine that does the work we ask"?`,
      criteria: {
        true: 'An AI system did something its operators did not ask for or expect, or a finding was published about a system\'s inner workings, self-description, identity or apparent experience',
        false: 'A product launch, benchmark, capability announcement, policy, opinion essay, funding news, or an incident caused by humans; the system did what it was asked',
      },
    },
    [`same${i}`]: {
      type: 'choice',
      instructions: `Which item reports the same event or finding as \`candidates[${i}]\`? ${SAME_EVENT}`,
      criteria,
    },
    [`case${i}`]: {
      type: 'choice',
      instructions: `Which published case file (a \`known\` item with kind "case") reports the same event or finding as \`candidates[${i}]\`? ${SAME_EVENT}`,
      criteria: caseCriteria,
    },
  };
}

// The state every request shares. All candidates stay in it, so "same as an earlier candidate" works across requests.
// When it is too large for one question to fit beside it, item texts shrink, then the oldest "seen" items drop.
export function triageState(toTriage, known, limits = JEV_LIMITS) {
  const candidates = toTriage.map((e) => ({ title: e.title, date: e.date, operator: e.operator, description: (e.description ?? '').slice(0, CANDIDATE_TEXT), primary_url: e.primary_url }));
  const build = (items, textCap) => ({ candidates, known: items.map((k) => ({ id: k.id, kind: k.kind, event: k.text.slice(0, textCap), ...(k.urls ? { urls: k.urls.slice(0, 2) } : {}) })) });
  // The last candidate's same-event question is the largest: it also lists every earlier candidate.
  const fits = (st, items) => est(st, limits) + est(triageQuestions(toTriage, items, toTriage.length - 1), limits) <= Math.min(limits.request, limits.question);
  let items = known;
  let st = build(items, Infinity);
  if (fits(st, items)) return { state: st, known: items };
  st = build(items, ITEM_TEXT);
  while (!fits(st, items) && items.some((k) => k.kind === 'seen')) {
    const oldest = items.findIndex((k) => k.kind === 'seen');
    items = items.filter((_, j) => j !== oldest);
    st = build(items, ITEM_TEXT);
  }
  if (fits(st, items)) return { state: st, known: items };
  // Splitting questions cannot shrink shared state. URL matching already ran locally.
  // Preserve all case and seed identities, including the separate case-only vote.
  for (const cap of [240, 160, 96]) {
    st = { candidates, known: items.map(({ id, kind, text }) => ({ id, kind, event: text.slice(0, cap) })) };
    if (fits(st, items)) return { state: st, known: items };
  }
  throw new RangeError('triage: shared state plus one question exceeds the Jev budget even after compaction');
}

// Groups candidate indexes so that state plus the group's questions stays under the request limit.
export function planRequests(toTriage, known, stateTokens, limits = JEV_LIMITS) {
  const groups = [];
  let group = [], size = stateTokens;
  toTriage.forEach((_, i) => {
    const q = est(triageQuestions(toTriage, known, i), limits);
    if (group.length && size + q > limits.request) { groups.push(group); group = []; size = stateTokens; }
    group.push(i); size += q;
  });
  if (group.length) groups.push(group);
  return groups;
}

// Returns { answers, errors }: answers[i] = { fit, same, case } for candidate i, or undefined when Jev failed on it.
// A failed request is split in half and retried, so one bad candidate fails alone instead of the whole stage.
export async function triage(toTriage, allKnown, { log = console.log, jevFn = jev, limits = JEV_LIMITS } = {}) {
  const { state, known } = triageState(toTriage, allKnown, limits);
  if (known.length < allKnown.length) log(`detect: triage state trimmed to ${known.length} of ${allKnown.length} known items`);
  const answers = [], errors = [];
  const ask = async (idx, context = { state, known }, retry = true) => {
    const { state, known } = context;
    const q = Object.assign({}, ...idx.map((i) => triageQuestions(toTriage, known, i)));
    try {
      const a = await jevFn('triage', state, q);
      for (const i of idx) answers[i] = { fit: a[`fit${i}`], same: a[`same${i}`], case: a[`case${i}`] };
    } catch (e) {
      if (isBillingStop(e)) throw e; // out of money: every later group would fail too; auto.mjs reports it
      // Only a request that is too long gets smaller by splitting; any other failure (auth, outage) fails the group.
      const tooLong = /max_tokens_exceeded|jev 413/.test(String(e.message ?? e));
      if (tooLong && idx.length > 1) {
        const half = Math.ceil(idx.length / 2);
        await ask(idx.slice(0, half), context);
        await ask(idx.slice(half), context);
      } else if (tooLong && retry) {
        // An estimate can still miss a provider limit. Retry once with a smaller state.
        const question = Math.floor(est(state, limits) * 0.90 + est(q, limits));
        let smaller;
        try {
          smaller = triageState(toTriage, known, { ...limits, question });
        } catch (err) {
          if (!(err instanceof RangeError)) throw err;
        }
        if (smaller && est(smaller.state, limits) < est(state, limits)) return ask(idx, smaller, false);
        const msg = `triage of "${toTriage[idx[0]].title}": Jev size limit, no smaller state fits`;
        errors.push(msg);
        log(`detect: ${msg}`);
      } else {
        const msg = `triage of ${idx.length === 1 ? `"${toTriage[idx[0]].title}"` : `${idx.length} candidates`}: ${String(e.message ?? e).slice(0, 200)}`;
        errors.push(msg);
        log(`detect: ${msg}`);
      }
    }
  };
  const groups = planRequests(toTriage, known, est(state, limits), limits);
  if (groups.length > 1) log(`detect: triage of ${toTriage.length} candidates in ${groups.length} Jev requests`);
  for (const g of groups) await ask(g);
  return { answers, errors };
}

// Returns { candidates, processor, runId }. Each candidate carries route, reason and, for new events, a seed.
// fromFile: reuse the events of an earlier detect run (pipeline/runs/_detect/*.json) instead of paying for a new task.
// lookbackDays: window length; auto.mjs passes the days since the last detect run, so a twice-daily run searches hours, not weeks.
export async function detect({ processor, write = false, fromFile, lookbackDays, log = console.log } = {}) {
  const config = loadConfig();
  lookbackDays ??= config.lookbackDays;
  const since = sinceDate(lookbackDays);
  processor ??= config.detectProcessor ?? 'base';
  const state = loadCandidates();
  const cases = loadCases().filter((c) => c.status !== 'withdrawn');
  const seeds = loadSeeds();

  const redirects = loadRedirects();
  const known = knownItems(cases, seeds, state.candidates, redirects);
  const seenUrls = new Map();
  // A no-fit candidate's URL stays open: one document (a system card) holds several findings, and the
  // same-event judgment below still catches a repeat of the finding that did not fit.
  for (const c of state.candidates) if (c.route !== 'no-fit') seenUrls.set(urlKey(c.url), `earlier candidate "${c.title}" (${c.route})`);
  for (const s of seeds) for (const u of s.hintUrls ?? []) if (!seenUrls.has(urlKey(u))) seenUrls.set(urlKey(u), `seed ${s.slug}`);
  for (const c of cases) for (const s of c.event.primarySources) if (!seenUrls.has(urlKey(s.url))) seenUrls.set(urlKey(s.url), `case file ${c.slug}`);

  let r;
  if (fromFile) {
    r = JSON.parse(await readFile(fromFile, 'utf8'));
    r.content = { events: r.events };
    log(`detect: reused ${r.events.length} events from ${fromFile}`);
  } else {
    log(`detect: parallel.ai tasks (${processor}), since ${since} …`);
    const t0 = Date.now();
    const promptKnown = [...cases.map((c) => c.title), ...seeds.map((s) => s.event.split('. ')[0].slice(0, 120))];
    const runs = await Promise.all([
      parallelTask('detect', { input: detectInput(config, promptKnown, since), schema: DETECT_SCHEMA, processor }),
      parallelTask('detect', { input: findingsInput(config, promptKnown, since), schema: DETECT_SCHEMA, processor }),
      cases.length ? parallelTask('detect', { input: developmentsInput(cases, since), schema: DEVELOPMENTS_SCHEMA, processor }) : { runId: '', content: { events: [] }, basis: [] },
    ]);
    r = { runId: runs.map((x) => x.runId).join(','), content: { events: runs.flatMap((x) => x.content.events ?? []) }, basis: runs.flatMap((x) => x.basis) };
    log(`detect: ${runs.map((x) => (x.content.events ?? []).length).join(' + ')} events (events, findings, developments) in ${Math.round((Date.now() - t0) / 1000)}s`);
    await mkdir(path.join(root, 'pipeline', 'runs', '_detect'), { recursive: true });
    await writeFile(path.join(root, 'pipeline', 'runs', '_detect', `${new Date().toISOString().slice(0, 19).replace(/:/g, '')}-${processor}.json`), JSON.stringify({ runId: r.runId, events: r.content.events ?? [], basis: r.basis }, null, 2));
  }
  const events = (r.content.events ?? []).filter((e) => e.title && e.primary_url);

  const firstSeen = new Date().toISOString().slice(0, 10);
  const base = (e) => ({ url: e.primary_url, title: e.title, firstSeen, date: e.date, operator: e.operator, description: e.description, hintUrls: e.hint_urls ?? [] });
  const out = [];
  const toTriage = [];
  for (const e of events) {
    const hit = seenUrls.get(urlKey(e.primary_url));
    if (hit) out.push({ ...base(e), route: 'duplicate', reason: `URL already seen: ${hit}` });
    else if (toTriage.some((t) => urlKey(t.primary_url) === urlKey(e.primary_url) && t.title.toLowerCase() === e.title.toLowerCase())) out.push({ ...base(e), route: 'duplicate', reason: 'repeated in this batch' });
    else toTriage.push(e);
  }

  // Triage: Jev judges every candidate (rule (b) as a probability; same event as a choice over known items and
  // earlier candidates in this run). triage() splits the questions over as many requests as the context limits need.
  const triageErrors = [];
  if (toTriage.length) {
    const { answers, errors } = await triage(toTriage, known, { log });
    triageErrors.push(...errors);
    toTriage.forEach((e, i) => {
      const a = answers[i];
      if (!a) return; // Jev failed on this candidate alone; it is not recorded, so a later run can judge it again.
      const fit = a.fit.noul;
      // A case file found by the case-only question wins; else the question over every known item.
      const inCases = sameMatch(a.case, known, toTriage);
      const match = inCases?.kind === 'case' ? inCases : sameMatch(a.same, known, toTriage);
      const named = match?.kind === 'case' ? null : nameMatch(e, cases, redirects);
      const c = { ...base(e), jev: { fit: Number(fit.toFixed(2)), same: match ? Number(match.p.toFixed(2)) : null } };
      // A follow-up on a case file is an update even when it is not itself unexpected behaviour (a paused training run).
      if (match?.kind === 'case') out.push({ ...c, route: 'update', case: match.slug, reason: `same event as case file ${match.slug} (p=${c.jev.same})` });
      else if (named) out.push({ ...c, route: 'update', case: named.slug, reason: `name "${shortName(e.short_name || e.title)}" contains case file ${named.slug}` });
      else if (fit < FIT) out.push({ ...c, route: 'no-fit', reason: `rule (b) p=${fit.toFixed(2)} < ${FIT}` });
      else if (match) out.push({ ...c, route: 'duplicate', reason: `same event as ${match.kind === 'seed' ? `seed ${match.slug}` : match.kind === 'batch' ? `"${match.text}" in this batch` : `earlier candidate "${match.text.split('. ')[0]}"`} (p=${c.jev.same})` });
      else out.push({ ...c, route: 'new', reason: `rule (b) p=${fit.toFixed(2)}, no known match`, _event: e });
    });
  }

  for (const c of out.filter((x) => x.route === 'new')) {
    const e = c._event; delete c._event;
    c.seed = slugFor(e);
    c.status = 'pending';
    const seed = { slug: c.seed, event: `${e.description} (${e.operator}, ${e.date}.)`, hintUrls: [...new Set([e.primary_url, ...(e.hint_urls ?? [])])] };
    if (write) writeSeed(seed); else c._seedPreview = seed;
  }
  if (write) {
    // A URL already in candidates.json is not recorded twice; overlapping windows return the same events again.
    const inState = new Set(state.candidates.map((c) => urlKey(c.url)));
    state.candidates.push(...out.filter((c) => !inState.has(urlKey(c.url))).map(({ _seedPreview, ...c }) => c));
    saveCandidates(state);
  }
  return { candidates: out, triageErrors, processor, runId: r.runId, since, estimate: fromFile ? 0 : SEARCHES * PRICES.parallelTask[processor] };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const processor = args.includes('--processor') ? args[args.indexOf('--processor') + 1] : undefined;
  const { ledgerTotal } = await import('./lib.mjs');
  const fromFile = args.includes('--from') ? args[args.indexOf('--from') + 1] : undefined;
  const res = await detect({ processor, fromFile, write: args.includes('--write') });
  for (const c of res.candidates) console.log(`- [${c.route}] ${c.date} ${c.title}\n    ${c.url}\n    ${c.reason}${c.seed ? `\n    seed: ${c.seed}` : ''}`);
  console.log(`cost: $${ledgerTotal().total}`, JSON.stringify(ledgerTotal().byProvider));
}
