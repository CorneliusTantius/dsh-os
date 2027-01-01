// Saved cards on disk and over the API, and which replies the Show me button is for.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { createCardStore, serveCards } from '../src/cards/store.js';

const dir = join(mkdtempSync(join(tmpdir(), 'dsh-os-cards-')), 'cards');
after(() => rmSync(join(dir, '..'), { recursive: true, force: true }));
const source = readFileSync(new URL('../src/cards/spec.js', import.meta.url), 'utf8');
const { aboutCard, plainReplies, showMeMessage } = new Function(`${source}; return { aboutCard, plainReplies, showMeMessage };`)();
const code = '{"id":"a","title":"A","body":["x"]}';

test('saves, updates and removes cards', () => {
  const store = createCardStore(dir);
  assert.deepEqual(store.list(), []);
  store.save({ code, title: ' My\n card ', values: { n: 1 }, session: 's1' });
  store.save({ code, title: 'Again', values: { n: 2 }, session: 's1' });
  const [card, ...rest] = store.list();
  assert.equal(rest.length, 0);
  assert.deepEqual([card.title, card.values, card.session, card.code], ['Again', { n: 2 }, 's1', code]);
  assert.equal(statSync(join(dir, `${card.id}.json`)).mode & 0o777, 0o600);
  writeFileSync(join(dir, `${'0'.repeat(20)}.json`), 'broken');
  assert.equal(store.list().length, 1);
  for (const bad of [{}, { code: '' }, { code: 'x'.repeat(70000) }, { code: 'x', values: { a: 'x'.repeat(70000) } }]) assert.throws(() => store.save(bad));
  for (const bad of ['../../memory/memory', undefined, 'x']) assert.throws(() => store.remove(bad));
  store.remove(card.id);
  assert.deepEqual(store.list(), []);
  assert.deepEqual(readdirSync(dir), [`${'0'.repeat(20)}.json`]);
});

test('the API needs our header to change anything', async () => {
  let route;
  serveCards({ inject: (_, fn) => fn({ connection: { fetch: { register: (r) => { route = r; } } }, effect: (f) => f() }) }, createCardStore(dir));
  const call = async (body, headers = { 'x-dsh-os': 'cards' }) => {
    const response = await route.fetch(new Request('http://x/', body ? { method: 'POST', headers, body: JSON.stringify(body) } : {}));
    return [response.status, await response.json()];
  };
  assert.equal((await call({ action: 'save', code }, {}))[0], 403);
  assert.deepEqual(await call(), [200, { cards: [] }]);
  assert.equal((await call({ action: 'save', code }))[1].cards[0].title, 'Untitled card');
  assert.equal((await call({ action: 'nope' }))[0], 400);
});

test('tells what a card holds', () => {
  const card = { subtitle: 'Sub', body: [{ type: 'tabs', tabs: [{ label: 'A', body: [{ type: 'table', columns: [], rows: [] }] }] }, { type: 'slider', name: 'n' }] };
  assert.deepEqual(aboutCard(JSON.stringify(card)), { subtitle: 'Sub', parts: 'table, inputs' });
  assert.deepEqual(aboutCard('{"a":[1}'), { subtitle: '', parts: '' });
});

test('Show me is for longer replies without a card', () => {
  const long = '## Why\n\nThe **queue** stalls. '.padEnd(400, 'It waits for a lock. ');
  const reply = (id, text, type = 'assistant/message') => ({ type: 'event', event: { type, data: { message: { id, content: [{ type: 'text', text }] } } } });
  const found = plainReplies([
    reply('long', long), reply('short', 'Done.'), reply('card', `${long}\n\n\`\`\`ui\n${code}\n\`\`\``), reply('code', `Here:\n\n\`\`\`js\n${'x();'.repeat(200)}\n\`\`\``),
    reply('mine', long, 'user/message'), { type: 'gap' }, { type: 'event', event: { type: 'assistant/message', data: {} } },
  ]);
  assert.deepEqual([...found.keys()], ['long']);
  const said = showMeMessage(long);
  assert.match(said, /\n> Why The queue stalls\. It waits .*…$/);
  assert.ok(said.length < 260);
});
