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
    spent: store.spent('librarian'),
    scores: librarian.judge.scores(),
    habits: librarian.judge.habits(),
    busy: librarian.busy(),
  };
}

/** One action from the page. Returns a short message to show, if any. */
/** Every model DSH can reach, and the one picked for each of our two agents. */
async function models(ctx, store) {
  const found = [];
  for (const provider of ctx.llm.listProviders()) {
    try {
      for (const model of await ctx.llm.listModels(provider.id)) {
        found.push({ provider: provider.id, providerName: provider.name, model: model.id, name: model.name });
      }
    } catch { /* A provider that cannot list its models is left out. */ }
  }
  return { models: found, picked: { librarian: store.getMeta('model:librarian') ?? null, builder: store.getMeta('model:builder') ?? null } };
}

export function act(store, librarian, body, ctx) {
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
    case 'models': return models(ctx, store);
    case 'set-model': {
      if (!['librarian', 'builder'].includes(body.role)) throw new Error('Unknown role.');
      const picked = typeof body.provider === 'string' && typeof body.model === 'string' && body.provider && body.model;
      store.setMeta(`model:${body.role}`, picked ? { provider: body.provider, model: body.model } : undefined);
      return { message: picked ? `Using ${body.model}.` : "Using the chat's model." };
    }
    // The app's look reports what a DSH update broke. Only news is passed on.
    case 'theme-report': {
      const problems = (Array.isArray(body.problems) ? body.problems : []).slice(0, 40).map((p) => String(p).slice(0, 200));
      const known = store.getMeta('theme-check')?.problems ?? [];
      store.setMeta('theme-check', { at: Date.now(), problems });
      if (problems.every((p) => known.includes(p))) return {};
      store.addActivity('theme', { error: `DSH no longer has: ${problems.join(', ')}. Ask the agent to update dsh-os.` });
      return { message: 'A DSH update broke part of the dsh-os look. See Activity on the Memory page.' };
    }
    case 'habit': librarian.judge.setHabit(body.id, body.state); return { message: body.state === 'on' ? 'Applied to new chats.' : 'Switched off.' };
    case 'forget-habit': librarian.judge.removeHabit(body.id); return { message: 'Removed.' };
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
          return json(await act(store, librarian, await request.json(), ctx));
        } catch (error) {
          return json({ error: error.message }, 400);
        }
      },
    }));
  });
}
