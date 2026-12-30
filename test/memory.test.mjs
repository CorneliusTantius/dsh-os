// End to end against a fake model, in a temporary home. Run: node --test test/
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const home = mkdtempSync(join(tmpdir(), 'dsh-os-'));
process.env.DSH_HOME = home;
mkdirSync(join(home, 'memory', 'Preferences'), { recursive: true });
writeFileSync(join(home, 'memory', 'Preferences', 'Style.md'), '---\ncreated: 2026-01-01\nsummary: Likes minimal design\n---\n\n- Minimal, Nothing OS look.\n');

const { apply } = await import('../host.js');

const tools = {};
const on = {};
const disposers = [];
const replies = [];
const requests = [];
let route;
let section;
let catchUp;
let events = [];
const header = { cwd: '/work/demo' };
const session = {
  id: 's1', header,
  get seq() { return events.length; },
  snapshotEvents: () => events,
  requestContext: () => ({ provider: 'p', model: 'chat' }),
};
const say = (type, text) => events.push(type === 'user'
  ? { seq: events.length, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } }
  : { seq: events.length, type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } });

const ctx = {
  logger: { warn: () => {} },
  tools: { register: (t) => { tools[t.name] = t; } },
  systemPrompt: { section: (s) => { section = s; } },
  on: (name, fn) => { on[name] = fn; },
  effect: (fn) => disposers.push(fn()),
  inject: (names, fn) => {
    if (names[0] === 'connection') fn({ connection: { fetch: { register: (r) => { route = r; return () => {}; } } }, effect: (g) => g() });
    else catchUp = fn;
  },
  llm: {
    prepareCall: async (config) => ({
      config,
      async *stream(options) {
        requests.push(options);
        const reply = replies.shift() ?? {};
        yield { type: 'text-delta', text: `\`\`\`json\n${JSON.stringify(reply)}\n\`\`\`` };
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

const settle = () => new Promise((resolve) => setTimeout(resolve, 300));
const exec = { agent: { session } };
const page = async (body, headers = { 'x-dsh-os': 'memory' }) => {
  const response = await route.fetch(new Request('http://x/api', body ? { method: 'POST', headers, body: JSON.stringify(body) } : {}));
  return { status: response.status, ...await response.json() };
};
const names = async () => (await page()).notes.map((n) => n.name);
const step = async (text, sessionId = 's1') => {
  const message = { source: { kind: 'user' }, content: [{ type: 'text', text }] };
  const agent = { session: { id: sessionId, header } };
  const decision = await on['agent/pre-step']({ agent, step: 1, signal: new AbortController().signal }, async () => ({ kind: 'enter', messages: [message] }));
  return decision.messages.slice(1).map((m) => m.content[0].text).join('');
};

test('imports the old Markdown vault', async () => {
  assert.deepEqual(await names(), ['Preferences/Style']);
  assert.match(readFileSync(join(home, 'memory', 'Preferences', 'Style.md'), 'utf8'), /Minimal/);
});

test('reviews a quiet chat, within limits', async () => {
  say('user', 'This project builds with pnpm, never npm.');
  say('agent', 'Understood.');
  replies.push({ saves: [
    { folder: 'Projects', title: 'demo', summary: 'Demo project build', keywords: 'pnpm, packaging', content: 'Build with pnpm. See [[Knowledge/Release steps]].', here: true },
    { folder: 'Knowledge', title: 'Release steps', summary: 'How releases are published', keywords: 'deploy, publish', content: 'Tag, then push. Colour codes are saved on restart.' },
    { folder: 'Inbox', title: 'third', content: 'one too many' },
  ] });
  on['session/event'](session, { type: 'turn/end' });
  await settle();
  assert.deepEqual(await names(), ['Knowledge/Release steps', 'Preferences/Style', 'Projects/demo']);
  const data = await page();
  assert.equal(data.links.length, 1);
  assert.equal(data.notes.find((n) => n.name === 'Projects/demo').workspace, '/work/demo');
  on['session/event'](session, { type: 'turn/end' });
  await settle();
  assert.equal(requests.length, 1, 'nothing new, no second call');
});

test('gives a new chat preferences and the project note', () => {
  const prompt = section.text({ session: { id: 's2', header } });
  assert.match(prompt, /Minimal, Nothing OS look/);
  assert.match(prompt, /Build with pnpm/);
  assert.match(prompt, /- Knowledge\/Release steps: How releases are published/);
});

test('search is ranked, stemmed and follows links', async () => {
  assert.match((await tools.memory_search.execute({ query: 'how do I publish a release' })).text, /^Knowledge\/Release steps/);
  // Only the linked note is left to name: "deploy" is in one note's keywords.
  assert.match((await tools.memory_search.execute({ query: 'deploy' })).text, /linked: Projects\/demo/);
  assert.match((await tools.memory_search.execute({ query: 'saving' })).text, /Release steps/);
  assert.equal((await tools.memory_search.execute({ query: 'art' })).text, 'No matching notes.');
});

test('points at matching notes once per chat', async () => {
  assert.equal(await step('hello, how are you doing today?', 's3'), '');
  assert.match(await step('can you deploy and publish it', 's3'), /Knowledge\/Release steps/);
  assert.equal(await step('publish and deploy again', 's3'), '');
});

test('marks what helped, and carries out remember and forget', async () => {
  await tools.memory_read.execute({ note: 'Release steps' }, exec);
  say('user', 'Those release steps worked.');
  replies.push({ marks: [{ note: 'Knowledge/Release steps', helped: true }, { note: 'Preferences/Style', helped: false }], archive: [{ note: 'Preferences/Style' }] });
  on['session/event'](session, { type: 'turn/end' });
  await settle();
  const notes = (await page()).notes;
  assert.equal(notes.find((n) => n.name === 'Knowledge/Release steps').stats.helped, 1);
  assert.equal(notes.find((n) => n.name === 'Preferences/Style').stats.wrong, 0, 'only notes this chat was given');
  assert.equal(notes.length, 3, 'a review cannot archive');

  replies.push({ archive: [{ note: 'Knowledge/Release steps' }] });
  assert.match((await tools.memory_remember.execute({ request: 'forget the release steps' }, exec)).text, /Archived Knowledge\/Release steps/);
  assert.equal((await names()).length, 2);
  replies.push({ saves: [{ folder: 'Inbox', title: 'leak', content: 'password: hunter2hunter2' }] });
  assert.match((await tools.memory_remember.execute({ request: 'x' }, exec)).text, /Skipped.*password, key or token/);
});

test('page: edit, restore, delete, and reject other sites', async () => {
  assert.equal((await page({ action: 'tidy' }, {})).status, 403);
  const gone = (await page()).archived.find((n) => n.name === 'Knowledge/Release steps');
  await page({ action: 'restore', id: gone.id });
  assert.equal((await names()).length, 3);

  const style = (await page()).notes.find((n) => n.name === 'Preferences/Style');
  await page({ action: 'save', id: style.id, summary: '', keywords: 'theme', content: 'Changed.' });
  assert.equal((await page()).notes.find((n) => n.id === style.id).body, 'Changed.');

  assert.equal((await page({ action: 'purge', id: style.id })).status, 400, 'must be archived first');
  await page({ action: 'archive', id: style.id });
  assert.equal((await page()).archived.length, 1);
  await page({ action: 'restore', id: style.id });
  await page({ action: 'archive', id: style.id });
  await page({ action: 'purge', id: style.id });
  assert.equal((await page()).archived.length, 0);
});

test('tidy merges and archives', async () => {
  replies.push({
    saves: [{ folder: 'Projects', title: 'demo', mode: 'replace', content: 'Build with pnpm. Tag, then push.' }],
    archive: [{ note: 'Knowledge/Release steps', why: 'merged' }],
  });
  await page({ action: 'tidy' });
  await settle();
  assert.deepEqual(await names(), ['Projects/demo']);
  assert.equal((await page()).activity[0].kind, 'tidy');
});

test('catches up on a chat whose review never ran', async () => {
  const { startLibrarian } = await import('../src/memory/librarian.js');
  const { openStore } = await import('../src/memory/store.js');
  const store = openStore(join(home, 'catch-up.db'));
  store.setMeta('pending:old', 0);
  store.setMeta('pending:broken', 3);
  // The preferred model has no balance, so the chat's own model, found in its log, is used.
  const llm = {
    prepareCall: async (config) => (config.model === 'broke'
      ? { config, async *stream() { yield { type: 'finish', reason: { kind: 'error', failure: { message: 'Insufficient Balance' } } }; } }
      : ctx.llm.prepareCall(config)),
  };
  const librarian = startLibrarian({ ...ctx, llm, on: () => {}, effect: (fn) => disposers.push(fn()), inject: () => {} }, store,
    { slot: { resolve: async () => ({ route: { provider: 'd', model: 'broke' } }) } });
  replies.length = 0;
  replies.push({ saves: [{ folder: 'Preferences', title: 'Commits', content: 'Sign commits.' }] });
  await librarian.catchUp({
    readSession: async () => ({ session: header, events: [
      { seq: 0, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Always sign commits.' }] } },
      { seq: 1, type: 'request/context', data: { provider: 'p', model: 'chat' } },
    ] }),
  });
  assert.equal(store.find('Commits').body, 'Sign commits.');
  assert.match(store.activity()[0].model, /^chat \(fallback: Insufficient Balance\)/);
  assert.deepEqual(store.metaWithPrefix('pending:'), []);
  store.close();
});
