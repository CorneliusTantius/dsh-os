# Cards

Lets the agent answer with interactive cards: diagrams, slides, charts, tables and forms. Includes the **Show me** button and the **Bookmarks** page. More in [DETAIL.md](../DETAIL.md#cards).

Start with the [starter](README.md#starter).

## Copy

```text title=copy
src/ui/client.js
src/cards/
vendor/LICENSE-dsh
```

## Edit

Two helpers come from the Memory part. Put them in the files instead.

`src/cards/index.js`

```diff title=src/cards/index.js
-import { isSubagent } from '../memory/librarian.js';
+const isSubagent = (session) => session.header.origin === 'subagent' || session.header.delegationDepth > 0;
```

`src/cards/store.js`

```diff title=src/cards/store.js
-import { dataDir } from '../memory/store.js';
+import { homedir } from 'node:os';
+const dataDir = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'dsh-os');
```

`host.js`

```js title=host.js
import { applyCards } from './src/cards/index.js';
import { serveCards } from './src/cards/store.js';

export const inject = ['systemPrompt'];

export function apply(ctx) {
  applyCards(ctx);
  serveCards(ctx);
}
```

`entry.js`

```js title=entry.js
return {
  inject: ['slots'],
  apply(ctx) {
    const React = require('react');
    const { createPortal } = require('react-dom');
    installCards(ctx, React, createUi(React, createPortal), createPortal);
    ctx.effect(() => {
      const style = document.createElement('style');
      style.textContent = UI_CSS + CARD_CSS;
      document.head.appendChild(style);
      return () => style.remove();
    });
  },
};
```

## Build

```sh title=build
node build.mjs src/ui/client.js src/cards/spec.js src/cards/page.js src/cards/client.js entry.js
```

## Change it

- What the agent is told: `CARDS` in `src/cards/index.js`. It makes cards the default for longer answers and adds about 1,300 tokens to each chat. Soften it if you want cards less often.
- Without **Show me**: remove the last `ctx.slots.inject` in `src/cards/client.js`.
- Bookmarks are saved in `~/.dsh/dsh-os/cards/`. Change the folder in `dataDir`.
