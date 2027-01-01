// The logic of interactive cards, as it runs in the browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CARDS, applyCards } from '../src/cards/index.js';

const source = readFileSync(new URL('../src/cards/spec.js', import.meta.url), 'utf8');
const { parseCard, readCard, evaluateCard, fillCard, cardAmount, startCardValues, checkCard, cardMessage, cardHistory, cardStatus, cardTable, readDiagram, layoutDiagram } = new Function(
  `${source}; return { parseCard, readCard, evaluateCard, fillCard, cardAmount, startCardValues, checkCard, cardMessage, cardHistory, cardStatus, cardTable, readDiagram, layoutDiagram };`,
)();
const read = (value) => readCard(value, JSON.stringify(value));

const DEPLOY = {
  id: 'deploy-1', title: 'Deploy', body: [
    { type: 'select', name: 'env', label: 'Environment', options: ['staging', { value: 'prod', label: 'Production' }], required: true },
    { type: 'input', name: 'why', label: 'Reason', showIf: "env == 'prod'", required: true },
    { type: 'row', body: [{ type: 'input', kind: 'number', name: 'count', label: 'Servers', value: 2, min: 1, max: 9 }, { type: 'switch', name: 'dry', label: 'Dry run', value: true }] },
    { type: 'button', label: 'Deploy', action: 'deploy', style: 'primary' },
  ],
};

test('reads a card at every point while it is written', () => {
  const code = JSON.stringify({ id: 'a', title: 'He said "hi" \u00e9 \\ [x]', body: [{ type: 'chart', values: [1, -2.5, 3e2], on: true, off: null }, { type: 'text', text: 'end' }] }, null, 1);
  let most = 0;
  for (let i = 1; i < code.length; i += 1) {
    const { value, complete } = parseCard(code.slice(0, i));
    assert.equal(complete, false, `complete at ${i}`);
    const count = readCard(value, '').body.length;
    assert.ok(count >= most, `a part went missing at ${i}`);
    most = count;
  }
  assert.equal(most, 2);
  assert.deepEqual(parseCard(code), { value: JSON.parse(code), complete: true });
});

test('forgives small mistakes, and refuses nonsense', () => {
  assert.deepEqual(parseCard('{"a":[1,2,],"b":"x\ny",}'), { value: { a: [1, 2], b: 'x\ny' }, complete: true });
  assert.throws(() => parseCard('{"a":[1}'));
  assert.throws(() => parseCard('x'.repeat(70000)));
  assert.equal(parseCard('hello').value, null);
  const odd = read([null, 3, 'plain text', { type: 7 }, { type: 'input', name: '__proto__' }, { type: 'tabs', tabs: 'no' }, { type: 'row', body: 'no' }]);
  assert.deepEqual(odd.body.map((n) => n.type), ['text', 'input', 'tabs', 'row']);
  assert.match(odd.fields[0].name, /^field\d+$/);
  assert.match(read([{ type: 'input' }]).fields[0].name, /^field\d+$/);
  assert.match(read([{ type: 'input' }]).id, /^card-/);
  let deep = { type: 'text', text: 'x' };
  for (let i = 0; i < 50; i += 1) deep = { type: 'box', body: [deep] };
  assert.ok(JSON.stringify(read([deep])).length < 1000);
  assert.ok(read(Array.from({ length: 2000 }, () => 'x')).body.length <= 400);
});

test('works out expressions without running code', () => {
  const values = { price: '12.5', qty: 4, plan: 'pro', extras: ['a', 'b'], note: '', on: true };
  const cases = {
    'price * qty': 50, '2 + 3 * 4': 14, '(2 + 3) * 4': 20, '-2 ^ 2': -4, '10 - 2 - 3': 5, 'qty % 3': 1, 'price + 1': 13.5,
    "if(plan == 'pro', 20, 0)": 20, "plan == 'pro' && qty > 3": true, "!on || qty <= 3": false, 'round(10 / 3, 2)': 3.33, 'max(1, qty, 3)': 4,
    'count(extras)': 2, "has(extras, 'b')": true, "has(extras, 'z')": false, "'a' + 'b'": 'ab', 'note * 2': 0, "note == ''": true, 'on == true': true,
  };
  for (const [expression, expected] of Object.entries(cases)) assert.equal(evaluateCard(expression, values), expected, expression);
  for (const bad of ['constructor', 'price.length', 'toString()', 'alert(1)', '1 +', '(1', 'a = 1', '', `${'('.repeat(100)}1`, 'x'.repeat(400)]) {
    assert.throws(() => evaluateCard(bad, values), undefined, bad);
  }
  assert.equal(fillCard('Total {{price * qty}} for {{plan}}, {{nope}}', values), 'Total 50 for pro, –');
  assert.equal(cardAmount('{{qty * 2}}', values), 8);
  assert.ok(Number.isNaN(cardAmount(null, values)));
});

