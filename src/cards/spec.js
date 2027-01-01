// The logic of ```ui cards, without any drawing: reading JSON that is still being written, limits,
// expressions, validation, and the message a click sends. build.mjs inlines this into client.js.
const CARD_MAX = { code: 60000, depth: 8, nodes: 400, text: 4000, items: 500, expression: 300 };
const isCardId = (id) => typeof id === 'string' && /^\w[\w-]{0,39}$/.test(id);
/** The same card however its block was indented. */
const plainCard = (code) => code.replace(/\r/g, '').replace(/^[ \t]+/gm, '').trim();
const CARD_FIELDS = ['input', 'textarea', 'select', 'multiselect', 'radio', 'checkbox', 'switch', 'slider', 'table'];

const cardText = (value) => (value === null || value === undefined || typeof value === 'object' ? '' : String(value).slice(0, CARD_MAX.text));
const cardList = (value) => (Array.isArray(value) ? value.slice(0, CARD_MAX.items) : []);

function cardHash(text) {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

/** Parse JSON that may stop anywhere. `complete` is false when the end had to be made up. */
function parseCard(code) {
  if (code.length > CARD_MAX.code) throw new Error('This card is too large.');
  try { return { value: JSON.parse(code), complete: true }; } catch { /* read on */ }
  let out = '';
  let comma = ''; // Held back until something follows it.
  let inString = false;
  const closers = [];
  let safe;
  const add = (text) => { out += comma + text; comma = ''; };
  for (let i = 0; i < code.length; i += 1) {
    const c = code[i];
    if (inString) {
      if (c === '\\') {
        const size = code[i + 1] === 'u' ? 6 : 2;
        if (i + size > code.length) break; // A half-written escape.
        out += code.slice(i, i + size);
        i += size - 1;
      } else {
        // Models sometimes break lines inside strings.
        out += c === '\n' ? '\\n' : c === '\t' ? '\\t' : c === '\r' ? '' : c;
        if (c === '"') inString = false;
      }
    } else if (c === '"') {
      inString = true;
      add(c);
    } else if (c === '{' || c === '[') {
      closers.push(c === '{' ? '}' : ']');
      add(c);
      safe = [out, [...closers]];
    } else if (c === '}' || c === ']') {
      if (closers.pop() !== c) throw new Error('The brackets do not match.');
      comma = '';
      add(c);
      safe = [out, [...closers]];
      if (!closers.length) break;
    } else if (c === ',') {
      safe = [out, [...closers]];
      comma = c;
    } else if (comma && /\s/.test(c)) {
      comma += c;
    } else add(c);
  }
  const ended = !inString && !closers.length && safe !== undefined;
  const close = (text, open) => JSON.parse(text + [...open].reverse().join(''));
  try { return { value: close(inString ? `${out}"` : out, closers), complete: ended }; } catch { /* a key without a value */ }
  if (!safe) return { value: null, complete: false };
  return { value: close(...safe), complete: false };
}

const cardOptions = (options) => cardList(options).map((o) => (o && typeof o === 'object'
  ? { value: cardText(o.value) || cardText(o.label), label: cardText(o.label ?? o.value), detail: cardText(o.detail) }
  : { value: cardText(o), label: cardText(o), detail: '' })).filter((o, i, all) => o.label && all.findIndex((x) => x.value === o.value) === i);

/** Table columns as {key, label, align}, and rows as {id, cells}. */
function cardTable(node) {
  const rows = cardList(node.rows).filter((r) => r && typeof r === 'object');
  const first = rows.find((r) => !Array.isArray(r));
  const given = cardList(node.columns).length ? cardList(node.columns) : Object.keys(first ?? {}).filter((k) => k !== 'id');
  const columns = given.slice(0, 20).map((c) => (c && typeof c === 'object'
    ? { key: cardText(c.key ?? c.label), label: cardText(c.label ?? c.key), align: c.align }
    : { key: cardText(c), label: cardText(c), align: undefined }));
  const plain = (cell) => cardText(cell && typeof cell === 'object' ? cell.text : cell);
  const found = rows.map((r, at) => ({ at, id: cardText(r.id), cells: columns.map((c, i) => (Array.isArray(r) ? r[i] : Object.hasOwn(r, c.key) ? r[c.key] : r[c.label])) }));
  // Rows are told apart by as few of their first cells as it takes.
  for (const row of found) row.id ||= plain(row.cells[0]);
  for (let width = 2; width <= columns.length; width += 1) {
    const count = new Map();
    for (const { id } of found) count.set(id, (count.get(id) ?? 0) + 1);
    for (const row of found) if (count.get(row.id) > 1) row.id = [row.id, plain(row.cells[width - 1])].filter(Boolean).join(' · ');
  }
  const taken = new Set();
  for (const row of found) {
    if (!row.id || taken.has(row.id)) row.id = `${row.id} (row ${row.at + 1})`.trim();
    taken.add(row.id);
  }
  return { columns, rows: found, plain };
}

/** Nodes, arrows and steps of a diagram. Arrows may be written "a -> b: label", and may name nodes not listed. */
function readDiagram(node) {
  const nodes = new Map();
  const add = (id, rest) => { if (id && nodes.size < 40 && !nodes.has(id)) nodes.set(id, { id, label: id, ...rest }); };
  for (const n of cardList(node.nodes)) {
    if (n && typeof n === 'object') add(cardText(n.id ?? n.label), { label: cardText(n.label ?? n.id), detail: cardText(n.detail), tone: n.tone });
    else add(cardText(n));
  }
  const edges = [];
  for (const e of cardList(node.edges).slice(0, 80)) {
    const parts = typeof e === 'string' ? /^(.+?)\s*-+>\s*([^:]+?)\s*(?::\s*(.*))?$/.exec(e) : e && typeof e === 'object' ? [0, cardText(e.from), cardText(e.to), cardText(e.label)] : null;
    if (!parts) continue;
    const [, from, to, label = ''] = parts;
    add(from);
    add(to);
    if (from !== to && nodes.has(from) && nodes.has(to)) edges.push({ from, to, label });
  }
  const steps = cardList(node.steps).filter((s) => s && typeof s === 'object').slice(0, 20)
    .map((s) => ({ title: cardText(s.title), text: cardText(s.text), focus: (Array.isArray(s.focus) ? s.focus : [s.focus]).map(cardText).filter((id) => nodes.has(id)) }));
  return { nodes: [...nodes.values()], edges, steps };
}

/**
 * Place a diagram in layers, so that arrows run one way where they can. `nodes` need {id, w, h}.
 * Returns the centre of each node, and the points each arrow passes.
 */
function layoutDiagram(nodes, edges, down) {
  const size = new Map(nodes.map((n) => [n.id, down ? { across: n.w, along: n.h } : { across: n.h, along: n.w }]));
  // Turn arrows that close a circle around, for the layout only.
  const state = new Map();
  const back = new Set();
  const walk = (id) => {
    state.set(id, 1);
    edges.forEach((e, i) => {
      if (e.from !== id) return;
      if (state.get(e.to) === 1) back.add(i);
      else if (!state.has(e.to)) walk(e.to);
    });
    state.set(id, 2);
  };
  for (const n of nodes) if (!state.has(n.id)) walk(n.id);
  const links = edges.map((e, i) => (back.has(i) ? [e.to, e.from] : [e.from, e.to]));

  const rank = new Map(nodes.map((n) => [n.id, 0]));
  for (let pass = 0; pass < nodes.length; pass += 1) {
    let moved = false;
    for (const [a, b] of links) if (rank.get(b) <= rank.get(a)) { rank.set(b, rank.get(a) + 1); moved = true; }
    if (!moved) break;
  }
  for (const n of nodes) {
    const next = links.filter(([a]) => a === n.id).map(([, b]) => rank.get(b));
    if (next.length && !links.some(([, b]) => b === n.id)) rank.set(n.id, Math.min(...next) - 1);
  }

  const layers = Array.from({ length: Math.max(0, ...rank.values()) + 1 }, () => []);
  for (const n of nodes) layers[rank.get(n.id)].push(n.id);
  // A long arrow gets a place in every layer it crosses, so that it goes around the nodes there.
  const near = new Map(nodes.map((n) => [n.id, { before: [], after: [] }]));
  const routes = links.map(([a, b], i) => {
    const route = [a];
    for (let r = rank.get(a) + 1; r < rank.get(b); r += 1) {
      const id = `\u0000${i}:${r}`;
      size.set(id, { across: 12, along: 0 });
      near.set(id, { before: [], after: [] });
      layers[r].push(id);
      route.push(id);
    }
    route.push(b);
    for (let k = 1; k < route.length; k += 1) { near.get(route[k - 1]).after.push(route[k]); near.get(route[k]).before.push(route[k - 1]); }
    return route;
  });

  // Order each layer by where its neighbours are, and keep the order with the fewest crossings.
  const crossings = (order) => {
    let count = 0;
    for (let r = 0; r + 1 < order.length; r += 1) {
      const pairs = order[r].flatMap((id, i) => near.get(id).after.map((to) => [i, order[r + 1].indexOf(to)]));
      for (let i = 0; i < pairs.length; i += 1) for (let j = i + 1; j < pairs.length; j += 1) if ((pairs[i][0] - pairs[j][0]) * (pairs[i][1] - pairs[j][1]) < 0) count += 1;
    }
    return count;
  };
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
  let order = layers;
  let best = layers;
  let fewest = crossings(layers);
  for (let sweep = 0; sweep < 8 && fewest; sweep += 1) {
    const side = sweep % 2 ? 'after' : 'before';
    order = order.map((l) => [...l]);
    for (let k = 1; k < order.length; k += 1) {
      const r = side === 'before' ? k : order.length - 1 - k;
      const other = order[side === 'before' ? r - 1 : r + 1];
      const weight = new Map(order[r].map((id, i) => [id, near.get(id)[side].length ? mean(near.get(id)[side].map((x) => other.indexOf(x))) : i]));
      order[r].sort((a, b) => weight.get(a) - weight.get(b));
    }
    const count = crossings(order);
    if (count < fewest) { fewest = count; best = order; }
  }

  // Pull nodes towards their neighbours without overlap. Packing from both ends and averaging keeps the gaps.
  const at = new Map();
  const gap = 24;
  const apart = (a, b) => (size.get(a).across + size.get(b).across) / 2 + gap;
  for (const layer of best) layer.reduce((x, id, i) => { const c = i ? x + apart(layer[i - 1], id) : 0; at.set(id, c); return c; }, 0);
  for (let pass = 0; pass < 24; pass += 1) {
    for (const layer of pass % 2 ? [...best].reverse() : best) {
      const want = layer.map((id) => { const { before, after } = near.get(id); const all = [...before, ...after]; return all.length ? mean(all.map((x) => at.get(x))) : at.get(id); });
      const low = [...want];
      const high = [...want];
      for (let i = 1; i < layer.length; i += 1) low[i] = Math.max(low[i], low[i - 1] + apart(layer[i - 1], layer[i]));
      for (let i = layer.length - 2; i >= 0; i -= 1) high[i] = Math.min(high[i], high[i + 1] - apart(layer[i], layer[i + 1]));
      layer.forEach((id, i) => at.set(id, (low[i] + high[i]) / 2));
    }
  }
  const start = Math.min(...[...at].map(([id, c]) => c - size.get(id).across / 2));
  const across = Math.max(...[...at].map(([id, c]) => c + size.get(id).across / 2)) - start;
  const longest = Math.max(0, ...edges.map((e) => e.label.length));
  const between = down ? (longest ? 60 : 44) : 48 + Math.min(longest, 22) * 7;
  const middle = [];
  const deep = best.map((layer) => Math.max(...layer.map((id) => size.get(id).along)));
  let along = 0;
  deep.forEach((d, r) => { middle[r] = along + d / 2; along += d + between; });
  along -= between;

  const point = (a, b) => (down ? [a, b] : [b, a]);
  const layerOf = new Map(best.flatMap((layer, r) => layer.map((id) => [id, r])));
  const pair = (e) => [e.from, e.to].sort().join('\u0000');
  const paths = routes.map((route, i) => {
    // Several arrows between the same two nodes run beside each other.
    const same = edges.map((e, k) => k).filter((k) => pair(edges[k]) === pair(edges[i]));
    const shift = (same.indexOf(i) - (same.length - 1) / 2) * 18;
    const points = route.map((id, k) => {
      const end = k === 0 ? 1 : k === route.length - 1 ? -1 : 0;
      return point(at.get(id) - start + shift, middle[layerOf.get(id)] + end * size.get(id).along / 2);
    });
    return { points, back: back.has(i) };
  });
  return {
    width: down ? across : along, height: down ? along : across, paths,
    at: new Map(nodes.map((n) => [n.id, point(at.get(n.id) - start, middle[layerOf.get(n.id)])])),
  };
}

/** Turn parsed JSON into a card whose parts are known to be well formed, and list its fields. */
function readCard(value, code) {
  const source = Array.isArray(value) ? { body: value } : value && typeof value === 'object' ? value : {};
  const fields = new Map();
  let nodes = 0;
  const visit = (given, depth) => {
    if (depth > CARD_MAX.depth) return [];
    const list = typeof given === 'string' || (given && typeof given === 'object' && !Array.isArray(given)) ? [given] : given;
    const found = [];
    for (const item of Array.isArray(list) ? list : []) {
      if (nodes >= CARD_MAX.nodes) break;
      const node = typeof item === 'string' ? { type: 'text', text: item } : item;
      if (!node || typeof node !== 'object' || typeof node.type !== 'string') continue;
      nodes += 1;
      const next = { ...node, key: nodes, body: undefined, name: undefined, tabs: undefined };
      if (node.type === 'tabs' || node.type === 'slides') {
        next.tabs = cardList(node.slides ?? node.tabs).filter((t) => t && typeof t === 'object').slice(0, 12).map((t) => ({ label: cardText(t.label ?? t.title), body: visit(t.body ?? t.text, depth + 1) }));
      } else if (['row', 'box', 'details'].includes(node.type)) next.body = visit(node.body, depth + 1);
      if (CARD_FIELDS.includes(node.type) && (node.type !== 'table' || node.select)) {
        // Each field gets a name of its own that expressions can use.
        const name = typeof node.name === 'string' ? node.name.slice(0, 40).replace(/\W/g, '_') : '';
        next.name = /^[A-Za-z]/.test(name) && !(name in {}) ? name : `field${nodes}`;
        for (let n = 2; fields.has(next.name); n += 1) next.name = `${name || 'field'}_${n}`;
        next.options = cardOptions(node.options);
        fields.set(next.name, next);
      }
      found.push(next);
    }
    return found;
  };
  const body = visit(source.body, 1);
  return {
    id: isCardId(source.id) ? source.id : `card-${cardHash(plainCard(code))}`,
    title: cardText(source.title), subtitle: cardText(source.subtitle), keep: source.keep === true, body, fields: [...fields.values()],
  };
}

/** A number however it was written: 1200, "1,200", "40%" or "$5". */
const looseNumber = (value) => (typeof value === 'number' ? value : typeof value === 'string' && /\d/.test(value) ? Number(value.replace(/[,\s%$€£¥]/g, '')) : NaN);
const cardTrue = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(value));

