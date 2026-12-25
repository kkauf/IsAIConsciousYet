// Scheduled run: cap check → detect + triage → run-case on queued seeds → (weekly) coverage + recheck → state → summary.
// Design: docs/pipeline.md. Runs twice a day in .github/workflows/pipeline.yml; by hand: pipeline/run.sh auto.mjs …
// Usage: node pipeline/auto.mjs [--summary summary.md] [--actionable actionable.txt] [--new-urls new-urls.txt] [--dry-run] [--detect-from <file>] [--weekly]
// --update <slug> --source "<url> [url]" updates that one published case file now, with these sources, and does nothing else:
// no detect, no new cases, no weekly steps, no cooldown. For news that breaks between two scheduled runs.
// --weekly runs press coverage and the quote re-check even if their last run was less than weeklyStepsEveryDays ago.
// --actionable gets one line per thing a person has to act on (errors, spend cap, provider billing stop); empty file = nothing to do.
// --dry-run stops after detect + triage and writes no seeds and no state (the summary is still written).
// --detect-from reuses the events of an earlier detect run (pipeline/runs/_detect/*.json), no detect charge.
//
// Logs are public in Actions: print titles, slugs, URLs and reasons, never keys or page text.

import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ledgerTotal, PRICES, isBillingStop, billingStops, noteBillingStop } from './lib.mjs';
import { detect, SEARCHES, nameMatch, slugBase } from './detect.mjs';
import { recheck, caseFiles, recheckUrls } from './recheck.mjs';
import { coverage } from './coverage.mjs';
import { precheck } from './precheck.mjs';
import { writeSearchTitle } from './search-title.mjs';
import { root, loadConfig, loadSpend, saveSpend, monthToDate, addSpend, capCheck, monthlyCap, loadCandidates, saveCandidates, monthKey, loadSchedule, saveSchedule, loadCases, loadRedirects } from './state.mjs';

const SITE_URL = 'https://isaiconsciousyet.com'; // same as src/lib/cases/load.ts

const args = process.argv.slice(2);
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const dryRun = args.includes('--dry-run');
const summaryPath = opt('--summary');
const actionablePath = opt('--actionable');
const newUrlsPath = opt('--new-urls');
const detectFrom = opt('--detect-from');
const forceWeekly = args.includes('--weekly');
const only = opt('--update') || null; // an empty workflow input means a normal run
const onlySources = (opt('--source') ?? '').split(/\s+/).filter(Boolean);
if (!only && onlySources.length) throw new Error('--source needs --update with the slug of a published case file');
if (only && (!/^[a-z0-9-]+$/.test(only) || !existsSync(path.join(root, 'content', 'cases', `${only}.json`)))) throw new Error('--update: no published case file with that slug');
if (only && (!onlySources.length || !onlySources.every((u) => /^https:\/\/\S+$/.test(u)))) throw new Error('--update needs --source with one or more https URLs');
const log = (...m) => console.log(new Date().toISOString().slice(11, 19), ...m);

const config = loadConfig();
const spend = loadSpend();
const month = monthKey();
const spentBefore = monthToDate(spend, month);
let childCost = 0; // run-case children; in-process calls are in lib's ledger
const runCost = () => ledgerTotal().total + childCost;
const cap = (step, estimate) => capCheck({ config, spentBefore, spentThisRun: runCost(), estimate, step });

const out = { capStops: [], billingStops: [], errors: [], detected: [], rerouted: [], prechecked: [], published: [], mentions: [], parked: [], updated: [], searchTitles: [], recheck: null, coverage: null, processor: null };
const today = new Date().toISOString().slice(0, 10);
const daysSince = (d) => (Date.parse(today) - Date.parse(d)) / 864e5;
// A parked event is retried on a schedule (parkedRetryDays, days after its last run): new events are often parked
// only because nobody has commented yet, and comment arrives within days, not weeks.
const retryDays = config.parkedRetryDays ?? [21];
const retryDue = (c) => c.status === 'parked' && (c.retries ?? 0) < retryDays.length && c.lastRun && daysSince(c.lastRun) >= retryDays[c.retries ?? 0];
// Detect searches from the last detect run (less a day of overlap) instead of a fixed window; the first run, or one after
// a long gap, uses lookbackDays. The weekly steps (press coverage, quote re-check) cost the same however often they run.
const schedule = loadSchedule();
const hoursSince = (iso) => (Date.now() - Date.parse(iso)) / 36e5;
const lookbackDays = schedule.lastDetect
  ? Math.min(config.lookbackDays, Math.max(2, Math.ceil(hoursSince(schedule.lastDetect) / 24) + (config.detectOverlapDays ?? 1)))
  : config.lookbackDays;
