// Host entry. The theme is browser-only (client.js); memory, reply style and the cards' instructions run here.
import { applyCards } from './src/cards/index.js';
import { serveCards } from './src/cards/store.js';
import { apply as applyMemory } from './src/memory/index.js';
import { applyStyle } from './src/style/index.js';

export { inject } from './src/memory/index.js';

export function apply(ctx, config) {
  applyStyle(ctx);
  applyCards(ctx);
  serveCards(ctx);
  return applyMemory(ctx, config);
}