test('checks and sends only the fields on show', () => {
  const card = read(DEPLOY);
  const button = card.body.at(-1);
  const values = startCardValues(card.fields);
  assert.deepEqual({ ...values }, { env: '', why: '', count: '2', dry: true });
  assert.deepEqual(Object.keys(checkCard(card, values)), ['env']);
  values.env = 'prod';
  assert.deepEqual(Object.keys(checkCard(card, values)), ['why']);
  Object.assign(values, { why: 'fix\nlogin', count: '20' });
  assert.match(checkCard(card, values).count, /9 or less/);
  values.count = '3';
  assert.deepEqual(checkCard(card, values), {});
  assert.equal(cardMessage(card, button, values).text,
    'Deploy\n\n- Environment: Production\n- Reason: fix\n  login\n- Servers: 3\n- Dry run: yes\n\n[ui:deploy-1 deploy]');
  values.env = 'staging';
  assert.doesNotMatch(cardMessage(card, button, values).text, /Reason/);
  assert.equal(cardMessage(card, { label: 'Explain more', send: 'Explain {{env}}', include: false }, values).text, 'Explain staging\n\n[ui:deploy-1 explain-more]');
});

test('copes with what models get wrong', () => {
  assert.equal(read([{ type: 'box', body: 'hello' }]).body[0].body[0].text, 'hello');
  assert.equal(read([{ type: 'row', body: { type: 'text', text: 'x' } }]).body[0].body.length, 1);
  assert.equal(read([{ type: 'text', text: 'x', body: {} }]).body[0].body, undefined);
  const names = read(['a', 'a', 'unit-price', 'constructor', undefined].map((name) => ({ type: 'input', name }))).fields.map((f) => f.name);
  assert.deepEqual(names, ['a', 'a_2', 'unit_price', 'field4', 'field5']);
  assert.deepEqual(read([{ type: 'select', options: ['a', 'a', { label: 'Any', value: '' }] }]).fields[0].options.map((o) => o.value), ['a', 'Any']);

  const bounded = read([{ type: 'input', kind: 'number', name: 'n', min: '1', max: '9' }]);
  assert.match(checkCard(bounded, { n: '50' }).n, /9 or less/);
  assert.equal(cardAmount('1,200', {}), 1200);
  assert.equal(cardAmount('40%', {}), 40);
  assert.equal(fillCard('{{a}} {{b}}', { a: 0.0035, b: 2024 }), '0.0035 2024');
  assert.equal(evaluateCard('2 ^ 3 ^ 2', {}), 512);
  assert.equal(evaluateCard('2 ^ -1 + .5', {}), 1);
  assert.equal(evaluateCard('if(none, 1, 2)', { none: [] }), 2);
  const ids = (rows) => cardTable({ columns: ['env', 'region'], rows }).rows.map((r) => r.id);
  assert.deepEqual(ids([['prod', 'eu'], ['prod', 'us'], ['dev', 'eu']]), ['prod · eu', 'prod · us', 'dev']);
  assert.equal(new Set(ids([['x', 'y'], ['x', 'y'], ['', '']])).size, 3);
});

test('keeps typed values only where they still fit', () => {
  const { fields } = read(DEPLOY);
  assert.deepEqual({ ...startCardValues(fields, { env: 'prod', count: 5, dry: false, gone: 1 }) }, { env: 'prod', why: '', count: '2', dry: false });
});

test('tells answered and replaced cards from the chat', () => {
  const say = (type, text) => ({ type: 'event', event: type === 'user'
    ? { type: 'user/message', data: { source: { kind: 'user' }, content: [{ type: 'text', text }] } }
    : { type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } } });
  const first = JSON.stringify(DEPLOY);
  const second = JSON.stringify({ ...DEPLOY, title: 'Deploy again' });
  const card = read(DEPLOY);
  const fence = (code) => `Here:\n\n\`\`\`ui\n${code}\n\`\`\`\n`;
  const chat = [say('agent', fence(first)), { type: 'transient', event: {} }];
  const status = (code) => cardStatus(cardHistory(chat), card, code);
  assert.deepEqual(status(first), {});
  chat.push(say('user', 'unrelated [ui:deploy-1 deploy] in the middle'), say('user', 'Deploy\n\n- x: [ui:other x]\n\n[ui:deploy-1 deploy]'));
  assert.equal(status(first).answer.words, 'Deploy');
  chat.push(say('agent', fence(second)));
  assert.deepEqual(status(first), { replaced: true });
  assert.deepEqual(status(second), {}, 'the new one is open again');

  // DSH hands the card its code without the list's indent.
  const lines = JSON.stringify({ body: [{ type: 'table', rows: [{ id: 'row1' }] }], id: '2027-plan' }, null, 2);
  const plan = readCard(JSON.parse(lines), lines);
  const listed = cardHistory([say('agent', `1. Do this:\n\n   \`\`\`ui\r\n   ${lines.replaceAll('\n', '\r\n   ')}\r\n   \`\`\``)]);
  assert.equal(listed[0].id, '2027-plan');
  assert.deepEqual(cardStatus(listed, plan, lines), {});
});