const weeklyDue = (key) => !only && (forceWeekly || !schedule[key] || hoursSince(schedule[key]) >= (config.weeklyStepsEveryDays ?? 7) * 24 - 2);
const runStarted = new Date().toISOString();

// A provider that is out of money (lib.mjs BillingStop: Gemini spend cap, Parallel or Jev credit) is not called again
// this run, and every step that needs it is skipped with one "Billing:" line under "needs action".
const addBilling = (line) => { if (!out.billingStops.includes(line)) { out.billingStops.push(line); log(line); } };
const billingBlock = (providers) => billingStops().find((b) => providers.includes(b.provider));
const CASE_PROVIDERS = ['parallel', 'gemini', 'openrouter', 'jev'];
// Providers that answered normally this run: a run-case without a billing stop reached all three.
const answered = new Set();
const fail = (step, e, skipped) => {
  if (isBillingStop(e)) addBilling(`${e.message}; ${skipped}`);
  else out.errors.push(`${step}: ${String(e.message ?? e).slice(0, 300)}`);
};

// ── 1 detect + triage ────────────────────────────────────────────────────────
const processor = config.detectProcessor ?? 'base';
const detectStop = !only && cap('detect', (detectFrom ? 0 : SEARCHES * (PRICES.parallelTask[processor] ?? 0.1)) + config.worstCaseUsd.detectTriage);
if (detectStop) { out.capStops.push(detectStop); log(detectStop); }
else if (!only) {
  try {
    const d = await detect({ processor, write: !dryRun, fromFile: detectFrom, lookbackDays, log });
    out.detected = d.candidates;
    out.processor = d.processor;
    out.since = d.since;
    for (const m of d.triageErrors ?? []) out.errors.push(`detect: ${m}`);
    if (!dryRun && !detectFrom && !d.triageErrors?.length) schedule.lastDetect = runStarted;
    for (const c of d.candidates) log(`  [${c.route}] ${c.title} (${c.reason})`);
  } catch (e) { fail('detect', e, 'detect not run, no new events found'); log('detect failed:', String(e.message ?? e).slice(0, 300)); }
}

// ── 2 research + gates on queued seeds (oldest first) ────────────────────────
function runCase(seedFile, extra = []) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(root, 'pipeline', 'run-case.mjs'), seedFile, '--processor', config.researchProcessor ?? 'pro', ...extra], { cwd: root, stdio: 'inherit', env: process.env });
    child.on('close', (code) => resolve(code));
    child.on('error', () => resolve(-1));
  });
}

