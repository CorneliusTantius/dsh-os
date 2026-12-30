// Skills that dsh-os learned: one <DSH_HOME>/dsh-os/skills/<name>/SKILL.md each. This is deliberately
// not DSH's own skills folder, and nothing here reads or writes any other skill.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, watch, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir, hasSecret, today } from '../memory/store.js';

export const MAX_SKILLS = 30;

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_NAME = 60;
const MAX_DESCRIPTION = 300;
const MAX_BODY = 8000;
const KEPT_VERSIONS = 5;

const isName = (name) => typeof name === 'string' && name.length <= MAX_NAME && NAME.test(name);
const isLink = (path) => {
  try { return lstatSync(path).isSymbolicLink(); } catch { return false; }
};

/** Frontmatter values are one line each; quoted ones are JSON strings, which YAML also reads. */
function parse(name, text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) return undefined;
  const field = (key) => {
    const raw = (new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(match[1])?.[1] ?? '').trim();
    if (!raw.startsWith('"')) return raw;
    try { return String(JSON.parse(raw)); } catch { return raw; }
  };
  const skill = {
    name, description: field('description'), body: match[2].trim(), workspace: field('workspace'),
    created: field('created'), updated: field('updated'), uses: Number(field('uses')) || 0, used: field('used'),
  };
  return skill.description ? skill : undefined;
}

const render = (s) => `---
name: ${s.name}
description: ${JSON.stringify(s.description)}
${s.workspace ? `workspace: ${JSON.stringify(s.workspace)}\n` : ''}created: ${s.created}
updated: ${s.updated}
uses: ${s.uses}
used: ${s.used}
---

${s.body}
`;

export function createSkillStore(root = join(dataDir(), 'skills')) {
  // Archived skills move to .archive; earlier versions of a changed skill stay in .history.
  const archive = join(root, '.archive');
  const history = join(root, '.history');
  mkdirSync(root, { recursive: true, mode: 0o700 });

  const listeners = new Set();
  const changed = () => { for (const fn of listeners) fn(); };

  const dirOf = (name, state) => join(state === 'archived' ? archive : root, name);
  const fileOf = (name, state) => join(dirOf(name, state), 'SKILL.md');

  function readAt(name, state) {
    const file = fileOf(name, state);
    if (isLink(dirOf(name, state)) || isLink(file) || !existsSync(file)) return undefined;
    const skill = parse(name, readFileSync(file, 'utf8'));
    return skill && { ...skill, state };
  }

  function write(skill) {
    const dir = dirOf(skill.name, skill.state);
    const file = fileOf(skill.name, skill.state);
    if (isLink(dir) || isLink(file)) throw new Error('Refusing to follow a symbolic link.');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(`${file}.tmp`, render(skill), { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
  }

  const get = (name) => (isName(name) ? readAt(name, 'on') ?? readAt(name, 'archived') : undefined);

  function list() {
    const names = new Set([root, archive].flatMap((dir) => (existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && isName(e.name)).map((e) => e.name)
      : [])));
    return [...names].sort().map(get).filter(Boolean);
  }

  function keepVersion(skill) {
    const dir = join(history, skill.name);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(join(dir, `${Date.now()}.md`), render(skill), { mode: 0o600 });
    for (const old of readdirSync(dir).sort().slice(0, -KEPT_VERSIONS)) rmSync(join(dir, old), { force: true });
  }

  /** Create a skill, or replace one of the same name. */
  function save({ name, description, body, workspace }) {
    const id = String(name ?? '').trim();
    const line = String(description ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_DESCRIPTION);
    const text = String(body ?? '').trim();
    if (!isName(id)) throw new Error('name must be short lowercase words joined by dashes.');
    if (!line) throw new Error('description is empty.');
    if (!text) throw new Error('the guide is empty.');
    if (text.length > MAX_BODY) throw new Error(`the guide is over ${MAX_BODY} characters; make it shorter.`);
    if (hasSecret(`${line}\n${text}`)) throw new Error('Not saved: this looks like it contains a password, key or token.');
    const old = get(id);
    if (!old && list().length >= MAX_SKILLS) throw new Error(`there are already ${MAX_SKILLS} skills; archive or delete some first.`);
    if (old) keepVersion(old);
    write({
      name: id, description: line, body: text, state: old?.state ?? 'on', workspace: workspace ?? old?.workspace ?? '',
      created: old?.created || today(), updated: today(), uses: old?.uses ?? 0, used: old?.used ?? '',
    });
    changed();
    return { name: id, created: !old };
  }

  /** 'on' is offered to agents; 'archived' is kept but hidden from them. */
  function setState(name, state) {
    if (!['on', 'archived'].includes(state)) throw new Error('Unknown state.');
    const skill = get(name);
    if (!skill) throw new Error('No such skill.');
    if (skill.state === state) return;
    if (existsSync(dirOf(name, state))) throw new Error(`There is already a folder in the way: ${dirOf(name, state)}`);
    mkdirSync(state === 'archived' ? archive : root, { recursive: true, mode: 0o700 });
    renameSync(dirOf(name, skill.state), dirOf(name, state));
    changed();
  }

  function purge(name) {
    if (get(name)?.state !== 'archived') throw new Error('Archive the skill first.');
    rmSync(dirOf(name, 'archived'), { recursive: true, force: true });
    rmSync(join(history, name), { recursive: true, force: true });
    changed();
  }

  /** The skills an agent working in `cwd` is offered. */
  const offered = (cwd) => list().filter((s) => s.state === 'on' && (!s.workspace || cwd === s.workspace || cwd?.startsWith(`${s.workspace}/`)));

  function used(name) {
    const skill = get(name);
    if (skill) write({ ...skill, uses: skill.uses + 1, used: today() });
  }

  /** Pick up files edited by hand. Returns a function that stops watching. */
  function follow() {
    try {
      const watcher = watch(root, { recursive: true }, changed);
      watcher.on('error', () => {});
      watcher.unref?.();
      return () => watcher.close();
    } catch {
      return () => {}; // Without watching, hand edits show after a restart.
    }
  }

  return { get, list, save, setState, purge, offered, used, follow, onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
}
