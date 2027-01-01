// The judge, habit fixes and model choice, against a fake model. Run: node --test test/
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const home = mkdtempSync(join(tmpdir(), 'dsh-os-judge-'));
process.env.DSH_HOME = home;
const { apply } = await import('../host.js');

const on = {};
const routes = {};
const replies = [];
const requests = [];
const disposers = [];
let section;
const events = [];
const session = { id: 's1', header: { cwd: '/work/demo' }, get seq() { return events.length; }, snapshotEvents: () => events, requestContext: () => ({ provider: 'p', model: 'chat' }) };
const push = (type, data) => events.push({ seq: events.length, type, data });
const ask = (text) => push('user/message', { source: { kind: 'user' }, content: [{ type: 'text', text }] });
const reply = (id, text) => push('assistant/message', { message: { id, content: [{ type: 'text', text }] } });
const thumbs = (messageId, rating, note) => push('feedback/message-put', { item: { messageId, rating, note } });

const ctx = {
  logger: { warn: () => {} },
  get: () => undefined,
  tools: { register: () => {} },
  systemPrompt: { context() {}, section: (s) => { section = s; } },
  on: (name, fn) => { on[name] = fn; },
  effect: (fn) => disposers.push(fn()),
  inject: ([name], fn) => {
    if (name === 'connection') fn({ connection: { fetch: { register: (r) => { routes[r.path] = r; return () => {}; } } }, effect: (g) => g() });
  },
  llm: {
    listProviders: () => [{ id: 'p', name: 'Provider' }, { id: 'down', name: 'Down' }],
    listModels: async (id) => { if (id === 'down') throw new Error('offline'); return [{ id: 'chat', name: 'Chat' }, { id: 'small', name: 'Small' }]; },
    prepareCall: async (config, _signal, configure) => ({
      config: { ...config, ...configure({}, { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } }) },
      async *stream(options) {
        requests.push(options);
        yield { type: 'text-delta', text: JSON.stringify(replies.shift() ?? {}) };
        yield { type: 'finish', reason: { kind: 'stop' } };
      },
    }),
  },
};
apply(ctx, { idleMinutes: 0.001 });

after(() => {
  for (const dispose of disposers.reverse()) dispose?.();
  rmSync(home, { recursive: true, force: true });
});

const page = async (body) => (await routes['/api/dsh-os/memory'].fetch(new Request('http://x/api', body
  ? { method: 'POST', headers: { 'x-dsh-os': 'memory' }, body: JSON.stringify(body) } : {}))).json();
const review = async (answer) => {
  replies.push(answer);
  on['session/event'](session, { type: 'turn/end' });
  await new Promise((resolve) => setTimeout(resolve, 250));
};
const verdict = (score, flaw) => ({ judge: { about: 'a task', score, why: 'because', flaw } });

test('scores a task, seeing the calls made and the user\'s thumbs', async () => {
  ask('Fix the build.');
  push('tool/call', { name: 'bash', arguments: 'npm run build' });
  reply('m1', 'Fixed.');
  thumbs('m1', 'negative', 'it still fails');
  await review(verdict(5));
  const input = requests[0].messages[0].content[0].text;
  assert.match(input, /CALL bash npm run build/);
  assert.match(input, /Thumbs down \("it still fails"\) on the reply: Fixed\./);
  const [task] = (await page()).scores;
  assert.deepEqual([task.score, task.judged, task.rating], [2, 5, 'negative'], 'a thumbs down outweighs the judge');
});

test('a thumbs up given after the review changes that score without a model call', () => {
  const before = requests.length;
  thumbs('m1', 'positive');
  on['session/event'](session, events.at(-1));
  assert.equal(requests.length, before);
  return page().then((data) => assert.equal(data.scores[0].score, 5));
});

test('the same habit in three tasks becomes a standing instruction', async () => {
  const habit = { what: 'Reports unchecked work as done', fix: 'Run it before saying it works.' };
  ask('one');
  await review(verdict(3, habit));
  let [found] = (await page()).habits;
  assert.deepEqual([found.state, found.seen], ['watching', 1]);
  assert.doesNotMatch(section.text({}), /Habits to correct/);
  for (const text of ['two', 'three']) {
    ask(text);
    await review(verdict(3, { seen: found.id }));
  }
  assert.match(requests.at(-1).messages[0].content[0].text, /\[1\] Reports unchecked work as done/);
  [found] = (await page()).habits;
  assert.deepEqual([found.state, found.seen], ['on', 3]);
  assert.match(section.text({}), /## Habits to correct[\s\S]*Run it before saying it works\./);
  await page({ action: 'habit', id: found.id, state: 'off' });
  assert.doesNotMatch(section.text({}), /Habits to correct/);
  ask('four');
  await review(verdict(3, { seen: found.id }));
  assert.equal((await page()).habits[0].state, 'off', 'a habit switched off stays off');
});

test('each agent uses the model picked for it, else the chat\'s', async () => {
  const { models, picked } = await page({ action: 'models' });
  assert.deepEqual(models.map((m) => m.model), ['chat', 'small'], 'a provider that cannot list is left out');
  assert.deepEqual(picked, { librarian: null, builder: null });
  assert.equal(requests.at(-1).model, 'chat');
  assert.equal(requests.at(-1).reasoningEffort, 'low');
  await page({ action: 'set-model', role: 'librarian', provider: 'p', model: 'small' });
  await page({ action: 'set-model', role: 'builder', provider: 'p', model: 'chat' });
  ask('five');
  await review({ skill: { about: 'x' }, ...verdict(5) });
  assert.deepEqual(requests.slice(-2).map((r) => r.model), ['small', 'chat']);
  await page({ action: 'set-model', role: 'librarian' });
  assert.equal((await page({ action: 'models' })).picked.librarian, null);
});

test('no new skill from work that went badly', async () => {
  const before = requests.length;
  ask('six');
  await review({ skill: { about: 'x' }, ...verdict(2) });
  assert.equal(requests.length, before + 1);
});
