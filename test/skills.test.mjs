// Learned skills end to end against a fake model and registry. Run: node --test test/
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const home = mkdtempSync(join(tmpdir(), 'dsh-os-skills-'));
process.env.DSH_HOME = home;
const { apply } = await import('../host.js');

const tools = {};
const on = {};
const routes = {};
const replies = [];
const requests = [];
const disposers = [];
let provider;
let invalidated = 0;
const global = { name: 'lark-doc', description: 'Feishu documents', source: 'user-agents', provider: 'filesystem' };
const events = [
  { seq: 0, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'Release the app.' }] } },
  { seq: 1, type: 'tool/call', data: { name: 'bash', arguments: '{"command":"npm run release"}' } },
  { seq: 2, type: 'tool/result', data: { message: { isError: true, content: [{ type: 'text', text: 'missing tag' }] } } },
  { seq: 3, type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'Released.' }] } } },
];
const session = { id: 's1', header: { cwd: '/work/demo' }, seq: 4, snapshotEvents: () => events, requestContext: () => ({ provider: 'p', model: 'chat' }) };

const registry = {
  registerProvider: (create) => {
    provider = create({ signal: new AbortController().signal, invalidate: () => { invalidated += 1; } });
    return () => {};
  },
  list: async () => [global],
  get: async (name) => (name === global.name ? { ...global, content: 'global guide' } : undefined),
};
const ctx = {
  logger: { warn: () => {} },
  get: () => undefined,
  tools: { register: (t) => { tools[t.name] = t; } },
  systemPrompt: { context() {}, section: () => {} },
  on: (name, fn) => { on[name] = fn; },
  effect: (fn) => disposers.push(fn()),
  inject: ([name], fn) => {
    const effect = (g) => g();
    if (name === 'connection') fn({ connection: { fetch: { register: (r) => { routes[r.path] = r; return () => {}; } } }, effect });
    if (name === 'skills') fn({ skills: registry, effect });
  },
  llm: {
    prepareCall: async (config) => ({
      config,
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

const settle = () => new Promise((resolve) => setTimeout(resolve, 300));
const page = async (body, headers = { 'x-dsh-os': 'skills' }) => {
  const response = await routes['/api/dsh-os/skills'].fetch(new Request('http://x/api', body ? { method: 'POST', headers, body: JSON.stringify(body) } : {}));
  return { status: response.status, ...await response.json() };
};
const skill = (name, extra = {}) => ({ name, description: `Use to ${name}`, guide: '1. Tag.\n2. Run npm run release.', ...extra });

test('a review that spots repeatable work has the builder write a skill', async () => {
  replies.push({ skill: { about: 'Releasing the app' }, judge: { about: 'Release', score: 5, why: 'Done and checked.' } }, { skill: skill('release-app', { here: true }), why: 'Repeatable.' });
  on['session/event'](session, { type: 'turn/end' });
  await settle();
  assert.equal(requests.length, 2);
  const input = requests[1].messages[0].content[0].text;
  assert.match(input, /CALL bash .*npm run release/);
  assert.match(input, /FAILED: missing tag/);
  assert.match(input, /lark-doc: Feishu documents/);
  const data = await page();
  assert.deepEqual(data.learned.map((s) => [s.name, s.workspace]), [['release-app', '/work/demo']]);
  assert.deepEqual(data.others.map((s) => s.name), ['lark-doc']);
  const file = readFileSync(join(home, 'dsh-os', 'skills', 'release-app', 'SKILL.md'), 'utf8');
  assert.match(file, /^---\nname: release-app\ndescription: "Use to release-app"\nworkspace: "\/work\/demo"/);
  assert.ok(!existsSync(join(home, 'skills')), "DSH's own skills folder is left alone");
  assert.match(data.activity[0].why, /Repeatable/);
});

test('an ordinary review does not call the builder', async () => {
  const before = requests.length;
  events.push({ seq: 4, type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'thanks' }] } });
  session.seq = 5;
  replies.push({ skill: null });
  on['session/event'](session, { type: 'turn/end' });
  await settle();
  assert.equal(requests.length, before + 1);
});

test('learned skills reach agents, only where they apply, below every other skill', async () => {
  const [candidate] = await provider.list({ cwd: '/work/demo/sub' });
  assert.equal(candidate.name, 'release-app');
  assert.ok(candidate.rank > 600, 'loses to bundled, user and project skills');
  assert.deepEqual(await provider.list({ cwd: '/elsewhere' }), []);
  assert.match((await provider.get(candidate)).content, /npm run release/);
  assert.equal((await page()).learned[0].uses, 1);
});

test('asking for a skill works, and never takes another skill\'s name', async () => {
  const exec = { agent: { session } };
  replies.push({ skill: skill('lark-doc'), why: 'x' });
  assert.match((await tools.skill_build.execute({ request: 'docs' }, exec)).text, /No skill was saved[\s\S]*already has this name/);
  replies.push({ skill: skill('release-app', { guide: 'Better guide.' }), why: 'Updated.' });
  assert.match((await tools.skill_build.execute({ request: 'improve it' }, exec)).text, /Saved skill release-app/);
  assert.equal((await page()).learned[0].workspace, '/work/demo', 'a change keeps where it applies');
  replies.push({ skill: skill('leaky', { guide: 'password: hunter2hunter2' }) });
  assert.match((await tools.skill_build.execute({ request: 'x' }, exec)).text, /password, key or token/);
});

test('page: read others, edit, archive, restore, delete', async () => {
  assert.equal((await page({ action: 'archive', name: 'release-app' }, {})).status, 403);
  assert.equal((await page({ action: 'read', name: 'lark-doc' })).body, 'global guide');
  assert.equal((await page({ action: 'save', name: 'lark-doc', description: 'x', body: 'y' })).status, 400, 'others cannot be edited');
  const seen = invalidated;
  await page({ action: 'save', name: 'release-app', description: 'Ship it', body: 'Edited.' });
  assert.ok(invalidated > seen, 'the registry hears of changes');
  assert.equal((await page({ action: 'purge', name: 'release-app' })).status, 400, 'must be archived first');
  await page({ action: 'archive', name: 'release-app' });
  assert.deepEqual(await provider.list({ cwd: '/work/demo' }), []);
  await page({ action: 'restore', name: 'release-app' });
  assert.equal((await provider.list({ cwd: '/work/demo' })).length, 1);
  await page({ action: 'archive', name: 'release-app' });
  await page({ action: 'purge', name: 'release-app' });
  assert.ok(!existsSync(join(home, 'dsh-os', 'skills', '.archive', 'release-app')));
  assert.equal((await page({ action: 'archive', name: '../x' })).status, 400, 'no paths as names');
  assert.deepEqual((await page()).learned, []);
});
