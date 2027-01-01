import assert from 'node:assert/strict';
import test from 'node:test';
import { STYLE, applyStyle } from '../src/style/index.js';

test('short replies apply to chats but not to subagents', () => {
  let context;
  applyStyle({ systemPrompt: { context: (c) => { context = c; } } });
  assert.equal(context.required, true); // Chat and Minimal drop anything else.
  assert.equal(context.text({}), STYLE);
  assert.equal(context.text({ session: { header: {} } }), STYLE);
  assert.equal(context.text({ session: { header: { origin: 'subagent' } } }), '');
});
