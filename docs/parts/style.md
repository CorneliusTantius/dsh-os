# Style

Tells every agent, in any preset, to keep replies short: at most 300 words, result first. Subagents are left out.

It has no page half, so it needs less than the other parts. Start with `cordis.patch.yml` from the [starter](README.md#starter), and use this `package.json`:

```json title=package.json
{
  "name": "@local/my-plugin",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": { "dsh": "^0.4.0-rc.2" },
  "exports": {
    ".": "./host.js",
    "./package.json": "./package.json"
  },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}
```

## Copy

```text title=copy
src/style/index.js
```

## Edit

One helper comes from the Memory part, and one rule asks for cards. If you also use [Cards](cards.md), keep that rule as it is.

`src/style/index.js`

```diff title=src/style/index.js
-import { isSubagent } from '../memory/librarian.js';
+const isSubagent = (session) => session.header.origin === 'subagent' || session.header.delegationDepth > 0;
```

```diff title=src/style/index.js
-- Show, do not write: answer with an interactive card whenever the answer is more than about two sentences. Lists and tables in text come second, paragraphs last. Where cards are not available, use a \`\`\`mermaid block for diagrams.
+- Show, do not write: use lists and tables before paragraphs.
```

`host.js`

```js title=host.js
import { applyStyle } from './src/style/index.js';

export const inject = ['systemPrompt'];

export function apply(ctx) {
  applyStyle(ctx);
}
```

There is nothing to build.

## Change it

The wording is `STYLE` in `src/style/index.js`.
