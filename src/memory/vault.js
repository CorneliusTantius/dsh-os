// The Obsidian vault: plain Markdown under <DSH_HOME>/memory, versioned with local git.
import { execFile } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const FOLDERS = ['Projects', 'Knowledge', 'Preferences', 'Daily', 'Inbox'];

const MAX_CONTENT = 8000;
const MAX_NOTE = 60000;
const INDEX_START = '<!-- index:start -->';
const INDEX_END = '<!-- index:end -->';

// Best-effort net for obvious credentials; the agent is also told never to save them.
const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(sk|rk|pk)-[A-Za-z0-9_-]{20,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /\b(password|passwd|secret|api[_ -]?key|access[_ -]?token)\b\s*[:=]\s*\S{6,}/i,
];

export function vaultDir() {
  return join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'memory');
}

/** A note title that is safe as a file name and as a [[wikilink]]. */
export function cleanTitle(title) {
  const clean = String(title ?? '')
    .replace(/[\\/:*?"<>|#^[\]\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 80)
    .trim();
  if (!clean) throw new Error('The title has no usable characters.');
  return clean;
}

const isLink = (path) => {
  try { return lstatSync(path).isSymbolicLink(); } catch { return false; }
};

/** Path of one note, refusing symlinks that could lead writes out of the vault. */
function notePath(folder, title) {
  if (!FOLDERS.includes(folder)) throw new Error(`folder must be one of: ${FOLDERS.join(', ')}`);
  const dir = join(vaultDir(), folder);
  const path = join(dir, `${cleanTitle(title)}.md`);
  if (isLink(dir) || isLink(path)) throw new Error('Refusing to follow a symbolic link in the vault.');
  return path;
}

function writeAtomic(path, text) {
  const temp = `${path}.tmp`;
  writeFileSync(temp, text, { mode: 0o600 });
  renameSync(temp, path);
}

export function ensureVault() {
  const root = vaultDir();
  for (const dir of [root, ...FOLDERS.map((f) => join(root, f))]) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const home = join(root, 'Home.md');
  if (!existsSync(home)) {
    writeAtomic(home, `# Home\n\nWhat the agent remembers. Text outside the index markers is yours to edit.\n\n## Index\n\n${INDEX_START}\n${INDEX_END}\n`);
  }
}

export function listNotes() {
  const notes = [];
  for (const folder of FOLDERS) {
    const dir = join(vaultDir(), folder);
    if (!existsSync(dir) || isLink(dir)) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
      notes.push({ folder, title: entry.name.slice(0, -3), path: join(dir, entry.name) });
    }
  }
  return notes.sort((a, b) => a.folder.localeCompare(b.folder) || a.title.localeCompare(b.title));
}

export const readText = (path) => readFileSync(path, 'utf8');

const summaryOf = (text) => (/^summary:[ \t]*(.*)$/m.exec(text)?.[1] ?? '').trim();

function rebuildIndex() {
  const home = join(vaultDir(), 'Home.md');
  const text = readText(home);
  const start = text.indexOf(INDEX_START);
  const end = text.indexOf(INDEX_END);
  if (start < 0 || end < start) return; // The user removed the markers; leave Home.md alone.
  const lines = listNotes().map(({ folder, title, path }) => {
    const summary = summaryOf(readText(path));
    return `- [[${folder}/${title}|${title}]] (${folder})${summary ? `: ${summary}` : ''}`;
  });
  writeAtomic(home, `${text.slice(0, start + INDEX_START.length)}\n${lines.join('\n')}${lines.length ? '\n' : ''}${text.slice(end)}`);
}

const git = (...args) => new Promise((resolve) => {
  execFile('git', ['-C', vaultDir(), '-c', 'user.name=DSH memory', '-c', 'user.email=memory@localhost',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { timeout: 10000 }, (error) => resolve(!error));
});

async function commit(message) {
  if (!existsSync(join(vaultDir(), '.git')) && !(await git('init', '-q'))) return false;
  return (await git('add', '-A')) && git('commit', '-q', '--allow-empty', '-m', message);
}

let queue = Promise.resolve();

/** Create or update one note. Writes are serialized so chats cannot clobber each other. */
export function saveNote({ folder, title, content, summary, mode = 'append' }) {
  const run = async () => {
    const body = String(content ?? '').trim();
    const line = String(summary ?? '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (!body) throw new Error('content is empty.');
    if (body.length > MAX_CONTENT) throw new Error(`content is over ${MAX_CONTENT} characters; save a shorter note.`);
    if (mode !== 'append' && mode !== 'replace') throw new Error('mode must be "append" or "replace".');
    if (SECRETS.some((pattern) => pattern.test(`${title}\n${line}\n${body}`))) {
      throw new Error('Not saved: this looks like it contains a password, key or token.');
    }
    ensureVault();
    const path = notePath(folder, title);
    const existing = existsSync(path) ? readText(path) : null;
    const today = new Date().toLocaleDateString('sv-SE');
    const old = existing?.replace(/^---\n[\s\S]*?\n---\n+/, '').trim() ?? '';
    const next = mode === 'append' && old ? `${old}\n\n${body}` : body;
    if (next.length > MAX_NOTE) throw new Error('This note is too large; start a new one and link to it.');
    const created = /^created:[ \t]*(.*)$/m.exec(existing ?? '')?.[1] ?? today;
    const keptSummary = line || summaryOf(existing ?? '');
    // Commit hand edits first, so replacing a note never loses them.
    if (existing !== null) await commit('Keep edits made outside the agent');
    writeAtomic(path, `---\ncreated: ${created}\nupdated: ${today}\nsummary: ${keptSummary}\n---\n\n${next}\n`);
    rebuildIndex();
    const versioned = await commit(`${existing === null ? 'Add' : 'Update'} ${folder}/${cleanTitle(title)}`);
    return { created: existing === null, note: `${folder}/${cleanTitle(title)}`, versioned };
  };
  const result = queue.then(run);
  queue = result.catch(() => {});
  return result;
}

export function readNote(name) {
  const wanted = String(name ?? '').trim().replace(/^\[\[|\]\]$/g, '').split('|')[0].replace(/\.md$/, '');
  if (wanted === 'Home') { ensureVault(); return readText(join(vaultDir(), 'Home.md')); }
  const note = listNotes().find((n) => `${n.folder}/${n.title}` === wanted)
    ?? listNotes().find((n) => n.title.toLowerCase() === wanted.toLowerCase());
  if (!note) throw new Error(`No note called "${wanted}". Use memory_search to find it.`);
  return readText(note.path);
}

export function searchNotes(query, limit = 20) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const hits = [];
  for (const note of listNotes()) {
    const text = readText(note.path);
    const haystack = `${note.folder}/${note.title}\n${text}`.toLowerCase();
    const score = words.filter((w) => haystack.includes(w)).length;
    if (words.length && !score) continue;
    const match = text.split('\n').find((l) => words.some((w) => l.toLowerCase().includes(w)));
    hits.push({ score, line: `${note.folder}/${note.title} — ${(match ?? summaryOf(text)).trim().slice(0, 200)}` });
  }
  hits.sort((a, b) => b.score - a.score);
  return { lines: hits.slice(0, limit).map((h) => h.line), total: hits.length };
}
