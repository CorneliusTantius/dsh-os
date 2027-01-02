# Theme

A look inspired by Nothing OS: dot-matrix headings, paper grey or true black, a red accent, larger text and a wider chat. It is unofficial. Everything it does is listed in [DETAIL.md](../DETAIL.md#dsh-os).

Start with the [starter](README.md#starter).

## Copy

```text title=copy
src/theme/client.js
fonts/
```

`fonts/` includes the font licenses, which have to stay with the fonts.

## Build

The theme file is also the frame that holds the other parts, so it has its own `build.mjs`. Use this one in place of the starter's. It leaves the other parts out, and the check that reports missing styles, because that reports to the Memory page.

```js title=build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const { name } = JSON.parse(readFileSync('package.json', 'utf8'));
const font = (file) => readFileSync(`fonts/${file}.ttf`).toString('base64');
writeFileSync('client.js', readFileSync('src/theme/client.js', 'utf8')
  .replace(/^ *(const ui = |install(MemoryPage|SkillsPage|Cards|Mermaid)\(|const used = |const ThemeCheck = |ctx\.slots\.inject\('shell\.overlay').*\n/gm, '')
  .replace(", ['@local/dsh-os/ui', UI_CSS + CARD_CSS]", '')
  .replaceAll('@local/dsh-os', name)
  .replace(/__FONT:([\w-]+)__/g, (_, file) => font(file)));
```

```sh title=build
node build.mjs
```

## Change it

All in `src/theme/client.js`:

- Colors: `TOKENS`, each with a light and a dark value.
- Chat width: the rule with `--dsh-chat-content-width-resolved`.
- Text and spacing: `TEXT_BUMP` and `SPACE_BUMP`.
- Only the colors: in `apply`, keep the line with `overrideTokens` and remove the rest.

## Good to know

- It relies on style names inside DSH, so a DSH update can break parts of the look.
- The whale is DeepSeek's logo. Keep your copy clearly unofficial.
