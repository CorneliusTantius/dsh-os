# Memory

Notes that last across chats, written by a background librarian, with a **Memory** page. How it works is in [DETAIL.md](../DETAIL.md#memory).

[Judge](judge.md) and [Skills](skills.md) come with it: the librarian does their work in the same request.

Start with the [starter](README.md#starter).

## Copy

```text title=copy
src/ui/client.js
src/memory/
src/judge/
src/skills/
vendor/LICENSE-dsh
```

`host.js`

```js title=host.js
export { apply, inject } from './src/memory/index.js';
```

`entry.js`

```js title=entry.js
return {
  inject: ['slots'],
  apply(ctx) {
    const React = require('react');
    const ui = createUi(React, require('react-dom').createPortal);
    installMemoryPage(ctx, React, ui);
    installSkillsPage(ctx, React, ui);
    ctx.effect(() => {
      const style = document.createElement('style');
      style.textContent = UI_CSS;
      document.head.appendChild(style);
      return () => style.remove();
    });
  },
};
```

## Build

```sh title=build
node build.mjs src/ui/client.js src/memory/client.js src/skills/client.js entry.js
```

## Without learned skills

Remove the `installSkillsPage` line from `entry.js` and `src/skills/client.js` from the build command, then make this edit. Keep the other files in `src/skills/`, which the librarian still loads.

`src/memory/index.js`

```diff title=src/memory/index.js optional
-import { registerSkillsApi, startSkills } from '../skills/index.js';
```

```diff title=src/memory/index.js optional
-  const skills = startSkills(ctx);
-  const librarian = startLibrarian(ctx, store, { idleMinutes: config?.idleMinutes, skills });
-  registerSkillsApi(ctx, store, skills, librarian.busy);
+  const librarian = startLibrarian(ctx, store, { idleMinutes: config?.idleMinutes });
```

Also remove the whole `ctx.tools.register({ name: 'skill_build', ... });` call further down.

## Good to know

- Reviews use your model and cost tokens: one request after a chat has been quiet for 5 minutes. Pick a cheaper model on the **Memory** page.
- Notes are in `~/.dsh/dsh-os/memory/memory.db`. Change the folder in `dataDir` in `src/memory/store.js`. There is no backup, so copy that folder if the notes matter to you.
- What the librarian is told is at the top of `src/memory/librarian.js`.
