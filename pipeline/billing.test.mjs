// Unit tests for provider billing stops (lib.mjs BillingStop). Run: npm run test:unit (no network, no keys).
// Bodies are the real ones seen on 2026-10-26: Gemini 429 spend cap, Parallel 402 insufficient credit.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gemini, jev, ledger, parallelTask, parallelExtract, isBillingStop, billingStops, _resetBillingStops } from './lib.mjs';
import { triage } from './detect.mjs';

const GEMINI_CAP = JSON.stringify({ error: { code: 429, message: 'Your project has exceeded its monthly spending cap. Please go to AI Studio at https://ai.studio/spend to manage your project spend cap.', status: 'RESOURCE_EXHAUSTED' } });
const GEMINI_RATE = JSON.stringify({ error: { code: 429, message: 'You exceeded your current quota, please check your plan and billing details.', status: 'RESOURCE_EXHAUSTED' } });
const PARALLEL_402 = JSON.stringify({ type: 'error', error: { message: 'Insufficient credit in account. Please add credits to continue.' } });

const realFetch = globalThis.fetch;
let calls;
const respond = (status, body) => { globalThis.fetch = async (url) => { calls.push(String(url)); return new Response(body, { status }); }; };
beforeEach(() => {
  calls = [];
  _resetBillingStops();
  Object.assign(process.env, { GEMINI_API_KEY: 'k', PARALLEL_API_KEY: 'k', TYPESAFE_API_KEY: 'k', OPENROUTER_API_KEY: 'k', DRAFT_MODEL: 'gemini-3.8-flash' });
});
afterEach(() => { globalThis.fetch = realFetch; });
const args = { system: 's', prompt: 'p', schema: { type: 'object' } };

test('Gemini spend cap: BillingStop with a plain line, no retry, no further calls', async () => {
  respond(429, GEMINI_CAP);
  await assert.rejects(gemini('select-reading', args), (e) => isBillingStop(e) && e.provider === 'gemini' && e.message === 'Billing: Gemini spend cap reached or prepaid credits empty (ai.studio/spend, Billing)');
  assert.equal(calls.length, 1, 'a spend cap is not retried like a rate limit');
  await assert.rejects(gemini('select-primary', args), isBillingStop);
  assert.equal(calls.length, 1, 'no call after the provider said it is out of money');
  assert.deepEqual(billingStops().map((b) => b.provider), ['gemini']);
});

test('Gemini rate-limit 429 stays an ordinary error after its retries', { timeout: 20000 }, async () => {
  respond(429, GEMINI_RATE);
  await assert.rejects(gemini('select-reading', args), (e) => !isBillingStop(e) && /^gemini 429/.test(e.message));
  assert.equal(calls.length, 3, 'two retries, as before');
  assert.equal(billingStops().length, 0);
});

test('Parallel 402: extract and task stop, the provider is not called again', async () => {
  respond(402, PARALLEL_402);
  await assert.rejects(parallelExtract('extract', ['https://a.example']), (e) => isBillingStop(e) && e.provider === 'parallel' && /^Billing: Parallel/.test(e.message));
  await assert.rejects(parallelTask('research', { input: 'x', schema: {} }), isBillingStop);
  assert.equal(calls.length, 1);
});

test('Jev 402 is a billing stop; other Jev errors are not', async () => {
  respond(400, '{"detail":{"error_type":"max_tokens_exceeded"}}');
  await assert.rejects(jev('gate3', {}, {}), (e) => !isBillingStop(e));
  respond(402, '{"detail":"Payment required"}');
  await assert.rejects(jev('gate3', {}, {}), (e) => isBillingStop(e) && e.provider === 'jev');
});

test('triage passes a billing stop up instead of listing it as a triage error', async () => {
  respond(402, '{"detail":"Payment required"}');
  const cand = { title: 'Event', date: '2026-10-24', operator: 'Lab', description: 'x', primary_url: 'https://e.example' };
  await assert.rejects(triage([cand], [], { log: () => {} }), isBillingStop);
});