if (!dryRun && !only) {
  const state = loadCandidates();
  const queue = [
    ...state.candidates.filter((c) => c.route === 'new' && c.status === 'pending'),
    ...state.candidates.filter((c) => c.route === 'new' && retryDue(c)),
  ];
  // Pre-checked-out seeds do not use up one of the run's maxNewCasesPerRun research slots.
  let researched = 0;
  const cases = loadCases().filter((k) => k.status !== 'withdrawn');
  const redirects = loadRedirects();
  for (const c of queue) {
    if (researched >= config.maxNewCasesPerRun) break;
    // Same event as a case file published since this seed was queued, or a seed whose slug was merged away:
    // the seed's source becomes an update of that case file instead of a second case file (detect.mjs nameMatch).
    const named = redirects[c.seed] ? { slug: redirects[c.seed] } : nameMatch({ short_name: slugBase(c.seed), title: c.title, operator: c.operator }, cases, redirects);
    if (named && named.slug !== c.seed) {
      Object.assign(c, { route: 'update', case: named.slug, reason: `${c.reason}; rerouted to case file ${named.slug} before research` });
      delete c.status; delete c.retries;
      out.rerouted.push({ slug: c.seed, title: c.title, case: named.slug });
      log(`reroute ${c.seed} → update of ${named.slug}`);
      saveCandidates(state); continue;
    }
    const blocked = billingBlock(CASE_PROVIDERS);
    if (blocked) { addBilling(`${blocked.message}; case ${c.seed} not researched`); break; }
    const seedFile = path.join('pipeline', 'seeds', `${c.seed}.json`);
    // Pre-check (precheck.mjs): one Jev call on the seed text before research is paid for. Once per candidate.
    // A Jev error other than billing lets the case run, so a pre-check outage never blocks research.
    if (!c.precheck && existsSync(path.join(root, seedFile))) {
      try {
        const pc = await precheck(JSON.parse(readFileSync(path.join(root, seedFile), 'utf8')), c);
        c.precheck = { p: pc.p, date: today };
        if (!pc.pass) {
          c.status = 'prechecked-out'; c.precheck.reason = pc.reason;
          out.prechecked.push({ slug: c.seed, title: c.title, reason: pc.reason });
          log(`skip ${c.seed}: ${pc.reason}`);
          saveCandidates(state); continue;
        }
      } catch (e) {
        if (isBillingStop(e)) { addBilling(`${e.message}; case ${c.seed} not researched`); break; }
        log(`pre-check ${c.seed} failed, researching anyway: ${String(e.message ?? e).slice(0, 200)}`);
      }
    }
    if (c.status === 'parked') { c.retries = (c.retries ?? 0) + 1; log(`retry ${c.retries} of parked ${c.seed} (parked ${c.lastRun})`); }
    const stop = cap(`research for ${c.seed}`, config.worstCaseUsd.case);
    if (stop) { out.capStops.push(stop); log(stop); break; }
    researched += 1;
    const target = path.join(root, 'content', 'cases', `${c.seed}.json`);
    const existed = existsSync(target);
    const started = new Date().toISOString();
    log(`run-case: ${c.seed} …`);
    const code = existsSync(path.join(root, seedFile)) ? await runCase(seedFile) : 'no seed file';
    const runDir = path.join(root, 'pipeline', 'runs', c.seed);
    const report = existsSync(path.join(runDir, 'report.json')) ? JSON.parse(readFileSync(path.join(runDir, 'report.json'), 'utf8')) : null;
    const fresh = report && report.startedAt >= started;
    // A run that crashed before its report is charged at the worst case, so the cap errs on the safe side.
    childCost += fresh ? report.cost.total : config.worstCaseUsd.case;
    if (fresh && report.billingStop) {
      // Not the case's fault: it stays queued (a parked retry keeps its turn) and runs once the account is topped up.
      noteBillingStop(report.billingStop.provider, report.billingStop.detail);
      if (c.status === 'parked') c.retries -= 1;
      addBilling(`${report.billingStop.message}; case ${c.seed} not researched`);
      saveCandidates(state);
      break;
    }
    if (fresh) CASE_PROVIDERS.forEach((p) => answered.add(p));
    // Claude API key rejected or plan credits used up: the case ran on OpenRouter (paid), so it is reported, not blocked.
    if (fresh && report.claudeFallback) { noteBillingStop('anthropic', report.claudeFallback.detail); addBilling(`${report.claudeFallback.message}; case ${c.seed} ran on OpenRouter`); }
    else if (fresh && report.cost?.ledger?.some((l) => l.provider === 'anthropic')) answered.add('anthropic');
    c.lastRun = started.slice(0, 10);
    if (code !== 0 || !fresh) {
      c.status = 'error'; // not retried automatically; set back to "pending" in candidates.json to retry
      out.errors.push(`run-case ${c.seed}: exit ${code}${fresh ? '' : ', no report'}`);
      saveCandidates(state);
      continue;
    }
    const cf = existsSync(path.join(runDir, 'case-file.json')) ? JSON.parse(readFileSync(path.join(runDir, 'case-file.json'), 'utf8')) : null;
    if (report.parkReasons.length || !cf) {
      c.status = 'parked'; c.parkReasons = report.parkReasons;
      out.parked.push({ slug: c.seed, title: cf?.title ?? c.title, reasons: report.parkReasons, cost: report.cost.total });
    } else if (existed) {
      c.status = 'exists';
      out.errors.push(`run-case ${c.seed}: content/cases/${c.seed}.json already existed and was not overwritten`);
    } else {
      c.status = cf.tier === 'mention' ? 'mention' : 'published';
      const entry = { slug: c.seed, title: cf.title, url: `${SITE_URL}/cases/${c.seed}`, readings: cf.readings.length, cost: report.cost.total, missing: cf.missingCriterion };
      (cf.tier === 'mention' ? out.mentions : out.published).push(entry);
    }
    saveCandidates(state);
  }
  out.queueLeft = loadCandidates().candidates.filter((c) => c.route === 'new' && c.status === 'pending').length;
}

