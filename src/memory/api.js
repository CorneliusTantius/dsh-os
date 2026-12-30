// The Memory page's data and actions, behind the app's own authentication.
import { nameOf } from './store.js';

export const API_PATH = '/api/dsh-os/memory';

export function snapshot(store, librarian) {
  const note = (n) => ({ ...n, name: nameOf(n), stats: store.stats(n.id) });
  return {
    notes: store.list().map(note),
    archived: store.list({ archived: true }).map(note),
    links: store.edges().links,
    activity: store.activity(40),
    busy: librarian.busy(),
  };
}

/** One action from the page. Returns a short message to show, if any. */
export function act(store, librarian, body) {
  switch (body.action) {
    case 'save': {
      const current = store.byId(body.id);
      if (!current || current.archived) throw new Error('No such note.');
      store.save({
        folder: current.folder, title: current.title, summary: body.summary, keywords: body.keywords, content: body.content, mode: 'replace',
      }, { actor: 'user', exact: true });
      return { message: 'Saved.' };
    }
    case 'archive': return { message: `Archived ${store.setArchived(body.id, true)}.` };
    case 'restore': return { message: `Restored ${store.setArchived(body.id, false)}.` };
    case 'purge': {
      const current = store.byId(body.id);
      if (!current?.archived) throw new Error('Archive the note first.');
      store.purge(body.id);
      return { message: `Deleted ${nameOf(current)} for good.` };
    }
    case 'tidy':
      librarian.tidy().catch(() => {}); // Runs in the background; the page shows the result.
      return { message: 'Tidying…' };
    case 'search': return { ids: store.search(body.query, 100).hits.map((h) => h.note.id) };
    default: throw new Error('Unknown action.');
  }
}

export function registerApi(ctx, store, librarian) {
  const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
  // Skipped in profiles without a browser connection.
  ctx.inject(['connection'], (scope) => {
    scope.effect(() => scope.connection.fetch.register({
      path: API_PATH,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          if (request.method !== 'POST') return json(snapshot(store, librarian));
          // Another site cannot set this header without the browser asking permission first.
          if (request.headers.get('x-dsh-os') !== 'memory') return json({ error: 'Not allowed.' }, 403);
          return json(act(store, librarian, await request.json()));
        } catch (error) {
          return json({ error: error.message }, 400);
        }
      },
    }));
  });
}
