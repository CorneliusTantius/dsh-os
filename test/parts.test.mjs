// Follows docs/parts like a reader would: builds each part on its own from the docs and starts it.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'dsh-os-parts-'));
process.env.DSH_HOME = join(home, 'home');
const disposers = [];
after(() => { for (const fn of disposers) fn(); rmSync(home, { recursive: true, force: true }); });

const blocks = (page) => [...readFileSync(join(root, 'docs/parts', page), 'utf8')
  .matchAll(/^```(\w+) title=(\S+)( optional)?\n([\s\S]*?)^```$/gm)]
  .map(([, lang, title, optional, text]) => ({ lang, title, optional: Boolean(optional), text }));

function patch(file, diff) {
  const lines = diff.trimEnd().split('\n');
  const side = (drop) => lines.filter((l) => l[0] !== drop).map((l) => `${l.slice(1)}\n`).join('');
  const text = readFileSync(file, 'utf8');
  assert.equal(text.split(side('+')).length, 2, `${file} has the lines to replace once`);
  writeFileSync(file, text.replace(side('+'), () => side('-')));
}

function make(part, { optional = false } = {}) {
  const dir = join(home, `${part}${optional ? '-optional' : ''}`);
  mkdirSync(dir);
  const put = ({ title, text }) => writeFileSync(join(dir, title), text);
  blocks('README.md').forEach(put);
  const page = blocks(`${part}.md`);
  for (const path of page.find((b) => b.title === 'copy').text.trim().split('\n')) {
    assert.ok(existsSync(join(root, path)), path);
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    cpSync(join(root, path), join(dir, path), { recursive: true });
  }
  page.filter((b) => b.lang === 'js' || b.lang === 'json').forEach(put);
  page.filter((b) => b.lang === 'diff' && (optional || !b.optional)).forEach((b) => patch(join(dir, b.title), b.text));
  const build = page.find((b) => b.title === 'build');
  if (build) execFileSync(process.execPath, build.text.trim().split(' ').slice(1), { cwd: dir });
  return dir;
}

/** Starts the host half and returns what it registered. */
async function startHost(dir) {
  const seen = { contexts: [], sections: [], tools: [], paths: [] };
  const ctx = {
    effect: (fn) => { const stop = fn(); if (stop) disposers.push(stop); },
    on: () => {},
    get: () => undefined,
    inject: ([name], fn) => {
      if (name === 'connection') fn({ effect: (run) => run(), connection: { fetch: { register: (r) => { seen.paths.push(r.path); } } } });
    },
    systemPrompt: { context: (c) => seen.contexts.push(c.name), section: (s) => seen.sections.push(s.name) },
    tools: { register: (t) => seen.tools.push(t.name) },
    llm: {},
  };
  const host = await import(pathToFileURL(join(dir, 'host.js')));
  for (const name of host.inject ?? []) assert.ok(ctx[name], name);
  host.apply(ctx);
  return seen;
}

/** Starts the page half and returns the places it registered in. */
function startClient(dir) {
  const places = [];
  const styles = [];
  const head = { appendChild: (s) => styles.push(s.textContent), addEventListener: () => {}, removeEventListener: () => {} };
  const document = { head, styleSheets: [], createElement: () => ({ dataset: {}, remove: () => {} }) };
  const React = new Proxy({}, { get: () => function part() { return {}; } });
  const require = () => React;
  const ctx = {
    get: () => undefined,
    effect: (fn) => fn(),
    theme: { overrideTokens: (name, tokens) => { places.push(`colors:${name}`); assert.ok(Object.keys(tokens).length); } },
    slots: { inject: (name, fn) => fn(), register: (slot) => places.push([slot.name, slot.key].filter(Boolean).join(':')) },
  };
  let loaded;
  const code = readFileSync(join(dir, 'client.js'), 'utf8');
  new Function('window', 'document', 'MutationObserver', code)(
    { __ModuleLoader__: { load: (m) => { loaded = m; } } }, document, class { observe() {} disconnect() {} });
  assert.equal(loaded.id, '@local/my-plugin');
  assert.doesNotMatch(code, /__FONT:/);
  const plugin = loaded.factory(require);
  for (const name of plugin.inject) assert.ok(ctx[name], name);
  plugin.apply(ctx);
  assert.ok(styles.join('').length > 1000);
  return places.sort();
}