// ── 2b updates to existing case files: rerun the case with the new source as a hint ──
// run-case carries every verified reading and primary source forward and never downgrades the file,
// so an update can only add. The update line on the page is written by code, not by a model.
function readJsonIf(f) { return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; }
if (!dryRun) {
  const state = loadCandidates();
  if (only) {
    const open = new Set(state.candidates.filter((c) => c.route === 'update' && c.case === only && !c.status).map((c) => c.url));
    for (const url of onlySources.filter((u) => !open.has(u))) state.candidates.push({ url, title: `Requested update of ${only}`, firstSeen: today, route: 'update', case: only, reason: 'requested by hand (--update)' });
    saveCandidates(state);
  }
  const byCase = new Map();
  for (const c of state.candidates.filter((c) => c.route === 'update' && !c.status)) byCase.set(c.case, [...(byCase.get(c.case) ?? []), c]);
  // A case file is updated at most once per updateCooldownDays. New sources wait and join the next update as one batch.
  // Before this rule one case was updated 15 times in October 2026 ($5.94 of $24.84), one press article at a time.
  const cooldown = config.updateCooldownDays ?? 0;
  const lastUpdate = (slug) => state.candidates.filter((c) => c.route === 'update' && c.case === slug && c.status && c.lastRun).map((c) => c.lastRun).sort().at(-1);
  const due = [...byCase].filter(([slug]) => { if (only) return slug === only; const d = lastUpdate(slug); return !d || daysSince(d) >= cooldown; });
  if (!only) for (const [slug, cands] of byCase) if (!due.some(([s]) => s === slug)) log(`update of ${slug} waits: last update ${lastUpdate(slug)}, cooldown ${cooldown} days (${cands.length} source(s) queued)`);
  for (const [slug, cands] of due.slice(0, config.maxUpdatesPerRun ?? 1)) {
    const blocked = billingBlock(CASE_PROVIDERS);
    if (blocked) { addBilling(`${blocked.message}; update of ${slug} not run`); break; }
    const stop = cap(`update of ${slug}`, config.worstCaseUsd.case);
    if (stop) { out.capStops.push(stop); log(stop); break; }
    const seedFile = path.join(root, 'pipeline', 'seeds', `${slug}.json`);
    const target = path.join(root, 'content', 'cases', `${slug}.json`);
    const before = readJsonIf(target);
    const seed = readJsonIf(seedFile);
    if (!seed || !before) { for (const c of cands) c.status = 'error'; out.errors.push(`update ${slug}: no seed or case file`); saveCandidates(state); continue; }
    seed.hintUrls = [...new Set([...(seed.hintUrls ?? []), ...cands.map((c) => c.url)])];
    writeFileSync(seedFile, JSON.stringify(seed, null, 2) + '\n');
    const started = new Date().toISOString();
    log(`update: ${slug} ← ${cands.length} new source(s) …`);
    const code = await runCase(path.relative(root, seedFile), ['--force']);
    const report = readJsonIf(path.join(root, 'pipeline', 'runs', slug, 'report.json'));
    const fresh = report && report.startedAt >= started;
    childCost += fresh ? report.cost.total : config.worstCaseUsd.case;
    if (fresh && report.billingStop) {
      // The rerun stopped before it could write; the sources stay queued for the next update.
      noteBillingStop(report.billingStop.provider, report.billingStop.detail);
      addBilling(`${report.billingStop.message}; update of ${slug} not run`);
      break;
    }
    for (const c of cands) c.lastRun = today;
    if (code !== 0 || !fresh) {
      for (const c of cands) c.status = 'error';
      out.errors.push(`update ${slug}: exit ${code}${fresh ? '' : ', no report'}`);
      saveCandidates(state); continue;
    }
    const after = report.overwrote ? readJsonIf(target) : null;
    const urls = (f) => new Set([...f.readings.map((r) => r.url), ...f.event.primarySources.map((s) => s.url)]);
    const newR = after ? after.readings.filter((r) => !before.readings.some((b) => b.partyName === r.partyName)) : [];
    const newS = after ? after.event.primarySources.filter((s) => !urls(before).has(s.url)) : [];
    const added = { readings: newR.length, sources: newS.length };
    if (after && (added.readings || added.sources)) {
      const parts = [added.readings && `${added.readings} new reading${added.readings > 1 ? 's' : ''}`, added.sources && `${added.sources} new first-hand source${added.sources > 1 ? 's' : ''}`].filter(Boolean);
      // The line links what was added: the first new first-hand source, else the first new reading.
      after.updates = [...(after.updates ?? []), { date: today, change: `Checked again after new reports; added ${parts.join(' and ')}.`, sourceUrl: (newS[0] ?? newR[0]).url }];
      writeFileSync(target, JSON.stringify(after, null, 2) + '\n');
      for (const c of cands) c.status = 'applied';
      out.updated.push({ slug, title: after.title, url: `${SITE_URL}/cases/${slug}`, change: parts.join(', '), cost: report.cost.total });
    } else {
      // Nothing new passed the checks: the published file is restored byte for byte.
      if (report.overwrote) writeFileSync(target, JSON.stringify(before, null, 2) + '\n');
      for (const c of cands) c.status = 'no-change';
      out.updated.push({ slug, title: before.title, url: null, change: report.parkReasons.length ? `rerun parked (${report.parkReasons.join('; ')}), file kept` : 'nothing new passed the checks, file kept', cost: report.cost.total });
    }
    saveCandidates(state);
  }
}

