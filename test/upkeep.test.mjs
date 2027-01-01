// Two running apps sharing one memory, token counts, and the check after a DSH update.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { act } from '../src/memory/api.js';
import { startLibrarian } from '../src/memory/librarian.js';
import { openStore } from '../src/memory/store.js';

const home = mkdtempSync(join(tmpdir(), 'dsh-os-'));
const file = join(home, 'memory.db');
const disposers = [];
after(() => {
  for (const dispose of disposers.reverse()) dispose?.();
  rmSync(home, { recursive: true, force: true });
});

let running = 0;
let most = 0;
const llm = {
  prepareCall: async (config) => ({
    config,
    async *stream() {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 200));
      running -= 1;
      yield { type: 'text-delta', text: '{}' };
      yield { type: 'usage', usage: { inputTokens: 100, cacheReadTokens: 300, outputTokens: 50 } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    },
  }),
};
function app() {
  const store = openStore(file);
  disposers.push(() => store.close());
  const ctx = { llm, on: () => {}, inject: () => {}, effect: (fn) => disposers.push(fn()) };
  return { store, librarian: startLibrarian(ctx, store) };
}
const chat = (id, time = 0) => ({
  session: { cwd: '/x' },
  events: [
    { seq: 0, time, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: `hello from ${id}` }] } },
    { seq: 1, time, type: 'request/context', data: { provider: 'p', model: 'm' } },
  ],
});

const a = app();
const b = app();

test('two running apps take turns, and review a chat once', async () => {
  a.store.setMeta('route', { provider: 'p', model: 'm' });
  a.store.setMeta('pending:one', 0);
  const sessions = { readSession: async (id) => chat(id) };
  const work = [a.librarian.catchUp(sessions), b.librarian.catchUp(sessions), a.librarian.tidy()];
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.ok(a.librarian.busy() && b.librarian.busy());
  await Promise.all(work);
  assert.equal(most, 1, 'never at the same time');
  assert.deepEqual(a.store.activity().map((x) => x.kind).sort(), ['review', 'tidy']);
  assert.equal(a.store.lockedBy(), undefined);
});

test('a chat still going on elsewhere is left alone', async () => {
  a.store.setMeta('pending:live', 0);
  const before = a.store.spent('librarian').calls;
  await b.librarian.catchUp({ readSession: async (id) => chat(id, Date.now()) });
  assert.equal(a.store.spent('librarian').calls, before);
  assert.deepEqual(a.store.metaWithPrefix('pending:'), [['live', 0]]);
});

test('a lock left by a crash runs out', () => {
  assert.ok(a.store.lock('crashed', -1));
  assert.ok(b.store.lock('other', 1000));
  assert.ok(!a.store.lock('crashed', 1000));
  a.store.unlock('crashed');
  assert.equal(a.store.lockedBy(), 'other');
  b.store.unlock('other');
});

test('counts tokens per run and in total', () => {
  const [latest] = a.store.activity(1);
  assert.deepEqual(latest.tokens, { input: 400, output: 50 });
  assert.deepEqual({ ...a.store.spent('librarian') }, { days: 7, calls: 2, input: 800, cached: 600, output: 100 });
  assert.equal(a.store.spent('builder').calls, 0);
});

test('the look reports what a DSH update broke, once', () => {
  const report = (problems) => act(a.store, a.librarian, { action: 'theme-report', problems }).message;
  assert.equal(report([]), undefined);
  assert.match(report(['logo (_brandMark)']), /DSH update/);
  assert.equal(report(['logo (_brandMark)']), undefined);
  assert.equal(a.store.activity(1)[0].kind, 'theme');
  assert.equal(report([]), undefined);

  const source = readFileSync(new URL('../src/theme/check.js', import.meta.url), 'utf8');
  const find = new Function(`${source}; return findThemeProblems;`)();
  const rule = (selectorText, ...names) => ({ selectorText, style: names });
  const hooks = ['_logoRow', '_brandMark', '_newSessionRow', '_markdown', '_compact'].map((h) => rule(`.${h}_1a2b`));
  const own = { ownerNode: { dataset: { plugin: '@local/dsh-os/ui' } }, cssRules: [rule('x', '--gone')] };
  assert.deepEqual(find([{ cssRules: [...hooks, { cssRules: [rule(':root', '--here')] }] }, own], ['--here']), []);
  assert.deepEqual(find([{ cssRules: hooks.slice(1) }, own], ['--gone']), ['sidebar header (_logoRow)', 'color or size --gone']);
});