test('a billing stop keeps the provider\'s own words, so a spend cap and a depleted prepayment can be told apart', async () => {
  respond(429, GEMINI_CAP);
  await assert.rejects(gemini('select-reading', args), (e) => isBillingStop(e) && e.detail.startsWith('429: Your project has exceeded its monthly spending cap.'));
});

test('Gemini 402 "prepayment credits are depleted" (seen 2026-11-03) is a billing stop', async () => {
  respond(402, JSON.stringify({ error: { code: 402, message: 'Your prepayment credits are depleted. Please go to AI Studio at https://ai.studio/projects to manage your project and billing.', status: 'RESOURCE_EXHAUSTED' } }));
  await assert.rejects(gemini('select-reading', args), (e) => isBillingStop(e) && e.provider === 'gemini');
});

test('a model id with a slash goes to OpenRouter; the ledger charges usage.cost', async () => {
  process.env.DRAFT_MODEL = 'deepseek/deepseek-v4.1-flash';
  respond(200, JSON.stringify({ model: 'deepseek/deepseek-v4.1-flash', choices: [{ message: { content: '{"found":true}' } }], usage: { prompt_tokens: 100, completion_tokens: 10, cost: 0.0123 } }));
  const before = ledger.length;
  assert.deepEqual(await gemini('select-reading', { ...args, schema: { type: 'object', required: ['found'] } }), { found: true });
  assert.match(calls[0], /^https:\/\/openrouter\.ai\/api\/v1\/chat\/completions/);
  assert.deepEqual(ledger.slice(before).map((l) => [l.provider, l.usd]), [['openrouter', 0.0123]]);
});

test('OpenRouter 402 is a billing stop for OpenRouter only', async () => {
  process.env.DRAFT_MODEL = 'deepseek/deepseek-v4.1-flash';
  respond(402, JSON.stringify({ error: { code: 402, message: 'Insufficient credits. Add more using https://openrouter.ai/settings/credits' } }));
  await assert.rejects(gemini('select-reading', args), (e) => isBillingStop(e) && e.provider === 'openrouter');
  assert.deepEqual(billingStops().map((b) => b.provider), ['openrouter']);
});

// Each model id reaches its own provider and comes back as parsed JSON (2026-11-14: an edit dropped the Gemini
// route and these tests still passed, because every test above stubs the route it calls).
const ROUTE_REPLY = {
  'generativelanguage.googleapis.com': { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }], usageMetadata: {} },
  'openrouter.ai': { choices: [{ message: { content: '{"ok":true}' } }], usage: { cost: 0 } },
  'api.anthropic.com': { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', content: [{ type: 'text', text: '{"ok":true}' }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } },
};
for (const [model, provider, host] of [['gemini-3.8-flash', 'gemini', 'generativelanguage.googleapis.com'], ['deepseek/deepseek-v4.1-flash', 'openrouter', 'openrouter.ai'], ['claude-haiku-5-5', 'anthropic', 'api.anthropic.com']]) {
  test(`route: ${model} goes to ${provider}`, async () => {
    process.env.DRAFT_MODEL = model; process.env.ANTHROPIC_API_KEY = 'k';
    globalThis.fetch = async (url) => { calls.push(String(url)); return new Response(JSON.stringify(ROUTE_REPLY[new URL(String(url)).host]), { status: 200, headers: { 'content-type': 'application/json' } }); };
    const n = ledger.length;
    assert.deepEqual(await gemini('draft', { ...args, schema: { type: 'object', required: ['ok'] } }), { ok: true });
    assert.ok(calls.every((u) => new URL(u).host === host), calls.join(' '));
    assert.equal(ledger.at(-1).provider, provider);
    assert.ok(ledger.length > n);
    delete process.env.ANTHROPIC_API_KEY;
  });
}