// ── 2b' search titles (pipeline/search-title.mjs): every published case file that has none, new ones included ──
// schedule.noSearchTitle: slug → date, for a case whose two tries both failed. It keeps its headline and is not asked
// again; delete the entry to try once more. With --update, only a file that this run changed gets one.
if (!dryRun) {
  const noTitle = (schedule.noSearchTitle ??= {});
  const changed = (slug) => out.updated.some((u) => u.slug === slug && u.url);
  const missing = caseFiles().map((file) => ({ file, c: JSON.parse(readFileSync(file, 'utf8')) })).filter(({ c }) => c.status === 'published' && !c.searchTitle && !noTitle[c.slug] && (!only || changed(c.slug)));
  for (const { file, c } of missing) {
    const stop = cap('search titles', config.worstCaseUsd.searchTitle);
    if (stop) { out.capStops.push(stop); break; }
    try {
      const searchTitle = await writeSearchTitle(c, { log });
      out.searchTitles.push({ slug: c.slug, searchTitle });
      log(`search title: ${c.slug} → ${searchTitle ?? '(none passed the checks, headline kept)'}`);
      if (searchTitle) { const { slug, title, ...rest } = c; writeFileSync(file, JSON.stringify({ slug, title, searchTitle, ...rest }, null, 2) + '\n'); }
      else noTitle[c.slug] = today;
    } catch (e) { fail(`search title ${c.slug}`, e, 'search titles not written'); if (isBillingStop(e)) break; }
  }
  // Claude key rejected or credits used up in this step: the titles ran on OpenRouter (paid), so it is reported, not blocked.
  const claudeStop = billingBlock(['anthropic']);
  if (claudeStop && out.searchTitles.length) addBilling(`${claudeStop.message}; search titles ran on OpenRouter`);
}

// ── 2c press coverage for /timeline (pipeline/coverage.mjs), weekly ──────────
if (!dryRun && weeklyDue('lastCoverage')) {
  const stop = cap('coverage', config.coverage.worstCaseUsd);
  const blocked = billingBlock(['parallel', 'jev']);
  if (stop) { out.capStops.push(stop); log(stop); }
  else if (blocked) addBilling(`${blocked.message}; press coverage not run`);
  else {
    try {
      out.coverage = await coverage({ log });
      out.errors.push(...out.coverage.errors.map((e) => `coverage: ${e}`));
      schedule.lastCoverage = runStarted;
    } catch (e) { fail('coverage', e, 'press coverage not run'); }
  }
}

