// Inlines the bundled fonts into client.js.
import { readFileSync, writeFileSync } from 'node:fs';

const here = (path) => new URL(path, import.meta.url);
const font = (name) => readFileSync(here(`./fonts/${name}.ttf`)).toString('base64');
const source = readFileSync(here('./src/theme/client.js'), 'utf8');
const ui = readFileSync(here('./src/ui/client.js'), 'utf8');
const cards = ['spec', 'page', 'client'].map((name) => readFileSync(here(`./src/cards/${name}.js`), 'utf8')).join('\n');
const check = readFileSync(here('./src/theme/check.js'), 'utf8');
const memory = readFileSync(here('./src/memory/client.js'), 'utf8');
const skills = readFileSync(here('./src/skills/client.js'), 'utf8');
const mermaid = readFileSync(here('./src/mermaid/client.js'), 'utf8');
writeFileSync(here('./client.js'), source
  .replace('/* __UI__ */', () => ui)
  .replace('/* __CARDS__ */', () => cards)
  .replace('/* __THEME_CHECK__ */', () => check)
  .replace('/* __SKILLS_PAGE__ */', () => skills)
  .replace('/* __MERMAID__ */', () => mermaid)
  .replace('/* __MEMORY_PAGE__ */', () => memory)
  .replace('// Source for ../../client.js. Edit this file, then run `node build.mjs`.', '// Generated from src/theme/client.js and src/memory/client.js by build.mjs.')
  .replace(/__FONT:([\w-]+)__/g, (_, name) => font(name)));
