// Unit tests for the search titles. Run: npm run test:unit (no network, no keys).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titleFaults, writeSearchTitle } from './search-title.mjs';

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
  assert.match(titleFaults('Are OpenAI agents with a daughter and wedding are conscious', c).join(), /are conscious/);
  assert.match(titleFaults('OpenAI agents and their “daughter” model', c).join(), /quotation/);
});
test('a rejected title gets one more try, then the case keeps its headline', async () => {
  const replies = ['Google agents held a virtual wedding', 'OpenAI agents, the virtual wedding and the daughter'];
  const prompts = [];
  assert.equal(await writeSearchTitle(c, async (_s, { prompt }) => { prompts.push(prompt); return { search_title: replies[prompts.length - 1] }; }), replies[1]);
  assert.match(prompts[1], /"Google" is not in the case file/);
  assert.equal(await writeSearchTitle(c, async () => ({ search_title: 'short' })), null);
});