// ── 3 weekly re-check of every live quote ────────────────────────────────────
if (!dryRun && weeklyDue('lastRecheck')) {
  const files = caseFiles();
  const n = recheckUrls(files).length;
  const stop = cap('recheck', n * config.worstCaseUsd.recheckPerUrl + 0.005);
  const blocked = billingBlock(['parallel']);
  if (stop) { out.capStops.push(stop); log(stop); }
  else if (blocked) addBilling(`${blocked.message}; weekly quote re-check not run`);
  else {
    try { out.recheck = await recheck({ files, write: true, log }); schedule.lastRecheck = runStarted; } catch (e) { fail('recheck', e, 'weekly quote re-check not run'); }
  }
}

// ── 4 state ──────────────────────────────────────────────────────────────────
// A billing stop opens an issue only once it has lasted about a day (two scheduled runs), then at most weekly.
// The case it blocked stays queued and runs again each run, so a stop that clears by itself (a provider
// hiccup, Google's spend cap resetting on the 1st) mails nobody. schedule.billing: provider → { since, lastSeen, alerted }.
const billingState = (schedule.billing ??= {});
for (const p of answered) if (!billingStops().some((b) => b.provider === p)) delete billingState[p];
const billingAlerts = [];
for (const b of billingStops()) {
  // A stop last seen more than two days ago is a new stop (the provider may not have been called in between).
  const prev = billingState[b.provider];
  const st = billingState[b.provider] = prev && hoursSince(prev.lastSeen ?? prev.since) < 48 ? prev : { since: runStarted };
  st.lastSeen = runStarted;
  const named = out.billingStops.filter((l) => l.startsWith(b.message));
  const lines = named.length ? named : [b.message]; // a stop no step reported still raises its alert
  const said = b.detail ? ` (provider said ${b.detail})` : '';
  if (hoursSince(st.since) >= 22 && (!st.alerted || hoursSince(st.alerted) >= 7 * 24 - 2)) {
    billingAlerts.push(...lines.map((l) => `${l}; stopped since ${st.since.slice(0, 16).replace('T', ' ')} UTC${said}`));
    if (!dryRun) st.alerted = runStarted;
  } else out.billingWaiting = `first seen ${st.since.slice(0, 16).replace('T', ' ')} UTC; queued work retries every run, ${st.alerted ? `issue opened ${st.alerted.slice(0, 10)}, repeated weekly` : 'an issue opens if it lasts a day'}${said}`;
}
const cost = Number(runCost().toFixed(4));
if (!dryRun) {
  addSpend(spend, cost, month);
  spend.months[month].runs += 1;
  saveSpend(spend);
  saveSchedule(schedule);
}
const mtd = Number((spentBefore + cost).toFixed(4));
const retitled = out.searchTitles.filter((t) => t.searchTitle).map((t) => ({ url: `${SITE_URL}/cases/${t.slug}` }));
const newUrls = [...new Set([...out.published, ...out.mentions, ...out.updated, ...retitled].map((p) => p.url).filter(Boolean))];
if (out.coverage?.added.length) newUrls.push(`${SITE_URL}/timeline`);
if (newUrlsPath) writeFileSync(newUrlsPath, newUrls.join('\n') + (newUrls.length ? '\n' : ''));