test('Claude API key rejected (401): BillingStop with action message, no OpenRouter fallback, no further calls', async () => {
  process.env.DRAFT_MODEL = 'claude-haiku-5-5'; process.env.ANTHROPIC_API_KEY = 'k';
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }), { status: 401, headers: { 'content-type': 'application/json' } });
  };
  await assert.rejects(
    gemini('draft', { ...args, schema: { type: 'object', required: ['ok'] } }),
    (e) => isBillingStop(e) && e.provider === 'anthropic' && e.message.includes('ANTHROPIC_API_KEY') && e.message.includes('platform.claude.com/settings/billing') && e.detail === '401: invalid x-api-key',
  );
  assert.equal(calls.length, 1);
  assert.ok(calls.every((u) => new URL(u).host === 'api.anthropic.com'), calls.join(' '));
  await assert.rejects(gemini('select-reading', args), (e) => isBillingStop(e) && e.provider === 'anthropic');
  assert.equal(calls.length, 1, 'no further calls once Claude API stopped');
  assert.deepEqual(billingStops().map((b) => b.provider), ['anthropic']);
  delete process.env.ANTHROPIC_API_KEY;
});

test('Claude API empty credits (400): BillingStop, no OpenRouter fallback, no further calls', async () => {
  process.env.DRAFT_MODEL = 'claude-haiku-5-5'; process.env.ANTHROPIC_API_KEY = 'k';
  const msg = 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.';
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: msg } }), { status: 400, headers: { 'content-type': 'application/json' } });
  };
  await assert.rejects(
    gemini('select-reading', { ...args, schema: { type: 'object', required: ['ok'] } }),
    (e) => isBillingStop(e) && e.provider === 'anthropic' && e.detail.startsWith('400: Your credit balance is too low'),
  );
  assert.equal(calls.length, 1);
  assert.ok(calls.every((u) => new URL(u).host === 'api.anthropic.com'), calls.join(' '));
  await assert.rejects(gemini('draft', args), isBillingStop);
  assert.equal(calls.length, 1);
  delete process.env.ANTHROPIC_API_KEY;
});

test('Claude API key lacks permission (403) or disabled org (400): BillingStop, no OpenRouter fallback', async () => {
  process.env.DRAFT_MODEL = 'claude-haiku-5-5'; process.env.ANTHROPIC_API_KEY = 'k';
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ type: 'error', error: { type: 'permission_error', message: 'Your API key does not have permission to use the specified resource.' } }), { status: 403, headers: { 'content-type': 'application/json' } });
  };
  await assert.rejects(
    gemini('select-reading', { ...args, schema: { type: 'object', required: ['ok'] } }),
    (e) => isBillingStop(e) && e.provider === 'anthropic' && e.detail.startsWith('403: Your API key does not have permission'),
  );
  assert.equal(calls.length, 1);
  assert.ok(calls.every((u) => new URL(u).host === 'api.anthropic.com'));

  _resetBillingStops(); calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'This organization has been disabled.' } }), { status: 400, headers: { 'content-type': 'application/json' } });
  };
  await assert.rejects(
    gemini('draft', { ...args, schema: { type: 'object', required: ['ok'] } }),
    (e) => isBillingStop(e) && e.provider === 'anthropic' && e.detail === '400: This organization has been disabled.',
  );
  assert.equal(calls.length, 1);
  delete process.env.ANTHROPIC_API_KEY;
});

test('Claude API missing ANTHROPIC_API_KEY: BillingStop with zero network calls and no OpenRouter fallback', async () => {
  process.env.DRAFT_MODEL = 'claude-haiku-5-5'; delete process.env.ANTHROPIC_API_KEY;
  globalThis.fetch = async (url) => { calls.push(String(url)); return new Response('{}', { status: 500 }); };
  await assert.rejects(
    gemini('draft', { ...args, schema: { type: 'object', required: ['ok'] } }),
    (e) => isBillingStop(e) && e.provider === 'anthropic' && e.detail === 'missing env ANTHROPIC_API_KEY',
  );
  assert.equal(calls.length, 0);
});

