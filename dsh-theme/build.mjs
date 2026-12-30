// Inlines the bundled fonts into client.js.
import { readFileSync, writeFileSync } from 'node:fs';

const here = (path) => new URL(path, import.meta.url);
const font = (name) => readFileSync(here(`./fonts/${name}.ttf`)).toString('base64');
const source = readFileSync(here('./src/client.js'), 'utf8');
writeFileSync(here('./client.js'), source
  .replace('// Source for ../client.js. Edit this file, then run `node build.mjs`.', '// Generated from src/client.js by build.mjs.')
  .replace(/__FONT:([\w-]+)__/g, (_, name) => font(name)));
