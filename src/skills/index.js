// Offers learned skills to agents through DSH's skill registry, and serves the Skills page.
import { createSkillStore } from './store.js';

export const PROVIDER = 'dsh-os';
export const API_PATH = '/api/dsh-os/skills';

// Lower rank wins a name clash, so every other skill beats a learned one.
const RANK = 900;

const summary = (s) => ({
  name: s.name, description: s.description, invocation: { modelInvocable: true, userInvocable: true }, source: PROVIDER, provider: PROVIDER,
});

export function startSkills(ctx) {
  const skills = createSkillStore();
  ctx.effect(() => skills.follow());
  let registry;

  ctx.inject(['skills'], (scope) => {
    registry = scope.skills;
    scope.effect(() => scope.skills.registerProvider((control) => {
      const stop = skills.onChange(() => control.invalidate());
      control.signal.addEventListener('abort', stop, { once: true });
      return {
        name: PROVIDER,
        list: async ({ cwd }) => skills.offered(cwd).map((s) => ({ ...summary(s), rank: RANK, locator: s.name })),
        get: async (candidate) => {
          const s = skills.get(candidate.locator);
          if (!s || s.state !== 'on') return undefined;
          skills.used(s.name);
          return { ...summary(s), content: s.body };
        },
      };
    }));
  });

  /** A live agent decides which skills are visible, since presets add their own. */
  const lookup = (session) => {
    const agents = ctx.get?.('agents');
    const agent = session ? agents?.get(session.id) : agents?.list().at(-1);
    const cwd = session?.header.cwd ?? agent?.session?.header.cwd;
    return { ...cwd ? { cwd } : {}, ...agent ? { scope: agent } : {} };
  };

  /** Skills that are not ours, for display and to avoid repeating them. Read only. */
  const others = async (session) => {
    if (!registry) return [];
    const found = await registry.list(lookup(session));
    return found.filter((s) => s.provider !== PROVIDER);
  };

  return { skills, others, read: (name) => registry?.get(name, lookup()), available: () => Boolean(registry) };
}

export function registerSkillsApi(ctx, store, { skills, others, read }, busy) {
  const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

  async function act(body) {
    switch (body.action) {
      case 'save': {
        const old = skills.get(body.name);
        if (!old) throw new Error('No such skill.');
        skills.save({ name: old.name, description: body.description, body: body.body });
        return { message: 'Saved.' };
      }
      case 'archive': skills.setState(body.name, 'archived'); return { message: `Archived ${body.name}.` };
      case 'restore': skills.setState(body.name, 'on'); return { message: `Restored ${body.name}.` };
      case 'purge': skills.purge(body.name); return { message: `Deleted ${body.name} for good.` };
      // Another source's skill, shown as it is. There is deliberately no action that changes one.
      case 'read': return { body: (await read(body.name))?.content ?? '' };
      default: throw new Error('Unknown action.');
    }
  }

  ctx.inject(['connection'], (scope) => {
    scope.effect(() => scope.connection.fetch.register({
      path: API_PATH,
      methods: ['GET', 'POST'],
      requestBody: 'buffered',
      fetch: async (request) => {
        try {
          if (request.method !== 'POST') {
            return json({
              learned: skills.list(),
              others: (await others()).map(({ name, description, source }) => ({ name, description, source })),
              activity: store.activity(200).filter((a) => a.kind === 'skill').slice(0, 30),
              spent: store.spent('builder'),
              busy: busy(),
            });
          }
          // Another site cannot set this header without the browser asking permission first.
          if (request.headers.get('x-dsh-os') !== 'skills') return json({ error: 'Not allowed.' }, 403);
          return json(await act(await request.json()));
        } catch (error) {
          return json({ error: error.message }, 400);
        }
      },
    }));
  });
}