// ── 5 summary ────────────────────────────────────────────────────────────────
const md = [];
md.push(`# Pipeline run ${today}${dryRun ? ' (dry run)' : ''}`, '');
md.push(`Published ${out.published.length}, honorable mentions ${out.mentions.length}, parked ${out.parked.length}, skipped by pre-check ${out.prechecked.length}, updates found ${out.detected.filter((c) => c.route === 'update').length}, source changes ${out.recheck?.changed.length ?? 0}, errors ${out.errors.length}.`, '');
if (out.capStops.length) md.push('**Spend cap reached.** ' + out.capStops.join('; ') + '.', '');
if (out.billingStops.length) md.push('**Provider out of money.** ' + out.billingStops.join(' | ') + '.' + (out.billingWaiting ? ` Not yet an issue: ${out.billingWaiting}.` : ''), '');
const section = (title, lines) => { if (lines.length) md.push(`## ${title}`, '', ...lines, ''); };
section('Published', out.published.map((p) => `- [${p.title}](${p.url}) (${p.readings} readings, $${p.cost})`));
section('Honorable mentions', out.mentions.map((p) => `- [${p.title}](${p.url}): ${p.missing ?? ''} ($${p.cost})`));
section('Rerouted to an existing case file (no research paid)', out.rerouted.map((p) => `- \`${p.slug}\` ${p.title} → \`${p.case}\``));
section('Skipped by the pre-check (no research paid)', out.prechecked.map((p) => `- \`${p.slug}\` ${p.title}: ${p.reason}`));
section('Parked', out.parked.map((p) => `- \`${p.slug}\` ${p.title}: ${p.reasons.join('; ')} ($${p.cost})`));
section('Updates found', out.detected.filter((c) => c.route === 'update').map((c) => `- \`${c.case}\` ← [${c.title}](${c.url}), ${c.date}`));
section('Search titles', out.searchTitles.map((t) => `- \`${t.slug}\`: ${t.searchTitle ?? 'none passed the checks, headline kept'}`));
section('Updates applied', out.updated.map((u) => `- \`${u.slug}\` ${u.url ? `[${u.title}](${u.url})` : u.title}: ${u.change} ($${u.cost})`));
section(`Press coverage (${out.coverage?.added.length ?? 0} new articles for /timeline)`, (out.coverage?.added ?? []).map((a) => `- ${a.date} ${a.publication}: [${a.headline.replace(/[[\]]/g, '')}](${a.url})`));
section('Errors', out.errors.map((e) => `- ${e}`));
section('Warnings (no action needed)', (out.coverage?.warnings ?? []).map((w) => `- coverage: ${w}`));
if (out.detected.length) {
  md.push(`## Detected (${out.processor ?? 'no'} tasks, since ${out.since ?? '?'})`, '', '| Route | Date | Candidate | Reason |', '|---|---|---|---|');
  for (const c of out.detected) md.push(`| ${c.route} | ${c.date ?? ''} | [${c.title.replace(/\|/g, '/')}](${c.url})${c.seed ? ` → \`${c.seed}\`` : ''} | ${c.reason.replace(/\|/g, '/')} |`);
  md.push('');
} else if (only) md.push(`Only \`${only}\` was updated, by request. Detect, new cases and the weekly steps did not run.`, '');
else if (!out.capStops.some((s) => s.startsWith('detect'))) md.push('Detect found no candidates.', '');
if (out.queueLeft) md.push(`${out.queueLeft} new event(s) still queued for the next run (max ${config.maxNewCasesPerRun} per run).`, '');
if (!dryRun && !only && !out.recheck && !out.coverage) md.push(`Press coverage and quote re-check: weekly, last run ${schedule.lastRecheck?.slice(0, 10) ?? 'never'}.`, '');
if (out.recheck) {
  const r = out.recheck;
  section('Source changes', r.changed.map((x) => `- ${x.action} ${x.file} ${x.where}: ${x.url}`));
  md.push(`Re-check: ${r.checked} quotes checked, ${r.changed.length} changed, ${r.unreachable.length} page(s) unreachable (left unchanged).`, '');
}
md.push('## Spend', '', '| | USD |', '|---|---|', `| This run | ${cost.toFixed(4)} |`, `| Month to date (${month}, automated runs only) | ${mtd.toFixed(4)} |`, `| Monthly cap | ${monthlyCap(config, month)} |`, '');
md.push(`Cap status: ${out.capStops.length ? 'reached, steps skipped' : `ok, $${(monthlyCap(config, month) - mtd).toFixed(2)} left this month`}.`, '');
const summary = md.join('\n');
if (summaryPath) writeFileSync(summaryPath, summary);
// Konstantin is emailed only for runs that need him (pipeline.yml opens an issue assigned to him then).
const actionable = [...billingAlerts.map((b) => `- ${b}`), ...out.errors.map((e) => `- Error: ${e}`), ...out.capStops.map((s) => `- Spend cap: ${s}`)];
if (actionablePath) writeFileSync(actionablePath, actionable.join('\n') + (actionable.length ? '\n' : ''));
console.log('\n' + summary);
