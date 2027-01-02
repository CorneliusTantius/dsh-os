# Use one part on its own

dsh-os is one plugin made of several parts. To use only some of them, copy their files into a small plugin of your own.

| Part | Works alone | Needs |
|---|---|---|
| [Theme](theme.md) | Yes | Nothing else |
| [Cards](cards.md) | Yes, after two small edits | Shared controls |
| [Mermaid](mermaid.md) | Yes, after one small edit | Shared controls |
| [Style](style.md) | Yes, after one small edit | Nothing else |
| [Memory](memory.md) | Yes | Shared controls, and the Judge and Skills files |
| [Judge](judge.md) | No | Memory |
| [Skills](skills.md) | No | Memory |

"Shared controls" is `src/ui/client.js`: the buttons, lists and dialogs the parts draw with.

Do not run a copied part next to the full dsh-os plugin. Both would register the same things.

## Starter

Make a folder with these files, then follow the page of the part you want. Rename `@local/my-plugin` if you like, but use the same name everywhere.

`package.json`

```json title=package.json
{
  "name": "@local/my-plugin",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": { "dsh": "^0.4.0-rc.2" },
  "exports": {
    ".": "./host.js",
    "./client": "./client.js",
    "./package.json": "./package.json"
  },
  "dsh": {
    "bundle": { "patch": "./cordis.patch.yml" },
    "client": {
      "platform": "web",
      "immediately": true,
      "inject": [
        "@deepseek-ai/dsh-client-ui-theme",
        "@deepseek-ai/dsh-client-ui-conversation",
        "@deepseek-ai/dsh-client-ui-sidebar"
      ]
    }
  }
}
```

`cordis.patch.yml`

```yaml title=cordis.patch.yml
- insert:
    - id: my-plugin
      name: '@local/my-plugin'
```

`host.js`, the half that runs in DSH itself. Some parts replace it.

```js title=host.js
export function apply() {}
```

`build.mjs` joins the files you name into `client.js`, the half that runs in the page.

```js title=build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const { name } = JSON.parse(readFileSync('package.json', 'utf8'));
const code = process.argv.slice(2).map((file) => readFileSync(file, 'utf8')).join('\n');
writeFileSync('client.js', `window.__ModuleLoader__.load({
id: ${JSON.stringify(name)},
factory(require) {
${code}
},
});
`);
```

## Install

1. Copy the files the part's page lists, keeping their folders, and the repo's `LICENSE`.
2. Make the edits it shows. Lines starting with `-` go, lines starting with `+` come in.
3. Run its build command in your plugin's folder.
4. In DSH, open **Plugins** > **Add plugin** and enter the folder's full path.
5. Refresh the page.

Run the build command again after changing a file under `src/` or `entry.js`.

## Combine parts

Copy the files of each, name them all in one build command with `src/ui/client.js` once and `entry.js` last, and merge the `apply` functions of their `entry.js` and `host.js`. The theme has its own build, so keep it in a separate plugin. If you want most parts, installing dsh-os is easier.