test('theme', async () => {
  const dir = make('theme');
  await startHost(dir);
  assert.deepEqual(startClient(dir), ['colors:@local/my-plugin', 'conversation.hero.brand.mark', 'conversation.hero.headline', 'sidebar.brand.name']);
});

test('cards', async () => {
  const dir = make('cards');
  assert.deepEqual(await startHost(dir), { contexts: ['dsh-os:cards'], sections: [], tools: [], paths: ['/api/dsh-os/cards'] });
  assert.deepEqual(startClient(dir), ['conversation.chat.assistant-actions', 'conversation.chat.markdown.fence:ui', 'main:dsh-os-bookmarks', 'sidebar.panellist']);
});

test('mermaid', async () => {
  const dir = make('mermaid');
  await startHost(dir);
  assert.deepEqual(startClient(dir), ['conversation.chat.markdown.fence:mermaid']);
  let chunk;
  const load = { __ModuleLoader__: { load: (m) => { chunk = m; } } };
  new Function('window', readFileSync(join(dir, 'client.mermaid.js'), 'utf8'))(load);
  assert.deepEqual([chunk.id, chunk.chunk], ['@local/my-plugin', 'client.mermaid.js']);
});

test('style', async () => {
  const dir = make('style');
  assert.deepEqual((await startHost(dir)).contexts, ['dsh-os:style']);
  assert.equal(JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).dsh.client, undefined);
  assert.doesNotMatch((await import(pathToFileURL(join(dir, 'src/style/index.js')))).STYLE, /card whenever/);
});

test('memory, with judge and skills', async () => {
  const dir = make('memory');
  const seen = await startHost(dir);
  assert.deepEqual(seen.tools.sort(), ['memory_read', 'memory_remember', 'memory_search', 'skill_build']);
  assert.deepEqual(seen.paths.sort(), ['/api/dsh-os/memory', '/api/dsh-os/skills']);
  assert.deepEqual(startClient(dir), ['main:dsh-os-memory', 'main:dsh-os-skills', 'sidebar.panellist', 'sidebar.panellist']);
});

test('memory without learned skills', async () => {
  const dir = make('memory', { optional: true });
  const edit = (file, from, to = '') => {
    const text = readFileSync(join(dir, file), 'utf8');
    assert.match(text, from);
    writeFileSync(join(dir, file), text.replace(from, to));
  };
  edit('src/memory/index.js', /^ {2}ctx\.tools\.register\(\{\n {4}name: 'skill_build'[\s\S]*?^ {2}\}\);\n/m);
  edit('entry.js', /^.*installSkillsPage.*\n/m);
  execFileSync(process.execPath, ['build.mjs', 'src/ui/client.js', 'src/memory/client.js', 'entry.js'], { cwd: dir });
  const seen = await startHost(dir);
  assert.deepEqual(seen.tools.sort(), ['memory_read', 'memory_remember', 'memory_search']);
  assert.deepEqual(startClient(dir), ['main:dsh-os-memory', 'sidebar.panellist']);
});

test('files and links named in the docs exist', () => {
  const pages = readdirSync(join(root, 'docs/parts'));
  for (const page of pages) {
    const text = readFileSync(join(root, 'docs/parts', page), 'utf8');
    for (const [, path] of text.matchAll(/`((?:src|vendor|fonts)\/[\w./-]*)`/g)) assert.ok(existsSync(join(root, path)), `${page}: ${path}`);
    for (const [, link, anchor] of text.matchAll(/\]\(([\w./-]+\.md)(?:#([\w-]+))?\)/g)) {
      const target = join(root, 'docs/parts', link);
      assert.ok(existsSync(target), `${page}: ${link}`);
      const headings = [...readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm)].map(([, h]) => h.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s/g, '-'));
      if (anchor) assert.ok(headings.includes(anchor), `${page}: ${link}#${anchor}`);
    }
  }
});