const cardNumber = (value) => (typeof value === 'number' ? value : typeof value === 'boolean' ? Number(value) : String(value ?? '').trim() === '' ? 0 : Number(value));

const CARD_CALLS = {
  min: (...a) => Math.min(...a.map(cardNumber)), max: (...a) => Math.max(...a.map(cardNumber)),
  round: (n, digits = 0) => { const by = 10 ** cardNumber(digits); return Math.round(cardNumber(n) * by) / by; },
  floor: (n) => Math.floor(cardNumber(n)), ceil: (n) => Math.ceil(cardNumber(n)), abs: (n) => Math.abs(cardNumber(n)),
  sqrt: (n) => Math.sqrt(cardNumber(n)), if: (test, yes, no = '') => (cardTrue(test) ? yes : no),
  count: (list) => (Array.isArray(list) ? list.length : String(list ?? '') ? 1 : 0),
  has: (list, item) => (Array.isArray(list) ? list.map(String).includes(String(item)) : String(list ?? '') === String(item)),
};

/** Work out a small expression over the card's values. It is read by hand, never run as code. */
function evaluateCard(expression, values) {
  const text = String(expression);
  if (text.length > CARD_MAX.expression) throw new Error('The expression is too long.');
  const tokens = text.match(/\d+(?:\.\d+)?|\.\d+|'[^']*'|"[^"]*"|[A-Za-z_][\w]*|&&|\|\||[=!<>]=|[-+*/%^()<>!,]|\S/g) ?? [];
  let at = 0;
  const take = (...options) => (options.includes(tokens[at]) ? tokens[at++] : undefined);
  const expect = (token) => { if (!take(token)) throw new Error(`Expected ${token}`); };
  const equal = (a, b) => (typeof a === 'boolean' || typeof b === 'boolean' ? String(a) === String(b)
    : String(a) !== '' && String(b) !== '' && Number(a) === Number(b) ? true : String(a) === String(b));
  const numeric = (v) => typeof v === 'number' || (String(v).trim() !== '' && !Number.isNaN(Number(v)));
  let depth = 0;
  const any = () => {
    depth += 1;
    if (depth > 40) throw new Error('The expression is nested too deeply.');
    const found = or();
    depth -= 1;
    return found;
  };
  const or = () => { let a = and(); while (take('||')) { const b = and(); a = cardTrue(a) || cardTrue(b); } return a; };
  const and = () => { let a = compare(); while (take('&&')) { const b = compare(); a = cardTrue(a) && cardTrue(b); } return a; };
  const compare = () => {
    const a = sum();
    const op = take('==', '!=', '<', '>', '<=', '>=');
    if (!op) return a;
    const b = sum();
    if (op === '==') return equal(a, b);
    if (op === '!=') return !equal(a, b);
    const [x, y] = numeric(a) && numeric(b) ? [Number(a), Number(b)] : [String(a), String(b)];
    return op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y;
  };
  const sum = () => {
    let a = product();
    for (let op = take('+', '-'); op; op = take('+', '-')) {
      const b = product();
      if (op === '-') a = cardNumber(a) - cardNumber(b);
      else a = (numeric(a) || a === '') && (numeric(b) || b === '') && !(a === '' && b === '') ? cardNumber(a) + cardNumber(b) : `${a}${b}`;
    }
    return a;
  };
  const product = () => {
    let a = unary();
    for (let op = take('*', '/', '%'); op; op = take('*', '/', '%')) {
      const [x, y] = [cardNumber(a), cardNumber(unary())];
      a = op === '*' ? x * y : op === '/' ? x / y : x % y;
    }
    return a;
  };
  const unary = () => {
    let sign = '';
    while (tokens[at] === '-' || tokens[at] === '!') { sign = tokens[at] + sign; at += 1; }
    let a = power();
    for (const s of sign) a = s === '-' ? -cardNumber(a) : !cardTrue(a);
    return a;
  };
  const power = () => {
    const a = atom();
    return take('^') ? cardNumber(a) ** cardNumber(unary()) : a;
  };
  const atom = () => {
    if (take('(')) { const a = any(); expect(')'); return a; }
    const token = tokens[at++];
    if (token === undefined) throw new Error('The expression stops early.');
    if (/^\.?\d/.test(token)) return Number(token);
    if (/^['"]./.test(token)) return token.slice(1, -1);
    if (!/^[A-Za-z_]/.test(token)) throw new Error(`Unexpected ${token}`);
    if (token === 'true' || token === 'false') return token === 'true';
    if (take('(')) {
      if (!Object.hasOwn(CARD_CALLS, token)) throw new Error(`Unknown function ${token}`);
      const given = [];
      if (!take(')')) { do given.push(any()); while (take(',')); expect(')'); }
      return CARD_CALLS[token](...given);
    }
    if (!Object.hasOwn(values, token)) throw new Error(`Unknown name ${token}`);
    return values[token];
  };
  const result = any();
  if (at < tokens.length) throw new Error(`Unexpected ${tokens[at]}`);
  return result;
}

function showCardValue(value) {
  // Small numbers keep their digits, and a year is not written 2,024.
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value.toLocaleString(undefined, { useGrouping: 'min2', ...Math.abs(value) < 1 ? { maximumSignificantDigits: 3 } : { maximumFractionDigits: 2 } }) : '–';
  }
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return Array.isArray(value) ? value.join(', ') : cardText(value);
}

/** Fill in every {{expression}} of a text. */
const fillCard = (text, values) => cardText(text).replace(/\{\{([^{}]+)\}\}/g, (_, expression) => {
  try { return showCardValue(evaluateCard(expression, values)); } catch { return '–'; }
});

/** A number that may be given as {{expression}}. NaN when it is none. */
function cardAmount(value, values) {
  const whole = typeof value === 'string' && /^\s*\{\{(.+)\}\}\s*$/.exec(value);
  if (!whole) return looseNumber(value);
  try { return cardNumber(evaluateCard(whole[1], values)); } catch { return NaN; }
}

const isCardPartShown = (node, values) => {
  if (typeof node.showIf !== 'string' || !node.showIf.trim()) return true;
  try { return cardTrue(evaluateCard(node.showIf, values)); } catch { return true; }
};

/** Names of the fields on show, wherever they sit. A hidden container hides what is in it. */
function shownCardFields(body, values, found = new Set()) {
  for (const node of body) {
    if (!isCardPartShown(node, values)) continue;
    if (node.name) found.add(node.name);
    if (Array.isArray(node.body)) shownCardFields(node.body, values, found);
    for (const tab of node.tabs ?? []) shownCardFields(tab.body, values, found);
  }
  return found;
}

const cardRange = (field) => {
  const [low, high, by] = [field.min, field.max, field.step].map(looseNumber);
  const min = Number.isFinite(low) ? low : 0;
  const max = high > min ? high : min + 100;
  return { min, max, step: by > 0 ? by : max - min <= 1 ? (max - min) / 100 : 1 };
};

/** What a field holds before it is touched. */
function startCardValue(field) {
  const { type, value } = field;
  const allowed = (v) => field.options.some((o) => o.value === String(v));
  if (type === 'checkbox' || type === 'switch') return value === true;
  if (type === 'multiselect') return (Array.isArray(value) ? value : []).map(String).filter(allowed);
  if (type === 'table') return [];
  if (type === 'select' || type === 'radio') return allowed(value) ? String(value) : '';
  if (type === 'slider') {
    const { min, max } = cardRange(field);
    return Math.min(max, Math.max(min, Number.isFinite(looseNumber(value)) ? looseNumber(value) : min));
  }
  return cardText(value);
}

/** Values by field name: what was kept from before where it still fits, else the start value. */
function startCardValues(fields, kept) {
  const values = Object.create(null);
  for (const field of fields) {
    const start = startCardValue(field);
    const old = kept && Object.hasOwn(kept, field.name) ? kept[field.name] : undefined;
    values[field.name] = typeof old === typeof start && Array.isArray(old) === Array.isArray(start) ? old : start;
  }
  return values;
}

/** What is wrong with each field on show, by name. */
function checkCard(card, values) {
  const shown = shownCardFields(card.body, values);
  const errors = {};
  for (const field of card.fields) {
    if (!shown.has(field.name)) continue;
    const value = values[field.name];
    const blank = Array.isArray(value) ? !value.length : value === false || String(value).trim() === '';
    if (blank) {
      if (field.required) errors[field.name] = 'This is needed.';
    } else if (field.type === 'input' && field.kind === 'number') {
      const n = Number(value);
      const [min, max] = [field.min, field.max].map(looseNumber);
      if (Number.isNaN(n)) errors[field.name] = 'Enter a number.';
      else if (n < min) errors[field.name] = `Use ${min} or more.`;
      else if (n > max) errors[field.name] = `Use ${max} or less.`;
    }
  }
  return errors;
}

const cardAction = (button) => (typeof button.action === 'string' && /^[\w.-]{1,60}$/.test(button.action) ? button.action
  : cardText(button.label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'click');

/** The exact message a button sends: its words, the fields on show, and a mark that ties it to the card. */
function cardMessage(card, button, values) {
  const shown = shownCardFields(card.body, values);
  const lines = [];
  if (button.include !== false) {
    for (const field of card.fields) {
      if (!shown.has(field.name)) continue;
      const value = values[field.name];
      const label = (v) => fillCard(field.options.find((o) => o.value === v)?.label ?? v, values);
      const said = Array.isArray(value) ? value.map(label).join(', ') : typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(label(value));
      const name = fillCard(field.label, values) || field.name;
      lines.push(`- ${name}: ${said.trim() ? said.trim().replace(/\n/g, '\n  ') : '(empty)'}`);
    }
  }
  const words = fillCard(button.send, values) || fillCard(button.label, values) || 'Continue';
  return { words, lines, text: [words, ...lines.length ? [lines.join('\n')] : [], `[ui:${card.id} ${cardAction(button)}]`].join('\n\n') };
}

const CARD_MARK = /\[ui:([\w-]+) ([\w.-]+)\]\s*$/;
const CARD_FENCE = /(?:^|\n)[ \t]*(?:(?:[-*+]|\d+[.)])[ \t]+)?(`{3,}|~{3,})ui\b[^\n]*\n([\s\S]*?)\n?[ \t]*\1/g;

// Messages do not change once written, so each is read once.
const readMessages = new WeakMap();

/** The cards and the answer in one message. */
function cardsIn(event) {
  if (!readMessages.has(event)) {
    const found = [];
    readMessages.set(event, found);
    const mine = event.type === 'user/message' && event.data.source?.kind === 'user';
    if (!mine && event.type !== 'assistant/message') return found;
    const content = (mine ? event.data.content : event.data.message?.content) ?? [];
    const text = content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').replace(/\r/g, '');
    if (mine) {
      const mark = CARD_MARK.exec(text);
      if (mark) found.push({ answer: mark[1], action: mark[2], words: text.split('\n')[0].slice(0, 200) });
    } else if (text.includes('ui')) {
      for (const [, , raw] of text.matchAll(CARD_FENCE)) {
        const code = plainCard(raw);
        try { found.push({ code, id: readCard(parseCard(code).value, code).id }); } catch { /* never drawn either */ }
      }
    }
  }
  return readMessages.get(event);
}

/** The cards shown and answers given in a chat, oldest first, from its loaded events. */
const cardHistory = (entries) => entries.flatMap(({ type, event }) => (type === 'event' ? cardsIn(event) : []));

/** Where one card stands: replaced by a newer one with its id, answered, or neither. */
function cardStatus(history, card, code) {
  const own = plainCard(code);
  const last = history.findLastIndex((x) => x.code !== undefined && (x.id === card.id || x.code === own));
  if (last >= 0 && history[last].code !== own) return { replaced: true };
  const answer = history.slice(last + 1).findLast((x) => x.answer === card.id);
  return answer ? { answer } : {};
}

/** What a saved card holds, for the list on the Bookmarks page. */
function aboutCard(code) {
  try {
    const card = readCard(parseCard(code).value, code);
    const kinds = new Set();
    const visit = (nodes) => {
      for (const node of nodes) {
        if (['diagram', 'slides', 'chart', 'table', 'steps', 'list'].includes(node.type)) kinds.add(node.type);
        visit([...node.body ?? [], ...(node.tabs ?? []).flatMap((t) => t.body)]);
      }
    };
    visit(card.body);
    if (card.fields.some((f) => f.type !== 'table')) kinds.add('inputs');
    return { subtitle: cardText(card.subtitle), parts: [...kinds].join(', ') };
  } catch {
    return { subtitle: '', parts: '' };
  }
}

// Shorter replies gain nothing from being drawn.
const SHOW_ME_MIN = 280;

/** The replies in a chat that could be a card but are not, as message id to text, from its loaded events. */
function plainReplies(entries) {
  const found = new Map();
  for (const { type, event } of entries) {
    if (type !== 'event' || event.type !== 'assistant/message') continue;
    const message = event.data.message;
    const text = (message?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    const prose = text.replace(/```[\s\S]*?(```|$)/g, '').trim();
    if (message?.id !== undefined && prose.length >= SHOW_ME_MIN && !text.match(CARD_FENCE)) found.set(message.id, text);
  }
  return found;
}

/** What the Show me button sends. It quotes the start of the reply, so that an older one is found too. */
function showMeMessage(text) {
  const start = text.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/[#*`>|_]+/g, '').replace(/\s+/g, ' ').trim();
  const quote = start.length > 140 ? `${start.slice(0, 140).replace(/\s\S*$/, '')}…` : start;
  return `Show me this reply as a card. Same content, nothing new:\n\n> ${quote}`;
}
