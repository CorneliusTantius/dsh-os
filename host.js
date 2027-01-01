// Host entry. The theme is browser-only (client.js); memory and reply style run here.
import { apply as applyMemory } from './src/memory/index.js';
import { applyStyle } from './src/style/index.js';

export { inject } from './src/memory/index.js';

export function apply(ctx, config) {
  applyStyle(ctx);
  return applyMemory(ctx, config);
}