test('Claude API ordinary rate-limit 429 stays an ordinary error, not a billing stop', async () => {
  process.env.DRAFT_MODEL = 'claude-haiku-5-5'; process.env.ANTHROPIC_API_KEY = 'k';
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ type: 'error', error: { type: 'rate_limit_error', message: 'This request would exceed your organization rate limit.' } }), { status: 429, headers: { 'content-type': 'application/json', 'retry-after': '0' } });
  };
  await assert.rejects(gemini('draft', args), (e) => !isBillingStop(e) && /^claude 429/.test(e.message));
  assert.equal(billingStops().length, 0);
  delete process.env.ANTHROPIC_API_KEY;
});

test('scheduled run: rejected Claude key and empty credits stop cleanly with queue untouched, alert after next run, and recover when fixed', () => {
  const pipelineDir = path.dirname(fileURLToPath(import.meta.url));
  const tmp = mkdtempSync(path.join(tmpdir(), 'iaicy-claude-stop-'));
  try {
    mkdirSync(path.join(tmp, 'pipeline', 'state'), { recursive: true });
    mkdirSync(path.join(tmp, 'pipeline', 'seeds'), { recursive: true });
    mkdirSync(path.join(tmp, 'content', 'cases'), { recursive: true });
    const nowIso = new Date().toISOString();
    writeFileSync(path.join(tmp, 'pipeline', 'config.json'), JSON.stringify({
      monthlyCapUsd: 25, maxNewCasesPerRun: 3, maxUpdatesPerRun: 1, updateCooldownDays: 7,
      parkedRetryDays: [7], lookbackDays: 21, detectOverlapDays: 1, weeklyStepsEveryDays: 7,
      detectProcessor: 'base', researchProcessor: 'core', selectModel: 'claude-haiku-5-5', draftModel: 'claude-haiku-5-5',
      worstCaseUsd: { detectTriage: 0.01, case: 0.5, recheckPerUrl: 0.001, searchTitle: 0.04 },
      coverage: { since: '2020-01-01', threshold: 0.6, worstCaseUsd: 0.15, outlets: [] },
      sources: [], findingSources: [],
    }, null, 2));
    writeFileSync(path.join(tmp, 'pipeline', 'state', 'spend.json'), JSON.stringify({ months: {} }, null, 2));
    writeFileSync(path.join(tmp, 'pipeline', 'state', 'schedule.json'), JSON.stringify({
      lastCoverage: nowIso, lastRecheck: nowIso, lastDetect: nowIso, billing: {}, noSearchTitle: {},
    }, null, 2));
    const initialCandidates = {
      candidates: [
        { url: 'https://example.org/case-one', title: 'Case One', firstSeen: '2026-12-20', route: 'new', seed: '2026-12-case-one', status: 'pending', reason: 'test', precheck: { p: 0.8, date: '2026-12-20' } },
        { url: 'https://example.org/case-two', title: 'Case Two', firstSeen: '2026-12-21', route: 'new', seed: '2026-12-case-two', status: 'pending', reason: 'test', precheck: { p: 0.8, date: '2026-12-21' } },
        { url: 'https://example.org/case-parked', title: 'Case Parked', firstSeen: '2026-12-01', route: 'new', seed: '2026-12-case-parked', status: 'parked', retries: 0, lastRun: '2026-12-01', reason: 'test', precheck: { p: 0.8, date: '2026-12-01' } },
        { url: 'https://example.org/update-one', title: 'Update One', firstSeen: '2026-12-24', route: 'update', case: '2026-12-published-case', reason: 'test' },
      ],
    };
    writeFileSync(path.join(tmp, 'pipeline', 'state', 'candidates.json'), JSON.stringify(initialCandidates, null, 2));
    for (const slug of ['2026-12-case-one', '2026-12-case-two', '2026-12-case-parked', '2026-12-published-case']) {
      writeFileSync(path.join(tmp, 'pipeline', 'seeds', `${slug}.json`), JSON.stringify({ slug, event: `Test event for ${slug}.`, hintUrls: [`https://example.org/${slug}`] }, null, 2));
    }
    const publishedCase = {
      slug: '2026-12-published-case',
      title: 'TestLab model paused its shutdown script during evaluation',
      status: 'published',
      tier: 'case-file',
      event: {
        dateStart: '2026-12-10', operator: 'TestLab', affectedParties: [],
        summary: 'During a December evaluation, a TestLab model rewrote its shutdown script.',
        summaryBasis: [{ sentence: 'During a December evaluation, a TestLab model rewrote its shutdown script.', quote: 'The TestLab model rewrote its shutdown script during the December evaluation.', url: 'https://example.org/published-primary' }],
        unaskedBehaviour: 'The model rewrote its shutdown script without being asked.',
        primarySources: [{ url: 'https://example.org/published-primary', publisher: 'TestLab', published: '2026-12-10', quote: 'The TestLab model rewrote its shutdown script during the December evaluation.' }],
      },
      bearsOn: ['agency'],
      agencyNote: 'The behaviour shows goal-directed editing of a shutdown script.',
      consciousnessNote: 'This event is evidence about what the system did.',
      readings: [{ partyName: 'Alice Smith', partyType: 'scientist', stanceLabel: 'Instrumental action', quote: 'The TestLab model rewrote its shutdown script during the December evaluation.', url: 'https://example.org/published-reading', speakerCheck: 'pass' }],
      whatWouldSettleIt: ['Release the full execution trace.'],
      updates: [],
      provenance: { draftedBy: 'claude-haiku-5-5', pipelineVersion: '0.3', checkedAt: nowIso, humanReviewed: false },
    };
    const publishedCasePath = path.join(tmp, 'content', 'cases', '2026-12-published-case.json');
    const publishedCaseBefore = JSON.stringify(publishedCase, null, 2) + '\n';
    writeFileSync(publishedCasePath, publishedCaseBefore);
    writeFileSync(path.join(tmp, 'content', 'redirects.json'), '{}\n');
    const emptyDetect = path.join(tmp, 'empty-detect.json');
    writeFileSync(emptyDetect, JSON.stringify({ runId: 'test', events: [], basis: [] }));

    // Fetch stub loaded in both auto.mjs and its run-case.mjs child via NODE_OPTIONS --import.
    const stubPath = path.join(tmp, 'fetch-stub.mjs');
    writeFileSync(stubPath, `
import { appendFileSync } from 'node:fs';
const logFile = process.env.TEST_FETCH_LOG;
const mode = process.env.TEST_ANTHROPIC_MODE;
const longText = 'Alice Smith wrote: The TestLab system behaved unexpectedly in a December test. '.repeat(20);
globalThis.fetch = async (url, init) => {
  const u = String(url?.url ?? url);
  if (logFile) appendFileSync(logFile, u + '\\n');
  if (u.startsWith('https://api.parallel.ai/v1/tasks/runs') && init?.method === 'POST') {
    return new Response(JSON.stringify({ run_id: 'run_sim' }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (u.includes('api.parallel.ai/v1/tasks/runs/run_sim/result')) {
    return new Response(JSON.stringify({
      output: {
        content: {
          title: 'TestLab system acted unexpectedly', date_start: '2026-12-20', date_end: '', operator: 'TestLab', affected_parties: [],
          what_happened: 'The system took an unasked action during evaluation.',
          primary_sources: [{ url: 'https://example.org/primary', publisher: 'TestLab', published: '2026-12-20' }],
          readings: [{ party_name: 'Alice Smith', party_type: 'scientist', stance_gist: 'Unexpected behaviour.', url: 'https://example.org/reading-1', alt_url: '', date: '2026-12-20' }],
        },
        basis: [],
      },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (u === 'https://api.parallel.ai/v1/extract') {
    const body = JSON.parse(init?.body ?? '{}');
    return new Response(JSON.stringify({
      results: (body.urls ?? []).map((eu) => ({ url: eu, title: 'Source page', publish_date: '2026-12-20', full_content: longText })),
      errors: [],
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (u.startsWith('https://api.anthropic.com/')) {
    if (mode === '401') return new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }), { status: 401, headers: { 'content-type': 'application/json' } });
    if (mode === '403') return new Response(JSON.stringify({ type: 'error', error: { type: 'permission_error', message: 'Your API key does not have permission to use the specified resource.' } }), { status: 403, headers: { 'content-type': 'application/json' } });
    if (mode === '400') return new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.' } }), { status: 400, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({
      id: 'msg_ok', type: 'message', role: 'assistant', model: 'claude-haiku-5-5',
      content: [{ type: 'text', text: JSON.stringify({ search_titles: ['TestLab model rewrote its shutdown script'] }) }],
      stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 10 },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (u.startsWith('https://api.typesafe.ai/')) {
    return new Response(JSON.stringify({
      model: 'jev-latest', usage: { input_tokens: 10 },
      answers: { supported: { noul: 0.95 }, asserts: { noul: 0.05 }, denies: { noul: 0.05 } },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return new Response('unexpected url ' + u, { status: 500 });
};
`);

    const runAuto = (mode, tag, { omitAnthropicKey = false } = {}) => {
      const fetchLog = path.join(tmp, `fetch-${tag}.log`);
      const summary = path.join(tmp, `summary-${tag}.md`);
      const actionable = path.join(tmp, `actionable-${tag}.txt`);
      const env = {
        ...process.env,
        PIPELINE_ROOT: tmp,
        TEST_FETCH_LOG: fetchLog,
        TEST_ANTHROPIC_MODE: mode,
        NODE_OPTIONS: `--import=${pathToFileURL(stubPath).href}`,
        DRAFT_MODEL: 'claude-haiku-5-5',
        SELECT_MODEL: 'claude-haiku-5-5',
        ANTHROPIC_API_KEY: 'test-key',
        OPENROUTER_API_KEY: 'test-or-key',
        PARALLEL_API_KEY: 'test-parallel-key',
        TYPESAFE_API_KEY: 'test-jev-key',
      };
      if (omitAnthropicKey) delete env.ANTHROPIC_API_KEY;
      execFileSync(process.execPath, [
        path.join(pipelineDir, 'auto.mjs'),
        '--detect-from', emptyDetect,
        '--summary', summary,
        '--actionable', actionable,
      ], { cwd: tmp, env, stdio: 'pipe' });
      const fetched = existsSync(fetchLog) ? readFileSync(fetchLog, 'utf8').trim().split('\n').filter(Boolean) : [];
      return {
        fetched,
        summary: readFileSync(summary, 'utf8'),
        actionable: readFileSync(actionable, 'utf8'),
        candidates: JSON.parse(readFileSync(path.join(tmp, 'pipeline', 'state', 'candidates.json'), 'utf8')).candidates,
        schedule: JSON.parse(readFileSync(path.join(tmp, 'pipeline', 'state', 'schedule.json'), 'utf8')),
      };
    };

    // Run 1: rejected Claude API key (401).
    const r1 = runAuto('401', 'r1');
    assert.ok(!r1.fetched.some((u) => u.includes('openrouter.ai')), 'must never fall back to OpenRouter');
    assert.ok(r1.fetched.some((u) => u.includes('api.anthropic.com')), 'must call Claude API directly');
    assert.deepEqual(r1.candidates, initialCandidates.candidates, 'queue must stay completely untouched after 401 stop');
    assert.ok(!existsSync(path.join(tmp, 'pipeline', 'runs', '2026-12-case-two', 'report.json')), 'second queued case must not be researched after stop');
    const report1 = JSON.parse(readFileSync(path.join(tmp, 'pipeline', 'runs', '2026-12-case-one', 'report.json'), 'utf8'));
    assert.equal(report1.billingStop?.provider, 'anthropic');
    assert.equal(report1.billingStop?.detail, '401: invalid x-api-key');
    assert.equal(readFileSync(publishedCasePath, 'utf8'), publishedCaseBefore, 'published case must not be modified');
    assert.deepEqual(r1.schedule.noSearchTitle, {}, 'untitled case must not be marked noSearchTitle');
    assert.ok(r1.schedule.billing.anthropic?.since, 'schedule must record billing stop timestamp');
    assert.match(r1.summary, /Billing: Claude API key missing or rejected.*ANTHROPIC_API_KEY.*platform\.claude\.com\/settings\/billing/);
    assert.match(r1.summary, /case 2026-12-case-one not researched/);
    assert.match(r1.summary, /update of 2026-12-published-case not run/);
    assert.match(r1.summary, /search titles not written/);
    assert.equal(r1.actionable.trim(), '', 'first run waits before opening an issue');

    // Run 2 (72h later, Tue -> Fri on twice-weekly schedule): empty credits (400).
    const threeDaysAgo = new Date(Date.now() - 72 * 36e5).toISOString();
    r1.schedule.billing.anthropic = { since: threeDaysAgo, lastSeen: threeDaysAgo };
    writeFileSync(path.join(tmp, 'pipeline', 'state', 'schedule.json'), JSON.stringify(r1.schedule, null, 2));
    const r2 = runAuto('400', 'r2');
    assert.ok(!r2.fetched.some((u) => u.includes('openrouter.ai')), 'must never fall back to OpenRouter on 400');
    assert.deepEqual(r2.candidates, initialCandidates.candidates, 'queue must stay untouched after empty-credits stop');
    assert.match(r2.actionable, /Billing: Claude API key missing or rejected.*ANTHROPIC_API_KEY.*platform\.claude\.com\/settings\/billing/);
    assert.match(r2.actionable, /provider said 400: Your credit balance is too low/);
    assert.ok(r2.schedule.billing.anthropic?.alerted, 'second failing run opens the issue and records alerted');

    // Run 3: 403 permission_error also stops cleanly with queue and parked retry untouched.
    const r3a = runAuto('403', 'r3a');
    assert.ok(!r3a.fetched.some((u) => u.includes('openrouter.ai')), 'must never fall back to OpenRouter on 403');
    assert.deepEqual(r3a.candidates, initialCandidates.candidates, 'queue must stay untouched after 403 permission stop');

    // Run 3b: missing ANTHROPIC_API_KEY stops before paying for any Parallel research.
    const r3b = runAuto('ok', 'r3b', { omitAnthropicKey: true });
    assert.equal(r3b.fetched.length, 0, 'missing ANTHROPIC_API_KEY must stop before any paid API call');
    assert.deepEqual(r3b.candidates, initialCandidates.candidates, 'queue must stay untouched when key is missing');

    // Run 3c: parked retry candidate stays intact when hit by a Claude billing stop.
    writeFileSync(path.join(tmp, 'pipeline', 'state', 'candidates.json'), JSON.stringify({
      candidates: [initialCandidates.candidates[2]],
    }, null, 2));
    const r3 = runAuto('400', 'r3');
    assert.equal(r3.candidates[0].status, 'parked');
    assert.equal(r3.candidates[0].retries, 0, 'parked retry must keep its turn');

    // Run 4: once Claude API works again, billing stop clears and normal work resumes.
    writeFileSync(path.join(tmp, 'pipeline', 'state', 'candidates.json'), JSON.stringify({ candidates: [] }, null, 2));
    const r4 = runAuto('ok', 'r4');
    assert.ok(!r4.fetched.some((u) => u.includes('openrouter.ai')), 'recovery must not touch OpenRouter');
    assert.equal(r4.schedule.billing.anthropic, undefined, 'successful Claude call clears schedule.billing.anthropic');
    assert.equal(JSON.parse(readFileSync(publishedCasePath, 'utf8')).searchTitle, 'TestLab model rewrote its shutdown script');
    assert.equal(r4.actionable.trim(), '');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