test('reads tables given as objects or lists', () => {
  const { columns, rows } = cardTable({ columns: ['Name', { key: 'n', label: 'Count' }], rows: [{ Name: 'a', n: 1 }, ['b', { text: 'two', tone: 'danger' }], 'no'] });
  assert.deepEqual(columns.map((c) => c.label), ['Name', 'Count']);
  assert.deepEqual(rows.map((r) => r.id), ['a', 'b']);
  assert.deepEqual(rows[0].cells, ['a', 1]);
});

test('reads diagrams written loosely', () => {
  const { nodes, edges, steps } = readDiagram({
    nodes: ['a', { id: 'b', label: 'Box B', detail: 'd' }, null, 'a'], edges: ['a -> b: sends x: y', 'b-->c', { from: 'c', to: 'a' }, 'a -> a', 'nonsense', 7],
    steps: [{ title: 'One', focus: ['a', 'gone'] }, { text: 'Two', focus: 'b' }, 'no'],
  });
  assert.deepEqual(nodes.map((n) => n.label), ['a', 'Box B', 'c']);
  assert.deepEqual(edges, [{ from: 'a', to: 'b', label: 'sends x: y' }, { from: 'b', to: 'c', label: '' }, { from: 'c', to: 'a', label: '' }]);
  assert.deepEqual(steps.map((s) => s.focus), [['a'], ['b']]);
  assert.deepEqual(readDiagram({}), { nodes: [], edges: [], steps: [] });
});

test('lays out diagrams without overlap, in both directions', () => {
  let seed = 7;
  const random = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  const shapes = [
    { nodes: ['one'], edges: [] },
    { nodes: [], edges: ['a -> b', 'b -> a', 'b -> c', 'a -> c'] },
    { nodes: ['alone'], edges: ['a -> b', 'a -> c', 'b -> d', 'c -> d', 'a -> d', 'd -> e', 'e -> a'] },
    ...Array.from({ length: 30 }, () => ({ nodes: ['n0'], edges: Array.from({ length: 3 + random(22) }, () => `n${random(12)} -> n${random(12)}: x`) })),
  ];
  for (const shape of shapes) {
    const read = readDiagram(shape);
    const nodes = read.nodes.map((n, i) => ({ ...n, w: 80 + (i % 4) * 30, h: 40 + (i % 3) * 19 }));
    for (const down of [true, false]) {
      const { at, paths, width, height } = layoutDiagram(nodes, read.edges, down);
      assert.equal(at.size, nodes.length);
      for (const n of nodes) {
        const [x, y] = at.get(n.id);
        assert.ok(x - n.w / 2 >= -0.01 && x + n.w / 2 <= width + 0.01 && y - n.h / 2 >= -0.01 && y + n.h / 2 <= height + 0.01, 'inside');
        for (const o of nodes) {
          const [p, q] = at.get(o.id);
          assert.ok(o === n || Math.abs(x - p) >= (n.w + o.w) / 2 || Math.abs(y - q) >= (n.h + o.h) / 2, `${n.id} on ${o.id}`);
        }
      }
      for (const [i, { points, back }] of paths.entries()) {
        assert.ok(points.flat().every(Number.isFinite));
        const way = points.map((p) => p[down ? 1 : 0]);
        assert.ok(way.every((v, k) => k === 0 || v > way[k - 1]), 'runs one way');
        const [end] = back ? [points[0]] : [points.at(-1)];
        assert.ok(Math.abs(end[down ? 0 : 1] - at.get(read.edges[i].to)[down ? 0 : 1]) < 200);
      }
    }
  }
  const chain = readDiagram({ edges: ['a -> b', 'b -> c'] });
  const { at } = layoutDiagram(chain.nodes.map((n) => ({ ...n, w: 80, h: 40 })), chain.edges, false);
  assert.deepEqual([...at.values()].map((p) => p[1]), [20, 20, 20], 'a chain is straight');
});

test('the instructions reach chats, and their example is a real card', () => {
  let context;
  applyCards({ systemPrompt: { context: (c) => { context = c; } } });
  assert.equal(context.required, true);
  assert.equal(context.text({}), CARDS);
  assert.equal(context.text({ session: { header: { origin: 'subagent' } } }), '');
  const drawn = readFileSync(new URL('../src/cards/client.js', import.meta.url), 'utf8');
  for (const part of ['text', 'heading', 'divider', 'callout', 'code', 'link', 'copy', 'tags', 'row', 'box', 'tabs', 'slides', 'diagram', 'details', 'stat', 'progress', 'pairs', 'list', 'steps',
    'table', 'chart', 'input', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'switch', 'slider', 'button']) {
    assert.match(CARDS, new RegExp(`\\b${part}\\b`));
    assert.match(drawn, new RegExp(`\\n    ${part}: `));
  }
});
