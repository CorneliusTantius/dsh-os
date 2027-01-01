// Memory lives in one SQLite file, <DSH_HOME>/dsh-os/memory/memory.db: notes (graph nodes), links (edges),
// full-text search, a history of changes for recovery, how notes were used, and the librarian's activity.
import { chmodSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const FOLDERS = ['Projects', 'Knowledge', 'Preferences', 'Daily', 'Inbox'];

const MAX_CONTENT = 8000;
const MAX_NOTE = 60000;
const DAY = 86400000;

// Best-effort net for obvious credentials; the librarian is also told never to save them.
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

// Words too common to say anything about what a message is about.
const FILLER = new Set(`a about after again all also am an and any are as at be been being build but by can cant come could did do does doing done dont for from get go going got had has have having he her here him his how if im in into is it its just let lets like make me more most my need new no not now of off ok okay on one only or other our out over please really say see she should so some still such sure take than thank thanks that the their them then there these they thing think this those to too up us use used using very want was we well were what when where which while who why will with work working would yeah yep yes you your`.split(' '));

export const hasSecret = (text) => SECRETS.some((pattern) => pattern.test(text));
export const dshHome = () => process.env.DSH_HOME || join(homedir(), '.dsh');
/** Everything dsh-os keeps lives under here, apart from DSH's own folders. */
export const dataDir = () => join(dshHome(), 'dsh-os');
export const today = () => new Date().toLocaleDateString('sv-SE');
export const nameOf = (note) => `${note.folder}/${note.title}`;

export function terms(text) {
  const words = String(text ?? '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words.filter((w) => w.length > 1 && !FILLER.has(w)))];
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

const oneLine = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const linkTargets = (body) => [...new Set([...body.matchAll(/\[\[([^\]|#]+)[^\]]*\]\]/g)]
  .map((m) => m[1].trim().replace(/\.md$/, '').toLowerCase()).filter(Boolean))];
const wanted = (name) => String(name ?? '').trim().replace(/^\[\[|\]\]$/g, '').split('|')[0].replace(/\.md$/, '').trim();

export function openStore(file = join(dataDir(), 'memory', 'memory.db')) {
  mkdirSync(join(file, '..'), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  chmodSync(file, 0o600);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, folder TEXT, title TEXT, summary TEXT, keywords TEXT, workspace TEXT, body TEXT, created TEXT, updated TEXT, archived INTEGER DEFAULT 0);
    CREATE UNIQUE INDEX IF NOT EXISTS notes_name ON notes (folder, title COLLATE NOCASE) WHERE archived = 0;
    CREATE TABLE IF NOT EXISTS links (source INTEGER, target TEXT, PRIMARY KEY (source, target));
    CREATE TABLE IF NOT EXISTS history (id INTEGER PRIMARY KEY AUTOINCREMENT, batch INTEGER, note INTEGER, at INTEGER, actor TEXT, before TEXT);
    CREATE TABLE IF NOT EXISTS usage (note INTEGER, session TEXT, kind TEXT, at INTEGER, why TEXT, PRIMARY KEY (note, session, kind));
    CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, kind TEXT, detail TEXT);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS spend (at INTEGER, role TEXT, provider TEXT, model TEXT, input INTEGER, cached INTEGER, output INTEGER);
    CREATE VIRTUAL TABLE IF NOT EXISTS search USING fts5 (title, summary, keywords, body, tokenize = 'porter unicode61');
  `);

  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const one = (sql, ...args) => db.prepare(sql).get(...args);

  let depth = 0;
  function transaction(work) {
    if (depth) return work();
    db.exec('BEGIN IMMEDIATE');
    depth += 1;
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    } finally {
      depth -= 1;
    }
  }

  /** Keep the search index and outgoing links in step with one row. */
  function reindex(id) {
    run('DELETE FROM search WHERE rowid = ?', id);
    run('DELETE FROM links WHERE source = ?', id);
    const note = one('SELECT * FROM notes WHERE id = ?', id);
    if (!note || note.archived) return;
    run('INSERT INTO search (rowid, title, summary, keywords, body) VALUES (?, ?, ?, ?, ?)', id, note.title, note.summary, note.keywords, note.body);
    for (const target of linkTargets(note.body)) run('INSERT OR IGNORE INTO links (source, target) VALUES (?, ?)', id, target);
  }

  const list = ({ archived = false } = {}) => all('SELECT * FROM notes WHERE archived = ? ORDER BY folder, title COLLATE NOCASE', archived ? 1 : 0);
  const byId = (id) => one('SELECT * FROM notes WHERE id = ?', id);

  /** A live note by "Folder/Title", or by title alone. */
  function find(name) {
    const key = wanted(name).toLowerCase();
    const notes = list();
    return notes.find((n) => nameOf(n).toLowerCase() === key) ?? notes.find((n) => n.title.toLowerCase() === key);
  }

  const newBatch = () => (one('SELECT max(batch) AS n FROM history').n ?? 0) + 1;
  const remember = (before, id, actor, batch) => run(
    'INSERT INTO history (batch, note, at, actor, before) VALUES (?, ?, ?, ?, ?)',
    batch ?? newBatch(), id, Date.now(), actor, before ? JSON.stringify(before) : null,
  );

  /**
   * Create or update one note. `mode` append adds to the body, replace rewrites it.
   * Empty summary, keywords or workspace keep the old value unless `exact` is set.
   */
  function save({ folder, title, content, summary, keywords, workspace, mode = 'append' }, { actor = 'librarian', batch, exact = false } = {}) {
    if (!FOLDERS.includes(folder)) throw new Error(`folder must be one of: ${FOLDERS.join(', ')}`);
    if (mode !== 'append' && mode !== 'replace') throw new Error('mode must be "append" or "replace".');
    const name = cleanTitle(title);
    const body = String(content ?? '').trim();
    if (!body) throw new Error('content is empty.');
    if (body.length > MAX_CONTENT && !exact) throw new Error(`content is over ${MAX_CONTENT} characters; save a shorter note.`);
    const line = oneLine(summary, 160);
    const words = oneLine(keywords, 200);
    if (hasSecret([name, line, words, body].join('\n'))) {
      throw new Error('Not saved: this looks like it contains a password, key or token.');
    }
    return transaction(() => {
      const old = one('SELECT * FROM notes WHERE folder = ? AND title = ? COLLATE NOCASE AND archived = 0', folder, name);
      const next = mode === 'append' && old ? `${old.body}\n\n${body}` : body;
      if (next.length > MAX_NOTE) throw new Error('This note is too large; start a new one and link to it.');
      let id = old?.id;
      if (old) {
        run('UPDATE notes SET summary = ?, keywords = ?, workspace = ?, body = ?, updated = ? WHERE id = ?',
          exact ? line : line || old.summary, exact ? words : words || old.keywords, workspace || old.workspace, next, today(), id);
      } else {
        id = Number(run('INSERT INTO notes (folder, title, summary, keywords, workspace, body, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          folder, name, line, words, workspace ?? '', next, today(), today()).lastInsertRowid);
      }
      remember(old, id, actor, batch);
      reindex(id);
      return { id, created: !old, note: `${folder}/${old?.title ?? name}` };
    });
  }

  function setArchived(id, archived, { actor = 'user', batch } = {}) {
    return transaction(() => {
      const note = byId(id);
      if (!note) throw new Error('No such note.');
      if (!archived && one('SELECT 1 AS x FROM notes WHERE folder = ? AND title = ? COLLATE NOCASE AND archived = 0 AND id != ?', note.folder, note.title, id)) {
        throw new Error(`A note called ${nameOf(note)} already exists.`);
      }
      remember(note, id, actor, batch);
      run('UPDATE notes SET archived = ?, updated = ? WHERE id = ?', archived ? 1 : 0, today(), id);
      reindex(id);
      return nameOf(note);
    });
  }

  /** Forgetting moves a note to the archive, from where it can be restored. */
  function archive(name, options) {
    const note = find(name);
    if (!note) throw new Error(`No note called "${wanted(name)}".`);
    return setArchived(note.id, true, options);
  }

  /** Remove a note and every trace of it, for things that must not be kept. */
  function purge(id) {
    transaction(() => {
      for (const table of ['history', 'usage']) run(`DELETE FROM ${table} WHERE note = ?`, id);
      run('DELETE FROM links WHERE source = ?', id);
      run('DELETE FROM search WHERE rowid = ?', id);
      run('DELETE FROM notes WHERE id = ?', id);
    });
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  }

  /** Edges between live notes. Links to notes that do not exist yet connect once they do. */
  function edges() {
    const notes = list();
    const byName = new Map();
    for (const n of notes) byName.set(n.title.toLowerCase(), n.id);
    for (const n of notes) byName.set(nameOf(n).toLowerCase(), n.id);
    const found = new Map();
    const broken = [];
    const live = new Set(notes.map((n) => n.id));
    for (const { source, target } of all('SELECT source, target FROM links')) {
      if (!live.has(source)) continue;
      const to = byName.get(target);
      if (!to) broken.push({ source, target });
      else if (to !== source) {
        const [a, b] = source < to ? [source, to] : [to, source];
        found.set(`${a}:${b}`, { source: a, target: b });
      }
    }
    return { links: [...found.values()], broken };
  }

  function neighbours(id) {
    const ids = edges().links.flatMap((l) => (l.source === id ? [l.target] : l.target === id ? [l.source] : []));
    return ids.map(byId).filter(Boolean);
  }

  const match = (query) => all(
    'SELECT rowid AS id, snippet(search, 3, \'\', \'\', \'…\', 24) AS snippet, bm25(search, 10.0, 5.0, 5.0, 1.0) AS rank FROM search WHERE search MATCH ? ORDER BY rank',
    query,
  );

  /** Ranked full-text search; each hit also names the notes linked to it. */
  function search(query, limit = 10) {
    const words = terms(query);
    const hits = words.length ? match(words.map((w) => `"${w}"`).join(' OR ')) : list().map((n) => ({ id: n.id, snippet: n.summary }));
    const found = new Set(hits.slice(0, limit).map((h) => h.id));
    return {
      total: hits.length,
      hits: hits.slice(0, limit).map(({ id, snippet }) => ({
        note: byId(id),
        snippet: snippet.replace(/\s+/g, ' ').trim(),
        related: neighbours(id).filter((n) => !found.has(n.id)).map(nameOf).slice(0, 5),
      })),
    };
  }

  /**
   * Notes clearly about `text`: two of its words are in the title, summary or keywords,
   * or one distinctive word is in the title. Body mentions alone do not count.
   */
  function strongMatches(text) {
    const words = terms(text).slice(0, 60);
    const score = new Map();
    for (const word of words) {
      for (const { id } of match(`{title summary keywords} : "${word}"`)) score.set(id, (score.get(id) ?? 0) + 1);
      if (word.length < 6) continue;
      for (const { id } of match(`title : "${word}"`)) score.set(id, (score.get(id) ?? 0) + 1);
    }
    return [...score].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([id]) => byId(id));
  }

  // How notes were used: injected, pointer, read, helped, wrong.
  const mark = (note, session, kind, why = '') => run(
    'INSERT OR REPLACE INTO usage (note, session, kind, at, why) VALUES (?, ?, ?, ?, ?)', note, String(session), kind, Date.now(), oneLine(why, 200),
  );
  const usedIn = (session) => new Set(all("SELECT note FROM usage WHERE session = ? AND kind IN ('injected', 'pointer', 'read')", String(session)).map((r) => r.note));
  function stats(id) {
    const counts = Object.fromEntries(all('SELECT kind, count(*) AS n FROM usage WHERE note = ? GROUP BY kind', id).map((r) => [r.kind, r.n]));
    const lastUsed = one("SELECT max(at) AS at FROM usage WHERE note = ? AND kind IN ('pointer', 'read', 'helped')", id).at;
    const problem = one("SELECT why FROM usage WHERE note = ? AND kind = 'wrong' ORDER BY at DESC LIMIT 1", id)?.why ?? '';
    return { read: counts.read ?? 0, shown: (counts.injected ?? 0) + (counts.pointer ?? 0), helped: counts.helped ?? 0, wrong: counts.wrong ?? 0, lastUsed, problem };
  }

  const getMeta = (key, fallback) => {
    const row = one('SELECT value FROM meta WHERE key = ?', key);
    return row ? JSON.parse(row.value) : fallback;
  };
  const setMeta = (key, value) => (value === undefined
    ? run('DELETE FROM meta WHERE key = ?', key)
    : run('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, JSON.stringify(value)));
  const metaWithPrefix = (prefix) => all('SELECT key, value FROM meta WHERE substr(key, 1, ?) = ?', prefix.length, prefix)
    .map((r) => [r.key.slice(prefix.length), JSON.parse(r.value)]);

  function addActivity(kind, detail) {
    run('INSERT INTO activity (at, kind, detail) VALUES (?, ?, ?)', Date.now(), kind, JSON.stringify(detail));
    run('DELETE FROM activity WHERE id <= (SELECT max(id) FROM activity) - 200');
  }
  const activity = (limit = 30) => all('SELECT at, kind, detail FROM activity ORDER BY id DESC LIMIT ?', limit)
    .map((r) => ({ at: r.at, kind: r.kind, ...JSON.parse(r.detail) }));

  /** Tokens one model call took. `input` includes what was read from the provider's cache. */
  function addSpend(role, { provider, model }, { input, cached, output }) {
    run('INSERT INTO spend (at, role, provider, model, input, cached, output) VALUES (?, ?, ?, ?, ?, ?, ?)', Date.now(), role, provider, model, input, cached, output);
    run('DELETE FROM spend WHERE at < ?', Date.now() - 90 * DAY);
  }
  const spent = (role, days = 7) => ({ days, ...one(`SELECT count(*) AS calls, coalesce(sum(input), 0) AS input, coalesce(sum(cached), 0) AS cached,
    coalesce(sum(output), 0) AS output FROM spend WHERE role = ? AND at > ?`, role, Date.now() - days * DAY) });

  // Held while the librarian works, so that two running apps sharing this file take turns.
  const lockedBy = () => {
    const lock = getMeta('lock');
    return lock && lock.until > Date.now() ? lock.owner : undefined;
  };
  /** Take or renew the lock for `ms`. False while another owner has it. */
  const lock = (owner, ms) => transaction(() => {
    const held = lockedBy();
    if (held && held !== owner) return false;
    setMeta('lock', { owner, until: Date.now() + ms });
    return true;
  });
  const unlock = (owner) => transaction(() => { if (lockedBy() === owner) setMeta('lock', undefined); });

  return {
    db, list, byId, find, save, archive, setArchived, purge, newBatch, edges, neighbours, search, strongMatches,
    mark, usedIn, stats, getMeta, setMeta, metaWithPrefix, addActivity, activity,
    addSpend, spent, lock, unlock, lockedBy,
    close: () => db.close(),
  };
}
