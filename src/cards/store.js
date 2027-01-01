// Saved cards: one <DSH_HOME>/dsh-os/cards/<id>.json each, and the API the browser half uses.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir } from '../memory/store.js';

export const CARDS_PATH = '/api/dsh-os/cards';
const MAX = { cards: 200, code: 60000, values: 60000 };

const isId = (id) => typeof id === 'string' && /^[a-f0-9]{20}$/.test(id);
const line = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

export function createCardStore(dir = join(dataDir(), 'cards')) {
  const fileOf = (id) => join(dir, `${id}.json`);

  /** Newest first. Files that cannot be read are left out. */
  function list() {
    let names = [];
    try { names = readdirSync(dir); } catch { /* nothing saved yet */ }
    return names.filter((name) => name.endsWith('.json') && isId(name.slice(0, -5))).flatMap((name) => {
      try {
        const card = JSON.parse(readFileSync(join(dir, name), 'utf8'));
        return typeof card.code === 'string' ? [{ ...card, id: name.slice(0, -5) }] : [];
      } catch { return []; }
    }).sort((a, b) => b.at - a.at);
  }

  /** The same card saved twice is one card, with the latest values. */
  function save({ code, title, values, session }) {
    if (typeof code !== 'string' || !code.trim()) throw new Error('There is no card to save.');
    if (code.length > MAX.code) throw new Error('This card is too large to save.');
    const filled = values && typeof values === 'object' && !Array.isArray(values) ? values : {};
    if (JSON.stringify(filled).length > MAX.values) throw new Error('What you typed in this card is too long to save.');
    const id = createHash('sha256').update(code).digest('hex').slice(0, 20);
    const others = list().filter((card) => card.id !== id);
    if (others.length >= MAX.cards) throw new Error(`You can keep up to ${MAX.cards} bookmarks. Remove one first.`);
    const card = { title: line(title, 200) || 'Untitled card', code, values: filled, session: line(session, 200), at: Date.now() };
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(`${fileOf(id)}.tmp`, JSON.stringify(card), { mode: 0o600 });
    renameSync(`${fileOf(id)}.tmp`, fileOf(id));
  }

  function remove(id) {
    if (!isId(id)) throw new Error('No such card.');
    rmSync(fileOf(id), { force: true });
  }

  return { list, save, remove };
}

export function serveCards(ctx, store = createCardStore()) {
  const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
  const act = (body) => {
    if (body.action === 'save') store.save(body);
    else if (body.action === 'remove') store.remove(body.id);
    else throw new Error('Unknown action.');
  };
  ctx.inject(['connection'], (scope) => {
    scope.effect(() => scope.connection.fetch.register({
      path: CARDS_PATH,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          if (request.method === 'POST') {
            // Another site cannot set this header without the browser asking permission first.
            if (request.headers.get('x-dsh-os') !== 'cards') return json({ error: 'Not allowed.' }, 403);
            act(await request.json());
          }
          return json({ cards: store.list() });
        } catch (error) {
          return json({ error: error.message }, 400);
        }
      },
    }));
  });
}
