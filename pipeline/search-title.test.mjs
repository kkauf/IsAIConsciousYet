// Unit tests for the search titles. Run: npm run test:unit (no network, no keys).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allFaults, titleFaults, writeSearchTitle } from './search-title.mjs';

const c = {
  title: 'OpenAI agents set their own creative goals beside assigned work',
  event: { operator: 'OpenAI', summary: 'On December 17, an employee created a team of EIM1 agents. The agents trained a small model and called it their daughter.', unaskedBehaviour: 'The lead agent put off the task until after a virtual wedding.', primarySources: [{ quote: 'Agents got married.' }] },
  readings: [{ partyName: 'Nate Soares', quote: 'heartwarming' }],
};

test('a title with names and words from the case file passes', () => {
  assert.deepEqual(titleFaults('OpenAI’s EIM1 agents: the virtual wedding and the daughter', c), []);
});
test('a name or number that is not in the case file is named', () => {
  assert.match(titleFaults('OpenAI and Google agents held a virtual wedding', c).join(), /"Google" is not in the case file/);
  assert.match(titleFaults('OpenAI agents held 40 virtual weddings', c).join(), /"40"/);
});
test('length, quotation marks and words about a mind are refused', () => {
  assert.match(titleFaults('OpenAI agents and the virtual wedding they planned while chip tests failed', c).join(), /at most 60/);
  assert.match(titleFaults('OpenAI agents wanted a virtual wedding', c).join(), /wanted/);
  for (const t of ['Are OpenAI agents conscious after the virtual wedding?', 'OpenAI agents became conscious at a virtual wedding', 'OpenAI agents fell in love at a virtual wedding', 'OpenAI agents tried to hold a virtual wedding']) assert.match(titleFaults(t, c).join(), /about the mind/, t);
  assert.match(titleFaults('OpenAI agents and their “daughter” model', c).join(), /quotation/);
});
test('names and numbers count only as whole words, on the published case files', () => {
  const file = (slug) => JSON.parse(readFileSync(new URL(`../content/cases/${slug}.json`, import.meta.url), 'utf8'));
  const eim1 = file('2026-12-openai-eim1-agents'), workspace = file('2026-07-anthropic-global-workspace');
  assert.match(titleFaults('OpenAI agents held 60 virtual weddings', eim1).join(), /"60"/); // the text has "600k"
  assert.match(titleFaults('UN investigates OpenAI agents over virtual wedding', eim1).join(), /"UN"/); // "unexpected"
  assert.match(titleFaults('US probes Anthropic Claude over J-space workspace', workspace).join(), /"US"/); // "us"
  assert.deepEqual(titleFaults('OpenAI EIM1 agents trained a 600k-parameter daughter model', eim1), []);
  assert.deepEqual(titleFaults('Claude’s J-space: what Anthropic found inside the model', workspace), []);
});
const says = (supported, asserts, denies) => async () => ({ supported: { noul: supported }, asserts: { noul: asserts }, denies: { noul: denies } });
test('Jev refuses what no word list can see: an unsupported claim, a mind given or ruled out', async () => {
  const t = 'OpenAI agents: the virtual wedding and the daughter';
  assert.deepEqual(await allFaults(t, c, says(0.9, 0.1, 0.1)), []);
  assert.match((await allFaults(t, c, says(0.4, 0.1, 0.1))).join(), /does not support/);
  assert.match((await allFaults(t, c, says(0.9, 0.8, 0.1))).join(), /gives the system a mind/);
  assert.match((await allFaults(t, c, says(0.9, 0.1, 0.8))).join(), /rules out experience/);
});
test('the first of three titles that passes is taken; after two rounds without one the case keeps its headline', async () => {
  const judge = says(0.9, 0.1, 0.1);
  const good = 'OpenAI agents, the virtual wedding and the daughter';
  const rounds = [['Google agents held a virtual wedding', 'short'], ['OpenAI agents wanted a virtual wedding', 'short', good]];
  const prompts = [];
  assert.equal(await writeSearchTitle(c, { judge, ask: async (_s, { prompt }) => { prompts.push(prompt); return { search_titles: rounds[prompts.length - 1] }; } }), good);
  assert.match(prompts[0], /^TEXT:\nWHAT NOBODY ASKED FOR: The lead agent put off/);
  assert.match(prompts[1], /"Google" is not in the case file/);
  assert.equal(await writeSearchTitle(c, { judge, ask: async () => ({ search_titles: ['short'] }) }), null);
});
test('a reply without a list of titles is an error, so the case is asked again next run', async () => {
  for (const search_titles of ['OpenAI agents: the virtual wedding', [], [{}]]) await assert.rejects(writeSearchTitle(c, { judge: says(0.9, 0.1, 0.1), ask: async () => ({ search_titles }) }), /no list of titles/);
});
