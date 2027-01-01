// Draws ```ui fences in the chat as interactive cards. build.mjs inlines this into client.js, after spec.js.

// The doubled class outweighs the chat's Markdown styles.
const CARD_CSS = `
.dsos-ui.dsos-ui { --ui-gap: 16px; padding: 4px 22px 20px; font-size: 14px; line-height: 22px; overflow-wrap: anywhere; }
.dsos-ui-title { font-size: 16px; line-height: 24px; font-weight: 500; }
.dsos-ui-subtitle { color: var(--dsw-alias-label-tertiary); font-size: 13px; line-height: 20px; }
.dsos-ui-title + .dsos-ui-body, .dsos-ui-subtitle + .dsos-ui-body { margin-top: 16px; }
.dsos-ui-body { display: flex; flex-direction: column; gap: var(--ui-gap); min-width: 0; }
.dsos-ui-body > * { min-width: 0; margin: 0; }
.dsos-ui-row { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px var(--ui-gap); }
.dsos-ui-row > * { flex: 1 1 140px; min-width: 0; }
.dsos-ui-row > :is(.dsos-button, .dsos-ui-check, .dsos-tag, .dsos-ui-link, .dsos-ui-toggle) { flex: 0 0 auto; align-self: flex-end; }
.dsos-ui .dsos-button:not([data-icon-only]) { height: auto; min-height: 32px; padding-block: 5px; white-space: normal; }
.dsos-ui-box { padding: 16px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-lg); }
.dsos-ui-box > .dsos-ui-label { margin-bottom: 12px; }
.dsos-ui-heading { font-size: 15px; line-height: 23px; font-weight: 500; }
.dsos-ui-label { color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
.dsos-ui-hint { color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
.dsos-ui-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.dsos-ui-muted { color: var(--dsw-alias-label-tertiary); }
.dsos-ui.dsos-ui a { color: var(--dsw-alias-link); text-decoration: none; }
.dsos-ui.dsos-ui a:hover { text-decoration: underline; }
.dsos-ui.dsos-ui code { padding: 1px 5px; border-radius: 4px; background: var(--dsw-alias-markdown-inline-code); font-family: var(--ds-font-family-code); font-size: 12px; }
.dsos-ui-line { height: 0.5px; background: var(--dsw-alias-border-l3); }

.dsos-ui-stat-value { font-family: var(--dsw-font-family-brand); font-size: 32px; line-height: 40px; font-weight: 900; }
.dsos-ui-stat-delta { font-size: 13px; line-height: 20px; }
[data-tone='success'] > .dsos-ui-tone, .dsos-ui-tone[data-tone='success'] { color: var(--dsw-alias-state-success-primary); }
.dsos-ui-tone[data-tone='danger'] { color: var(--dsw-alias-state-error-primary); }
.dsos-ui-tone[data-tone='warning'] { color: var(--dsw-alias-state-warn-primary); }
.dsos-tag[data-tone='warning'] { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent); color: var(--dsw-alias-state-warn-primary); }

.dsos-ui-callout { display: flex; gap: 10px; padding: 12px 14px; border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-bg-module-platform); }
.dsos-ui-callout > svg { flex: none; margin-top: 3px; }
.dsos-ui-pairs { display: grid; grid-template-columns: fit-content(45%) minmax(0, 1fr); gap: 6px 20px; }
.dsos-ui-items { display: flex; flex-direction: column; gap: 8px; }
.dsos-ui-item { display: flex; gap: 10px; }
.dsos-ui-item > div { flex: 1; min-width: 0; }
.dsos-ui-mark { display: inline-flex; flex: none; align-items: center; justify-content: center; min-width: 16px; height: 22px; color: var(--dsw-alias-label-tertiary); }
.dsos-ui-dot { width: 8px; height: 8px; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-border-l4); }
.dsos-ui-dot[data-status='active'] { background: #D71921; box-shadow: 0 0 0 3px color-mix(in srgb, #D71921 22%, transparent); }
.dsos-ui-dot[data-status='failed'] { background: var(--dsw-alias-state-error-primary); }
.dsos-ui-dots { display: flex; gap: 3px; }
.dsos-ui-dots > span { flex: 1; max-width: 10px; aspect-ratio: 1; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-border-l2); }
.dsos-ui-dots > span[data-on] { background: var(--dsw-alias-label-primary); }
.dsos-ui-dots > span[data-head] { background: #D71921; }
.dsos-ui-code { position: relative; }
.dsos-ui.dsos-ui pre { margin: 0; padding: 12px 44px 12px 14px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-md); background: none; }
.dsos-ui.dsos-ui pre code { padding: 0; background: none; }
.dsos-ui-code > .dsos-button { position: absolute; top: 8px; right: 8px; }

.dsos-ui-tablist { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 12px; }
.dsos-ui-tablist .dsos-tab[aria-selected='true'] { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.dsos-ui-fold { display: flex; align-items: center; gap: 8px; width: 100%; padding: 4px 0; border: 0; background: none; color: inherit; font: inherit; font-weight: 500; text-align: left; cursor: pointer; }
.dsos-ui-fold > svg { flex: none; transition: transform 120ms ease; transform: rotate(-90deg); }
.dsos-ui-fold[aria-expanded='true'] > svg { transform: none; }
.dsos-ui-fold + div { padding: 8px 0 0 22px; }

.dsos-ui-scroll { overflow-x: auto; }
.dsos-ui.dsos-ui table { width: 100%; margin: 0; border-collapse: collapse; font-size: 13px; line-height: 20px; }
.dsos-ui.dsos-ui :is(th, td) { padding: 8px 12px; border: 0; border-bottom: 0.5px solid var(--dsw-alias-border-l2); text-align: left; vertical-align: top; font-weight: 400; overflow-wrap: break-word; }
.dsos-ui.dsos-ui :is(th, td)[data-align='right'] { text-align: right; font-variant-numeric: tabular-nums; }
.dsos-ui.dsos-ui :is(th, td)[data-align='center'] { text-align: center; }
.dsos-ui.dsos-ui th { border-bottom-color: var(--dsw-alias-border-l4); color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.dsos-ui.dsos-ui :is(th, td):first-child { padding-left: 4px; }
.dsos-ui-sort { padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.dsos-ui-sort:hover, .dsos-ui-sort[data-on] { color: var(--dsw-alias-label-primary); }
.dsos-ui.dsos-ui tr[data-picked] td { background: var(--dsw-alias-interactive-bg-hover); }
.dsos-ui .dsos-search { margin-bottom: 8px; }
.dsos-ui-more { display: flex; align-items: center; gap: 12px; margin-top: 8px; }

.dsos-ui-chart { position: relative; }
.dsos-ui-chart svg { display: block; width: 100%; overflow: visible; }
.dsos-ui-chart svg:focus-visible { border-radius: 4px; }
.dsos-ui-chart text { fill: var(--dsw-alias-label-tertiary); font-size: 11px; font-family: var(--dsw-font-family); }
.dsos-ui-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 8px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsos-ui-legend > span { display: inline-flex; align-items: center; gap: 6px; }
.dsos-ui-swatch { flex: none; width: 8px; height: 8px; border-radius: 50%; corner-shape: round; }
.dsos-ui-tip { position: absolute; z-index: 1; top: 0; padding: 8px 10px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-overlay); box-shadow: var(--dsw-elevation-soft); font-size: 12px; line-height: 18px; white-space: nowrap; pointer-events: none; }
.dsos-ui-tip > div { display: flex; align-items: center; gap: 6px; }
.dsos-ui-tip b { margin-left: auto; padding-left: 12px; font-weight: 500; }
.dsos-ui-donut { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; }
.dsos-ui-donut svg { flex: none; width: 150px; }
.dsos-ui-donut .dsos-ui-legend { flex: 1 1 160px; flex-direction: column; margin: 0; }
.dsos-ui-donut .dsos-ui-legend b { margin-left: auto; font-weight: 500; }

.dsos-ui-diagram { overflow-x: auto; padding: 4px 0; }
.dsos-ui-diagram svg { display: block; margin: 0 auto; height: auto; }
.dsos-ui-diagram text { fill: var(--dsw-alias-label-primary); font-family: var(--dsw-font-family); }
.dsos-ui-node > rect { fill: var(--dsw-alias-bg-layer-1); stroke: var(--dsw-alias-border-l4); transition: stroke 160ms ease; }
.dsos-ui-node[data-tone='success'] > rect { stroke: var(--dsw-alias-state-success-primary); }
.dsos-ui-node[data-tone='warning'] > rect { stroke: var(--dsw-alias-state-warn-primary); }
.dsos-ui-node[data-tone='danger'] > rect { stroke: var(--dsw-alias-state-error-primary); }
.dsos-ui-node[data-on] > rect { stroke: #D71921; stroke-width: 2; }
.dsos-ui-node, .dsos-ui-edge { transition: opacity 160ms ease; }
.dsos-ui-node[role='button'] { cursor: pointer; outline: none; }
.dsos-ui-node[role='button']:focus-visible > rect { stroke: var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); stroke-width: 2.5; }
@media (hover: hover) { .dsos-ui-node[role='button']:hover > rect { fill: var(--dsw-alias-card-fill-hover); } }
.dsos-ui-node[data-dim], .dsos-ui-edge[data-dim] { opacity: 0.3; }
.dsos-ui-edge > path { fill: none; stroke: var(--dsw-alias-label-tertiary); stroke-width: 1.25; }
.dsos-ui-edge > polygon { fill: var(--dsw-alias-label-tertiary); }
.dsos-ui-edge[data-on] > path { stroke: #D71921; stroke-width: 2.5; stroke-linecap: round; stroke-dasharray: 0.1 7; animation: dsos-ui-flow 700ms linear infinite; }
.dsos-ui-edge[data-on][data-back] > path { animation-direction: reverse; }
.dsos-ui-edge[data-on] > polygon { fill: #D71921; }
.dsos-ui-diagram .dsos-ui-edge text { fill: var(--dsw-alias-label-secondary); paint-order: stroke; stroke: var(--dsw-alias-markdown-code-block); stroke-width: 5px; stroke-linejoin: round; }
@keyframes dsos-ui-flow { from { stroke-dashoffset: 7.1; } to { stroke-dashoffset: 0; } }
.dsos-ui-say { min-height: 50px; margin-top: 12px; }
.dsos-ui-player { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
.dsos-ui-player > div { display: flex; flex: 1; flex-wrap: wrap; justify-content: center; gap: 2px; }
.dsos-ui-player > div > button { padding: 6px; border: 0; background: none; cursor: pointer; }
.dsos-ui-player > div > button > span { display: block; width: 8px; height: 8px; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-border-l4); }
.dsos-ui-player > div > button[aria-current] > span { background: #D71921; }

.dsos-ui-field { display: grid; gap: 6px; }
.dsos-ui .dsos-input { height: 34px; }
.dsos-ui textarea.dsos-input { height: auto; min-height: 84px; max-height: 240px; padding: 10px 12px; line-height: 22px; border-radius: var(--dsw-radius-md); }
.dsos-ui .dsos-input:disabled { color: var(--dsw-alias-label-tertiary); }
.dsos-ui .dsos-input[aria-invalid='true'] { border-color: var(--dsw-alias-state-error-primary); }
.dsos-ui .dsos-select-label { display: grid; gap: 6px; color: var(--dsw-alias-label-primary); }
.dsos-ui .dsos-select { justify-content: space-between; width: 100%; max-width: none; }
.dsos-ui-options { display: flex; flex-direction: column; gap: 8px; }
.dsos-ui-options[data-inline] { flex-flow: row wrap; gap: 8px 20px; }
.dsos-ui-check { display: inline-flex; align-items: flex-start; gap: 8px; line-height: 20px; cursor: pointer; }
.dsos-ui-check:has(input:disabled) { cursor: default; opacity: 0.5; }
.dsos-ui.dsos-ui .dsos-ui-check input {
  appearance: none; box-sizing: border-box; flex: none; width: 16px; height: 16px; margin: 2px 0 0; cursor: inherit;
  border: 0.5px solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-xs); background: var(--dsw-alias-bg-layer-1) center / 12px no-repeat;
}
.dsos-ui.dsos-ui .dsos-ui-check input[type='radio'] { border-radius: 50%; corner-shape: round; }
.dsos-ui.dsos-ui .dsos-ui-check input:checked { border-color: var(--dsw-alias-button-primary-fill); background-color: var(--dsw-alias-button-primary-fill); }
.dsos-ui.dsos-ui .dsos-ui-check input[type='checkbox']:checked { box-shadow: none; }
.dsos-ui-tick { position: relative; display: inline-flex; flex: none; }
.dsos-ui-tick > svg { position: absolute; top: 4px; left: 2px; color: var(--dsw-alias-label-primary-foreground); visibility: hidden; pointer-events: none; }
.dsos-ui-tick > input[type='checkbox']:checked + svg { visibility: visible; }
.dsos-ui.dsos-ui .dsos-ui-check input[type='radio']:checked { box-shadow: inset 0 0 0 4px var(--dsw-alias-button-primary-fill); background-color: var(--dsw-alias-label-primary-foreground); }
.dsos-ui-toggle { display: flex; align-items: center; gap: 10px; }
.dsos-ui-toggle .dsos-switch:disabled { opacity: 0.5; cursor: default; }
.dsos-ui-slider { display: flex; align-items: center; gap: 12px; }
.dsos-ui-slider input { flex: 1; min-width: 0; accent-color: #D71921; }
.dsos-ui-slider output { min-width: 40px; text-align: right; font-variant-numeric: tabular-nums; }

.dsos-ui-foot { display: flex; align-items: center; gap: 8px; margin-top: 16px; min-height: 20px; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
.dsos-ui-foot > span:not(.dsos-tag) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsos-ui-again { flex: none; margin-left: auto; padding: 0; border: 0; background: none; color: var(--dsw-alias-label-secondary); font: inherit; cursor: pointer; }
.dsos-ui-again:hover { color: var(--dsw-alias-label-primary); }
.dsos-card[data-off] .dsos-ui-body { opacity: 0.6; }
.dsos-ui-preview { display: block; margin: 12px 0 0; padding: 10px 12px; max-height: 200px; overflow: auto; border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; white-space: pre-wrap; }
.dsos-ui-building { width: 8px; height: 8px; border-radius: 50%; corner-shape: round; background: #D71921; animation: dsos-ui-pulse 1s ease-in-out infinite alternate; }
@keyframes dsos-ui-pulse { to { opacity: 0.2; } }
.dsos-card-actions .dsos-button[aria-pressed='true'] { color: #D71921; }
.dsos-show svg { width: 16px; height: 16px; }
.dsos-show:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
.dsos-detail-scroll > .dsos-card { margin: 0; }
.dsos-ui-full { z-index: 900; }
.dsos-ui-full > .dsos-card { position: relative; width: min(1100px, 100%); max-height: 100%; margin: 0; overflow: auto; box-shadow: var(--dsw-elevation-prominent); outline: none; }
.dsos-ui-full .dsos-card-header { position: sticky; top: 0; z-index: 2; background: inherit; }
@media (prefers-reduced-motion: reduce) { .dsos-ui-building, .dsos-ui-edge[data-on] > path { animation: none; } .dsos-ui-fold > svg { transition: none; } }
`;

function installCards(ctx, React, ui, createPortal) {
  const h = React.createElement;
  const { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } = React;
  const { Button, Confirm, Icon, Search, Select, Switch, Tag, useToast } = ui;
  const SERIES = ['#D71921', 'var(--dsw-alias-label-primary)', '#FFB02E', '#5B8DEF', '#3FA66B', 'var(--dsw-alias-label-tertiary)', '#B07CE8', '#E07A3F'];
  const TONES = ['success', 'danger', 'warning', 'neutral', 'outline'];
  const ROWS = 10;
  const Card = createContext(null);
  const toneOf = (tone, otherwise = 'neutral') => (TONES.includes(tone) ? tone : otherwise);

  /** Text with {{expressions}}, **bold**, *italic*, `code` and [links](https://…). */
  function Rich({ text }) {
    const { values } = useContext(Card);
    const parts = fillCard(text, values).split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g);
    return parts.map((part, i) => {
      if (i % 2 === 0) return part;
      if (part.startsWith('**')) return h('strong', { key: i }, part.slice(2, -2));
      if (part[0] === '*') return h('em', { key: i }, part.slice(1, -1));
      if (part[0] === '`') return h('code', { key: i }, part.slice(1, -1));
      const [, label, href] = /^\[([^\]]+)\]\((.+)\)$/.exec(part);
      return h(Link, { key: i, href }, label);
    });
  }

  const useFill = () => { const { values } = useContext(Card); return (text) => fillCard(text, values); };

  /** State of one part that outlives drawing it somewhere else, as the large view and tabs do. */
  function usePart(node, slot, start) {
    const { parts } = useContext(Card);
    const id = `${node.key}:${slot}`;
    const [value, setValue] = useState(() => (parts.has(id) ? parts.get(id) : start));
    return [value, (next) => { parts.set(id, next); setValue(next); }];
  }

  /** Only web addresses open, and the real one shows on hover. */
  function Link({ href, children }) {
    let url;
    try { url = new URL(cardText(href)); } catch { /* not an address */ }
    if (!url || !/^https?:$/.test(url.protocol)) return h('span', null, children);
    return h('a', { className: 'dsos-ui-link', href: url.href, title: url.href, target: '_blank', rel: 'noopener noreferrer' }, children);
  }

  function useWidth() {
    const box = useRef(null);
    const [width, setWidth] = useState(0);
    useLayoutEffect(() => {
      const observer = new ResizeObserver(() => setWidth(box.current?.clientWidth ?? 0));
      observer.observe(box.current);
      setWidth(box.current.clientWidth);
      return () => observer.disconnect();
    }, []);
    return [box, width];
  }

  const short = (n) => (Math.abs(n) >= 1000 ? n.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 }) : showCardValue(Number(n.toPrecision(6))));

  /** Round axis steps that cover the values. */
  function axis(low, high) {
    const span = high - low || Math.abs(high) || 1;
    const size = 10 ** Math.floor(Math.log10(span / 4));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * size).find((s) => span / s <= 4) ?? size * 10;
    const from = Math.floor(low / step) * step;
    const to = Math.max(Math.ceil(high / step) * step, from + step);
    return { from, to, ticks: Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step) };
  }

  function chartData(node, values) {
    const series = cardList(node.series).filter((s) => s && typeof s === 'object').slice(0, 8);
    const given = series.length ? series : [{ name: node.label, values: node.values }];
    const labels = cardList(node.labels).map(cardText);
    const lines = given.map((s, i) => ({ name: fillCard(s.name, values), color: SERIES[i], values: cardList(s.values).map((v) => cardAmount(v, values)) }));
    const count = Math.max(labels.length, ...lines.map((s) => s.values.length));
    return { lines, labels: Array.from({ length: count }, (_, i) => labels[i] ?? String(i + 1)), count };
  }

  const Legend = ({ items }) => h('div', { className: 'dsos-ui-legend' }, items.map((x, i) => h('span', { key: i },
    h('span', { className: 'dsos-ui-swatch', style: { background: x.color } }), x.name, x.value !== undefined && h('b', null, x.value))));

  function Donut({ node }) {
    const { values } = useContext(Card);
    const [over, setOver] = useState(null);
    const { lines, labels } = chartData(node, values);
    const parts = labels.map((name, i) => ({ name, value: Math.max(0, lines[0].values[i] || 0), color: SERIES[i % SERIES.length] }));
    const total = parts.reduce((sum, p) => sum + p.value, 0);
    const around = 2 * Math.PI * 40;
    let start = 0;
    const shown = parts[over];
    const share = (p) => `${total ? Math.round(p.value / total * 100) : 0}%`;
    return h('div', { className: 'dsos-ui-chart dsos-ui-donut' },
      h('svg', { viewBox: '0 0 100 100', role: 'img', 'aria-label': parts.map((p) => `${p.name} ${share(p)}`).join(', ') },
        parts.map((p, i) => {
          const length = total ? p.value / total * around : 0;
          const arc = h('circle', {
            key: i, cx: 50, cy: 50, r: 40, fill: 'none', stroke: p.color, strokeWidth: over === i ? 15 : 12, transform: 'rotate(-90 50 50)',
            strokeDasharray: `${Math.max(0, length - (parts.length > 1 ? 1.2 : 0))} ${around}`, strokeDashoffset: -start,
            onPointerEnter: () => setOver(i), onPointerLeave: () => setOver(null),
          });
          start += length;
          return arc;
        }),
        h('text', { x: 50, y: 52, textAnchor: 'middle', style: { fontSize: 15, fill: 'var(--dsw-alias-label-primary)' } }, shown ? share(shown) : short(total)),
        h('text', { x: 50, y: 64, textAnchor: 'middle', style: { fontSize: 7 } }, (shown ? shown.name : cardText(node.unit) || 'total').slice(0, 16))),
      h(Legend, { items: parts.map((p) => ({ ...p, value: `${short(p.value)} · ${share(p)}` })) }));
  }

  function Plot({ node }) {
    const { values } = useContext(Card);
    const [box, width] = useWidth();
    const [over, setOver] = useState(null);
    const { lines, labels, count } = chartData(node, values);
    const kind = ['line', 'area'].includes(node.kind) ? node.kind : 'bar';
    const stacked = node.stacked === true && kind !== 'line';
    const height = 200;
    const unit = cardText(node.unit).slice(0, 8);
    const clean = (v) => (Number.isFinite(v) ? v : 0);
    const sums = stacked ? labels.flatMap((_, i) => [lines.reduce((s, l) => s + Math.max(0, clean(l.values[i])), 0), lines.reduce((s, l) => s + Math.min(0, clean(l.values[i])), 0)]) : [];
    const all = [...sums, ...lines.flatMap((l) => l.values.filter(Number.isFinite))];
    // Bars and areas are read by their length, so those start at zero.
    const { from, to, ticks } = axis(Math.min(...all, ...kind === 'line' ? [] : [0]), Math.max(...all, ...kind === 'line' ? [] : [0]));
    if (!count || !all.length) return h('div', { ref: box, className: 'dsos-ui-chart dsos-ui-muted' }, 'No data yet.');
    const left = Math.max(...ticks.map((t) => (short(t) + unit).length)) * 7 + 8;
    const plot = { top: 8, bottom: height - 24, right: Math.max(left + 40, width - 8) };
    const band = (plot.right - left) / count;
    const x = (i) => left + band * (i + 0.5);
    const y = (v) => plot.bottom - (v - from) / (to - from) * (plot.bottom - plot.top);
    const skip = Math.ceil(Math.max(...labels.map((l) => Math.min(l.length, 14))) * 7 / band);
    const marks = [];
    if (kind === 'bar') {
      const room = Math.min(band * 0.7, 56 * (stacked ? 1 : lines.length));
      const bar = stacked ? room : room / lines.length;
      labels.forEach((_, i) => {
        let up = 0; let down = 0;
        lines.forEach((l, s) => {
          const v = l.values[i];
          if (!Number.isFinite(v) || v === 0) return;
          const base = stacked ? (v > 0 ? up : down) : 0;
          if (v > 0) up += v; else down += v;
          const top = y(Math.max(base, base + v));
          marks.push(h('rect', {
            key: `${i}-${s}`, x: x(i) - room / 2 + (stacked ? 0 : s * bar) + 0.5, width: Math.max(1, bar - 1), y: top,
            height: Math.max(1, Math.abs(y(base) - y(base + v))), rx: Math.min(3, bar / 4), fill: l.color, opacity: over === null || over === i ? 1 : 0.35,
          }));
        });
      });
    } else {
      const sum = labels.map(() => 0);
      lines.forEach((l, s) => {
        const floor = [...sum];
        const points = labels.map((_, i) => {
          if (!Number.isFinite(l.values[i])) return null;
          if (stacked) sum[i] += l.values[i];
          return [x(i), y(stacked ? sum[i] : l.values[i])];
        });
        // A gap in the data is a gap in the line.
        const runs = points.reduce((list, p, i) => { if (!p) list.push([]); else list.at(-1).push([...p, i]); return list; }, [[]]).filter((r) => r.length);
        runs.forEach((run, r) => {
          const d = run.map(([px, py], i) => `${i ? 'L' : 'M'}${px} ${py}`).join('');
          if (kind === 'area') {
            const under = [...run].reverse().map(([px, , i]) => `L${px} ${y(stacked ? floor[i] : Math.max(from, 0))}`).join('');
            marks.push(h('path', { key: `a${s}-${r}`, d: `${d}${under}Z`, fill: l.color, opacity: stacked ? 0.4 : 0.14 }));
          }
          marks.push(run.length > 1 ? h('path', { key: `l${s}-${r}`, d, fill: 'none', stroke: l.color, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' })
            : h('circle', { key: `l${s}-${r}`, cx: run[0][0], cy: run[0][1], r: 3, fill: l.color }));
        });
        if (over !== null && points[over]) marks.push(h('circle', { key: `o${s}`, cx: points[over][0], cy: points[over][1], r: 4, fill: l.color }));
      });
    }
    const say = (i) => `${labels[i]}: ${lines.map((l) => `${l.name ? `${l.name} ` : ''}${showCardValue(l.values[i])}${unit}`).join(', ')}`;
    const at = (event) => {
      const inside = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
      setOver(Math.min(count - 1, Math.max(0, Math.floor(inside / band))));
    };
    return h('div', { ref: box, className: 'dsos-ui-chart' },
      width > 0 && h('svg', {
        height, viewBox: `0 0 ${width} ${height}`, role: 'img', tabIndex: 0,
        'aria-label': over === null ? `${cardText(node.title) || 'Chart'}. ${labels.slice(0, 40).map((_, i) => say(i)).join('; ')}` : say(over),
        onPointerMove: at, onPointerLeave: () => setOver(null), onBlur: () => setOver(null),
        onKeyDown: (event) => {
          const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
          if (!by) return;
          event.preventDefault();
          setOver(over === null ? (by > 0 ? 0 : count - 1) : Math.min(count - 1, Math.max(0, over + by)));
        },
      },
      ticks.map((t) => h('g', { key: t },
        h('line', { x1: left, x2: plot.right, y1: y(t), y2: y(t), stroke: 'var(--dsw-alias-border-l3)', strokeDasharray: Math.abs(t) < 1e-9 ? undefined : '1 5', strokeLinecap: 'round' }),
        h('text', { x: left - 8, y: y(t) + 4, textAnchor: 'end' }, short(t) + unit))),
      marks,
      labels.map((l, i) => i % skip === 0 && h('text', { key: i, x: x(i), y: height - 6, textAnchor: 'middle' }, l.length > 14 ? `${l.slice(0, 13)}…` : l))),
      over !== null && over < count && h('div', { className: 'dsos-ui-tip', style: x(over) > width / 2 ? { right: width - x(over) + 12 } : { left: x(over) + 12 } },
        h('div', { className: 'dsos-ui-muted' }, labels[over]),
        lines.map((l, s) => h('div', { key: s }, h('span', { className: 'dsos-ui-swatch', style: { background: l.color } }), l.name, h('b', null, showCardValue(l.values[over]) + unit)))),
      lines.length > 1 && h(Legend, { items: lines }));
  }

  function Spark({ data }) {
    const { values } = useContext(Card);
    const points = cardList(data).map((v) => cardAmount(v, values)).filter(Number.isFinite);
    if (points.length < 2) return null;
    const low = Math.min(...points);
    const span = Math.max(...points) - low || 1;
    const d = points.map((v, i) => `${i ? 'L' : 'M'}${2 + i / (points.length - 1) * 96} ${22 - (v - low) / span * 20}`).join('');
    return h('svg', { viewBox: '0 0 100 24', width: 100, height: 24, 'aria-hidden': true, style: { display: 'block', marginTop: 4 } },
      h('path', { d, fill: 'none', stroke: '#D71921', strokeWidth: 1.5, strokeLinejoin: 'round', strokeLinecap: 'round' }));
  }

  function CopyButton({ text, label }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1000);
      } catch { /* Clipboard access was refused; the icon stays as it was. */ }
    };
    return label ? h(Button, { icon: copied ? 'check' : 'copy', onClick: copy }, copied ? 'Copied' : label)
      : h(Button, { icon: copied ? 'check' : 'copy', label: copied ? 'Copied' : 'Copy', onClick: copy });
  }

  /** Label, hint and error around one control. */
  function Labelled({ node, id, group, children }) {
    const { values, errors } = useContext(Card);
    const error = errors[node.name];
    const label = fillCard(node.label, values);
    return h('div', { className: 'dsos-ui-field', 'data-field': node.name, ...group ? { role: 'group', 'aria-labelledby': `${id}-label` } : {} },
      label && h(group ? 'span' : 'label', { className: 'dsos-ui-label', id: `${id}-label`, htmlFor: group ? undefined : id }, label, node.required && ' *'),
      children,
      node.hint && h('div', { className: 'dsos-ui-hint' }, h(Rich, { text: node.hint })),
      error && h('div', { className: 'dsos-ui-error', role: 'alert' }, error));
  }

  const Tick = (props) => h('span', { className: 'dsos-ui-tick' }, h('input', props), h(Icon, { name: 'check', size: 12 }));

  function Table({ node }) {
    const { values, set, locked } = useContext(Card);
    const fill = useFill();
    const [sort, setSort] = usePart(node, 'sort', null);
    const [query, setQuery] = usePart(node, 'query', '');
    const [all, setAll] = usePart(node, 'all', false);
    const { columns, rows, plain } = useMemo(() => cardTable(node), [node]);
    if (!columns.length) return null;
    const numbers = columns.map((_, c) => rows.length > 0 && rows.every((r) => plain(r.cells[c]) === '' || /^[-+$€£¥ ]*\d[\d.,\s]*[%a-zA-Z]{0,3}$/.test(plain(r.cells[c]))));
    const words = query.trim().toLowerCase();
    let found = words ? rows.filter((r) => r.cells.some((c) => plain(c).toLowerCase().includes(words))) : rows;
    if (sort) {
      found = [...found].sort((a, b) => {
        const [p, q] = [plain(a.cells[sort.column]), plain(b.cells[sort.column])];
        const [n, m] = [p, q].map(looseNumber);
        return (Number.isNaN(n) || Number.isNaN(m) ? p.localeCompare(q, undefined, { numeric: true }) : n - m) * sort.by;
      });
    }
    const shown = all ? found : found.slice(0, ROWS);
    const picked = node.select ? values[node.name] : [];
    const many = node.select === 'multi';
    const pick = (id) => set(node.name, picked.includes(id) ? picked.filter((x) => x !== id) : many ? [...picked, id] : [id]);
    const align = (c) => columns[c].align ?? (numbers[c] ? 'right' : undefined);
    const table = h(React.Fragment, null,
      rows.length > ROWS && h(Search, { label: 'Filter rows', value: query, onChange: setQuery }),
      h('div', { className: 'dsos-ui-scroll' }, h('table', null,
        h('thead', null, h('tr', null, node.select && h('th', null), columns.map((c, i) => h('th', { key: i, 'data-align': align(i), 'aria-sort': sort?.column === i ? (sort.by > 0 ? 'ascending' : 'descending') : undefined },
          h('button', {
            type: 'button', className: 'dsos-ui-sort', 'data-on': sort?.column === i ? '' : undefined,
            onClick: () => setSort(sort?.column !== i ? { column: i, by: 1 } : sort.by > 0 ? { column: i, by: -1 } : null),
          }, fill(c.label), sort?.column === i && (sort.by > 0 ? ' ↑' : ' ↓')))))),
        h('tbody', null, shown.map((r) => h('tr', { key: r.at, 'data-picked': picked.includes(r.id) ? '' : undefined },
          node.select && h('td', null, h('label', { className: 'dsos-ui-check' }, h(Tick, { type: 'checkbox', checked: picked.includes(r.id), disabled: locked, 'aria-label': `Select ${r.id}`, onChange: () => pick(r.id) }))),
          r.cells.map((cell, c) => h('td', { key: c, 'data-align': align(c) }, cell && typeof cell === 'object'
            ? cell.href ? h(Link, { href: cell.href }, fill(cell.text)) : h(Tag, { tone: toneOf(cell.tone) }, fill(cell.text))
            : typeof cell === 'number' ? showCardValue(cell) : typeof cell === 'boolean' ? showCardValue(cell) : h(Rich, { text: cell }))))),
        !shown.length && h('tr', null, h('td', { colSpan: columns.length + 1, className: 'dsos-ui-muted' }, 'No rows.'))))),
      found.length > ROWS && h('div', { className: 'dsos-ui-more' },
        h(Button, { variant: 'ghost', onClick: () => setAll(!all) }, all ? 'Show fewer' : `Show all ${found.length}`)));
    return node.select ? h(Labelled, { node, id: node.name, group: true }, table) : h('div', null, table);
  }

  function Input({ node }) {
    const { values, errors, set, locked, submit } = useContext(Card);
    const id = useId();
    const kind = ['number', 'email', 'url', 'tel', 'date', 'time', 'datetime-local', 'month'].includes(node.kind) ? node.kind : 'text';
    const area = node.type === 'textarea';
    return h(Labelled, { node, id }, h(area ? 'textarea' : 'input', {
      id, className: 'dsos-input', type: area ? undefined : kind, value: values[node.name], placeholder: fillCard(node.placeholder, values) || undefined, disabled: locked,
      min: node.min, max: node.max, step: kind === 'number' ? node.step ?? 'any' : undefined, 'aria-invalid': errors[node.name] ? true : undefined,
      autoComplete: 'off', onChange: (e) => set(node.name, e.target.value),
      onKeyDown: (e) => { if (!area && e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } },
    }));
  }

  function Choices({ node }) {
    const { values, set, locked } = useContext(Card);
    const id = useId();
    const value = values[node.name];
    const many = node.type === 'multiselect';
    const on = (v) => (many ? value.includes(v) : value === v);
    return h(Labelled, { node, id, group: true }, h('div', { className: 'dsos-ui-options', 'data-inline': node.inline ? '' : undefined },
      node.options.map((o) => h('label', { key: o.value, className: 'dsos-ui-check' },
        h(Tick, {
          type: many ? 'checkbox' : 'radio', name: id, checked: on(o.value), disabled: locked,
          onChange: () => set(node.name, many ? (on(o.value) ? value.filter((v) => v !== o.value) : [...value, o.value]) : o.value),
        }),
        h('span', null, h(Rich, { text: o.label }), o.detail && h('div', { className: 'dsos-ui-hint' }, h(Rich, { text: o.detail })))))));
  }

  function Tabs({ node }) {
    const fill = useFill();
    const [open, setOpen] = usePart(node, 'tab', 0);
    const id = useId();
    const list = useRef(null);
    const at = Math.min(open, node.tabs.length - 1);
    if (!node.tabs.length) return null;
    const move = (event) => {
      const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: node.tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      const to = (next + node.tabs.length) % node.tabs.length;
      setOpen(to);
      list.current.children[to].focus();
    };
    return h('div', null,
      h('div', { ref: list, className: 'dsos-ui-tablist', role: 'tablist', onKeyDown: move }, node.tabs.map((t, i) => h('button', {
        key: i, id: `${id}-${i}`, type: 'button', role: 'tab', className: 'dsos-tab', 'aria-selected': i === at, 'aria-controls': `${id}-panel`, tabIndex: i === at ? 0 : -1, onClick: () => setOpen(i),
      }, fill(t.label) || `Tab ${i + 1}`))),
      h('div', { id: `${id}-panel`, role: 'tabpanel', 'aria-labelledby': `${id}-${at}` }, h(Body, { key: at, nodes: node.tabs[at].body })));
  }

  /** Back, Next and a dot for each step. */
  function Player({ at, count, onGo }) {
    return h('div', { className: 'dsos-ui-player' },
      h(Button, { disabled: at === 0, onClick: () => onGo(at - 1) }, 'Back'),
      h('div', null, Array.from({ length: count }, (_, i) => h('button', {
        key: i, type: 'button', 'aria-label': `Step ${i + 1} of ${count}`, 'aria-current': i === at ? 'step' : undefined, onClick: () => onGo(i),
      }, h('span')))),
      h(Button, { disabled: at === count - 1, onClick: () => onGo(at + 1) }, 'Next'));
  }

  function Slides({ node }) {
    const [open, setOpen] = usePart(node, 'slide', 0);
    const count = node.tabs.length;
    const at = Math.min(open, count - 1);
    if (!count) return null;
    return h('div', null,
      h('div', { 'aria-live': 'polite', style: { minHeight: 72 } },
        node.tabs[at].label && h('div', { className: 'dsos-ui-heading', style: { marginBottom: 8 } }, h(Rich, { text: node.tabs[at].label })),
        h(Body, { key: at, nodes: node.tabs[at].body })),
      count > 1 && h(Player, { at, count, onGo: setOpen }));
  }

  const wideText = (text) => [...text].reduce((sum, c) => sum + (c > '\u2e80' ? 2 : 1), 0);
  /** Break a label into at most three lines. */
  function wrapLabel(text) {
    const lines = [''];
    for (const word of text.split(/\s+/)) {
      if (lines.at(-1) && wideText(lines.at(-1)) + wideText(word) >= 20) lines.push(word);
      else lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
    }
    const kept = lines.slice(0, 3).map((l) => (l.length > 26 ? `${l.slice(0, 25)}…` : l));
    if (lines.length > 3) kept[2] = `${kept[2].slice(0, 24)}…`;
    return kept;
  }

  /** Boxes and arrows. With steps it is played through; else a click on a box tells more about it. */
  function Diagram({ node }) {
    const fill = useFill();
    const [box, width] = useWidth();
    const [at, setAt] = usePart(node, 'at', 0);
    const [picked, setPicked] = usePart(node, 'picked', null);
    const { nodes, edges, steps } = useMemo(() => readDiagram(node), [node]);
    const boxes = nodes.map((n) => {
      const lines = wrapLabel(fill(n.label));
      return { ...n, lines, w: Math.max(76, Math.max(...lines.map(wideText)) * 7.6 + 30), h: lines.length * 19 + 21 };
    });
    const shape = JSON.stringify([boxes.map((b) => [b.id, b.w, b.h]), edges, node.direction]);
    const { down, layout } = useMemo(() => {
      if (!boxes.length) return {};
      const place = (way) => ({ down: way, layout: layoutDiagram(boxes, edges, way) });
      if (node.direction === 'down' || node.direction === 'right') return place(node.direction === 'down');
      const right = place(false);
      return width && right.layout.width > width ? place(true) : right;
    }, [shape, width]);
    if (!layout) return h('div', { ref: box, className: 'dsos-ui-diagram dsos-ui-muted' }, 'No diagram yet.');

    const step = steps[Math.min(at, steps.length - 1)];
    const chosen = !step && boxes.find((b) => b.id === picked);
    const focus = new Set(step ? step.focus : chosen ? [chosen.id] : []);
    const lit = (e) => (step ? focus.size > 1 && focus.has(e.from) && focus.has(e.to) : focus.has(e.from) || focus.has(e.to));
    const beside = new Set(chosen ? edges.filter(lit).flatMap((e) => [e.from, e.to]) : []);
    const dim = (on) => (focus.size && !on ? '' : undefined);
    const details = boxes.some((b) => b.detail);
    const tap = (b) => {
      if (!steps.length) { setPicked(picked === b.id ? null : b.id); return; }
      const next = steps.findIndex((s) => s.focus.includes(b.id));
      if (next >= 0) setAt(next);
    };
    const pad = 10;
    const [w, t] = [layout.width + pad * 2, layout.height + pad * 2];
    const said = step ?? (chosen ? { title: chosen.label, text: chosen.detail } : null);
    return h('div', null,
      h('div', { ref: box, className: 'dsos-ui-diagram' }, h('svg', {
        viewBox: `${-pad} ${-pad} ${w} ${t}`, style: { width: w, maxWidth: '100%', minWidth: w * 0.7 }, role: 'group',
        'aria-label': `Diagram: ${edges.map((e) => `${e.from} to ${e.to}`).join(', ') || boxes.map((b) => b.label).join(', ')}`,
      },
      edges.map((e, i) => {
        const { points, back } = layout.paths[i];
        const on = lit(e);
        const d = points.slice(1).reduce((path, [x, y], k) => {
          const [px, py] = points[k];
          return path + (down ? `C${px} ${(py + y) / 2} ${x} ${(py + y) / 2} ${x} ${y}` : `C${(px + x) / 2} ${py} ${(px + x) / 2} ${y} ${x} ${y}`);
        }, `M${points[0][0]} ${points[0][1]}`);
        const [tx, ty] = back ? points[0] : points.at(-1);
        const from = back ? 7 : -7;
        const half = Math.floor((points.length - 1) / 2);
        const [mx, my] = [0, 1].map((k) => (points[half][k] + points[half + 1][k]) / 2);
        return h('g', { key: i, className: 'dsos-ui-edge', 'data-on': on ? '' : undefined, 'data-dim': dim(on), 'data-back': back ? '' : undefined },
          h('path', { d }),
          h('polygon', { points: down ? `${tx},${ty} ${tx - 4},${ty + from} ${tx + 4},${ty + from}` : `${tx},${ty} ${tx + from},${ty - 4} ${tx + from},${ty + 4}` }),
          e.label && h('text', { x: mx, y: my + (down ? 4 : -6), textAnchor: 'middle', style: { fontSize: 11.5 } }, ((l) => (l.length > 24 ? `${l.slice(0, 23)}…` : l))(fill(e.label))));
      }),
      boxes.map((b) => {
        const [x, y] = layout.at.get(b.id);
        const can = steps.length ? steps.some((s) => s.focus.includes(b.id)) : details || edges.length > 0;
        return h('g', {
          key: b.id, className: 'dsos-ui-node', transform: `translate(${x} ${y})`, 'data-tone': b.tone, 'data-on': focus.has(b.id) ? '' : undefined, 'data-dim': dim(focus.has(b.id) || beside.has(b.id)),
          ...can ? {
            role: 'button', tabIndex: 0, 'aria-label': b.label, 'aria-pressed': focus.has(b.id), onClick: () => tap(b),
            onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); tap(b); } },
          } : {},
        },
        h('rect', { x: -b.w / 2, y: -b.h / 2, width: b.w, height: b.h, rx: 11 }),
        b.lines.map((l, i) => h('text', { key: i, y: (i - (b.lines.length - 1) / 2) * 19 + 4.5, textAnchor: 'middle', style: { fontSize: 13 } }, l)),
        !steps.length && b.detail && h('circle', { cx: b.w / 2 - 9, cy: -b.h / 2 + 9, r: 2.5, fill: '#D71921' }));
      }))),
      (steps.length > 0 || details) && h('div', { className: 'dsos-ui-say', 'aria-live': 'polite' }, said
        ? [said.title && h('div', { key: 'title', className: 'dsos-ui-heading' }, h(Rich, { text: said.title })), said.text && h('div', { key: 'text' }, h(Rich, { text: said.text }))]
        : h('div', { className: 'dsos-ui-muted' }, 'Click a box to read more.')),
      steps.length > 1 && h(Player, { at: Math.min(at, steps.length - 1), count: steps.length, onGo: setAt }));
  }

  function Fold({ node }) {
    const fill = useFill();
    const [open, setOpen] = usePart(node, 'open', node.open === true);
    return h('div', null, h('button', { type: 'button', className: 'dsos-ui-fold', 'aria-expanded': open, onClick: () => setOpen(!open) },
      h(Icon, { name: 'chevron', size: 14 }), fill(node.label) || 'Details'),
    open && h('div', null, h(Body, { nodes: node.body })));
  }

  function Stat({ node }) {
    const { values } = useContext(Card);
    const unit = cardText(node.unit);
    const value = typeof node.value === 'number' ? showCardValue(node.value) : fillCard(node.value, values);
    return h('div', null,
      h('div', { className: 'dsos-ui-label dsos-ui-muted' }, fillCard(node.label, values)),
      h('div', { className: 'dsos-ui-stat-value' }, value, unit),
      node.delta !== undefined && h('div', { className: 'dsos-ui-stat-delta dsos-ui-tone', 'data-tone': node.tone }, fillCard(node.delta, values)),
      node.trend && h(Spark, { data: node.trend }));
  }

  function Items({ node }) {
    const { values } = useContext(Card);
    const steps = node.type === 'steps';
    return h('div', { className: 'dsos-ui-items', role: 'list' }, cardList(node.items).map((item, i) => {
      const it = item && typeof item === 'object' ? item : { text: item };
      const status = ['done', 'active', 'failed'].includes(it.status) ? it.status : 'pending';
      const mark = steps ? (status === 'done' ? h(Icon, { name: 'check', size: 14 }) : h('span', { className: 'dsos-ui-dot', 'data-status': status }))
        : node.style === 'number' ? `${i + 1}.` : node.style === 'check' ? h(Icon, { name: it.done === false ? 'close' : 'check', size: 12 }) : h('span', { className: 'dsos-ui-dot' });
      const detail = fillCard(it.detail, values);
      return h('div', { key: i, className: 'dsos-ui-item', role: 'listitem' },
        h('span', { className: 'dsos-ui-mark', role: steps ? 'img' : undefined, 'aria-label': steps ? status : undefined }, mark),
        h('div', null, h('div', { className: steps && status === 'pending' ? 'dsos-ui-muted' : undefined }, h(Rich, { text: it.text ?? it.label }), it.tag && [' ', h(Tag, { key: 'tag', tone: toneOf(it.tone) }, fillCard(it.tag, values))]),
          detail && h('div', { className: 'dsos-ui-hint' }, h(Rich, { text: it.detail }))));
    }));
  }

  function Progress({ node }) {
    const { values } = useContext(Card);
    const max = cardAmount(node.max, values) || 100;
    const value = Math.min(max, Math.max(0, cardAmount(node.value, values) || 0));
    const on = Math.round(value / max * 30);
    return h('div', { className: 'dsos-ui-field' },
      h('div', { className: 'dsos-ui-label', style: { display: 'flex', justifyContent: 'space-between', gap: 12 } }, h('span', null, fillCard(node.label, values)), h('span', { className: 'dsos-ui-muted' }, `${Math.round(value / max * 100)}%`)),
      h('div', { className: 'dsos-ui-dots', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': value, 'aria-label': fillCard(node.label, values) || 'Progress' },
        Array.from({ length: 30 }, (_, i) => h('span', { key: i, 'data-on': i < on ? '' : undefined, 'data-head': i === on - 1 ? '' : undefined }))));
  }

  function SendButton({ node }) {
    const { values, send, locked, setHint, copy } = useContext(Card);
    const style = node.style === 'primary' || node.style === 'danger' ? node.style : 'default';
    const hint = (on) => () => setHint(on ? node : null);
    return h(Button, {
      variant: style === 'primary' ? 'primary' : 'outline', danger: style === 'danger', disabled: locked || copy, onClick: () => send(node),
      onPointerEnter: hint(true), onPointerLeave: hint(false), onFocus: hint(true), onBlur: hint(false),
    }, fillCard(node.label, values) || 'Continue');
  }

  const PARTS = {
    text: ({ node }) => h('div', { className: node.muted ? 'dsos-ui-muted' : undefined, style: { whiteSpace: 'pre-line' } }, h(Rich, { text: node.text })),
    heading: ({ node }) => h('div', { className: 'dsos-ui-heading', role: 'heading', 'aria-level': 4 }, h(Rich, { text: node.text })),
    divider: () => h('div', { className: 'dsos-ui-line', role: 'separator' }),
    row: ({ node }) => h('div', { className: 'dsos-ui-row' }, h(Parts, { nodes: node.body })),
    box: ({ node }) => h('div', { className: 'dsos-ui-box' }, node.label && h('div', { className: 'dsos-ui-label dsos-ui-muted' }, h(Rich, { text: node.label })), h(Body, { nodes: node.body })),
    tabs: Tabs,
    slides: Slides,
    diagram: Diagram,
    details: Fold,
    stat: Stat,
    table: Table,
    chart: ({ node }) => h('div', null, node.title && h('div', { className: 'dsos-ui-label', style: { marginBottom: 8 } }, h(Rich, { text: node.title })), h(node.kind === 'donut' || node.kind === 'pie' ? Donut : Plot, { node })),
    progress: Progress,
    list: Items,
    steps: Items,
    tags: ({ node }) => h('div', { className: 'dsos-pills' }, cardList(node.items).map((t, i) => h(Tag, { key: i, tone: toneOf(t?.tone) }, h(Rich, { text: t && typeof t === 'object' ? t.text : t })))),
    pairs: ({ node }) => h('div', { className: 'dsos-ui-pairs' }, cardList(node.items).filter((p) => p && typeof p === 'object').map((p, i) => h(React.Fragment, { key: i },
      h('span', { className: 'dsos-ui-muted' }, h(Rich, { text: p.label })), h('span', null, h(Rich, { text: p.value }))))),
    callout: ({ node }) => h('div', { className: 'dsos-ui-callout' }, h('span', { className: 'dsos-ui-tone', 'data-tone': node.tone }, h(Icon, { name: node.tone === 'success' ? 'done' : 'warning' })),
      h('div', null, node.title && h('div', { className: 'dsos-ui-heading' }, h(Rich, { text: node.title })), h('div', { style: { whiteSpace: 'pre-line' } }, h(Rich, { text: node.text })))),
    code: ({ node }) => h('div', { className: 'dsos-ui-code' }, h('pre', null, h('code', null, cardText(node.text))), h(CopyButton, { text: cardText(node.text) })),
    copy: function Copy({ node }) {
      const { values } = useContext(Card);
      return h(CopyButton, { text: fillCard(node.text, values), label: fillCard(node.label, values) || 'Copy' });
    },
    link: ({ node }) => h('div', { className: 'dsos-ui-link' }, h(Link, { href: node.href }, node.label ? h(Rich, { text: node.label }) : cardText(node.href))),
    input: Input,
    textarea: Input,
    radio: Choices,
    multiselect: Choices,
    select: function Choose({ node }) {
      const { values, errors, set, locked } = useContext(Card);
      return h('div', { className: 'dsos-ui-field', 'data-field': node.name },
        h(Select, {
          label: `${fillCard(node.label, values) || node.name}${node.required ? ' *' : ''}`, value: values[node.name], disabled: locked, onChange: (v) => set(node.name, v),
          items: [...values[node.name] === '' || !node.required ? [{ id: '', label: fillCard(node.placeholder, values) || 'Choose…' }] : [], ...node.options.map((o) => ({ id: o.value, label: fillCard(o.label, values) }))],
        }),
        node.hint && h('div', { className: 'dsos-ui-hint' }, h(Rich, { text: node.hint })),
        errors[node.name] && h('div', { className: 'dsos-ui-error', role: 'alert' }, errors[node.name]));
    },
    checkbox: function Check({ node }) {
      const { values, set, locked } = useContext(Card);
      return h(Labelled, { node: { ...node, label: '' } }, h('label', { className: 'dsos-ui-check' },
        h(Tick, { type: 'checkbox', checked: values[node.name], disabled: locked, onChange: (e) => set(node.name, e.target.checked) }), h('span', null, h(Rich, { text: node.label }), node.required && ' *')));
    },
    switch: function Toggle({ node }) {
      const { values, set, locked } = useContext(Card);
      return h(Labelled, { node: { ...node, label: '' } }, h('div', { className: 'dsos-ui-toggle' },
        h(Switch, { checked: values[node.name], disabled: locked, label: fillCard(node.label, values) || node.name, onChange: (v) => set(node.name, v) }), h('span', null, h(Rich, { text: node.label }))));
    },
    slider: function Slide({ node }) {
      const { values, set, locked } = useContext(Card);
      const id = useId();
      return h(Labelled, { node, id }, h('div', { className: 'dsos-ui-slider' },
        h('input', { id, type: 'range', ...cardRange(node), value: values[node.name], disabled: locked, onChange: (e) => set(node.name, Number(e.target.value)) }),
        h('output', { htmlFor: id }, showCardValue(values[node.name]) + cardText(node.unit))));
    },
    button: SendButton,
  };

  function Parts({ nodes }) {
    const { values } = useContext(Card);
    return (nodes ?? []).map((node) => {
      if (!isCardPartShown(node, values)) return null;
      const Part = Object.hasOwn(PARTS, node.type) ? PARTS[node.type] : null;
      return Part ? h(Part, { key: node.key, node })
        : h('div', { key: node.key, className: 'dsos-ui-hint' }, `“${cardText(node.type).slice(0, 40)}” cannot be drawn.`);
    });
  }
  const Body = ({ nodes }) => h('div', { className: 'dsos-ui-body' }, h(Parts, { nodes }));

  /** A card that fails to draw shows its source instead of breaking the chat. */
  class Guard extends React.Component {
    constructor(props) { super(props); this.state = { code: null }; }

    static getDerivedStateFromError() { return { failed: true }; }

    static getDerivedStateFromProps(props, state) { return props.code === state.code ? null : { code: props.code, failed: false }; }

    render() { return this.state.failed ? this.props.fallback : this.props.children; }
  }

  /** Large view over the app, below our dialogs and menus. */
  function Full({ onClose, children }) {
    const box = useRef(null);
    const close = useRef(onClose);
    close.current = onClose;
    useLayoutEffect(() => {
      const previous = document.activeElement;
      box.current.focus();
      const keydown = (event) => {
        if (event.defaultPrevented || event.isComposing || [...document.querySelectorAll('[aria-modal="true"]')].at(-1) !== box.current) return;
        if (event.key === 'Escape') { event.preventDefault(); close.current(); }
        if (event.key !== 'Tab') return;
        const all = [...box.current.querySelectorAll('button, input, textarea, a[href], [tabindex="0"]')].filter((x) => !x.disabled && x.tabIndex >= 0);
        const edge = event.shiftKey ? all[0] : all.at(-1);
        if (document.activeElement !== edge && document.activeElement !== box.current && box.current.contains(document.activeElement)) return;
        event.preventDefault();
        (event.shiftKey ? all.at(-1) : all[0])?.focus();
      };
      document.addEventListener('keydown', keydown);
      return () => {
        document.removeEventListener('keydown', keydown);
        if (previous?.isConnected) previous.focus({ preventScroll: true });
      };
    }, []);
    return createPortal(h('div', { className: 'dsos-modal dsos-ui-full', role: 'presentation' },
      h('div', { className: 'dsos-modal-mask', 'aria-hidden': true, onClick: onClose }), children(box)), document.body);
  }

  // What was typed survives a reload. The newest cards are kept.
  const KEPT = 'dsh-os:ui:';
  const recall = (key) => { try { return JSON.parse(localStorage.getItem(KEPT + key))?.values; } catch { return undefined; } };
  function keep(key, values) {
    try {
      localStorage.setItem(KEPT + key, JSON.stringify({ at: Date.now(), values }));
      const all = Object.keys(localStorage).filter((k) => k.startsWith(KEPT));
      if (all.length <= 200) return;
      const age = (k) => { try { return JSON.parse(localStorage.getItem(k)).at; } catch { return 0; } };
      for (const old of all.sort((a, b) => age(a) - age(b)).slice(0, 50)) localStorage.removeItem(old);
    } catch { /* storage is full or off */ }
  }

  // The cards you saved, shared by the page and the bookmark on every card.
  const saved = (() => {
    let state = { cards: null, error: '' };
    let asked = false;
    const listeners = new Set();
    const set = (next) => { state = next; for (const fn of listeners) fn(); };
    const call = async (body) => {
      const response = await fetch('api/dsh-os/cards', {
        credentials: 'same-origin', cache: 'no-store',
        ...body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-os': 'cards' }, body: JSON.stringify(body) } : {},
      });
      if (response.status === 404) throw new Error('Restart the app to finish setting up bookmarks.');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Bookmarks request failed (HTTP ${response.status}).`);
      set({ cards: result.cards, error: '' });
    };
    const load = () => { asked = true; return call().catch((error) => set({ ...state, error: error.message })); };
    const subscribe = (fn) => {
      listeners.add(fn);
      if (!asked) load();
      return () => listeners.delete(fn);
    };
    return { act: call, load, use: () => useSyncExternalStore(subscribe, () => state) };
  })();

  /** Keeps a card, with what is filled in, on the Bookmarks page. */
  function Bookmark({ code, title, values, sessionId, notify }) {
    const { cards } = saved.use();
    const [busy, setBusy] = useState(false);
    const own = plainCard(code);
    const kept = cards?.find((c) => c.code === own);
    const toggle = async () => {
      setBusy(true);
      try {
        await saved.act(kept ? { action: 'remove', id: kept.id } : { action: 'save', code: own, title, values, session: sessionId });
        notify(kept ? 'Removed from Bookmarks.' : 'Added to Bookmarks.');
      } catch (error) {
        notify(error.message, true);
      } finally {
        setBusy(false);
      }
    };
    return h(Button, { icon: kept ? 'bookmarked' : 'bookmark', label: kept ? 'Remove bookmark' : 'Bookmark', 'aria-pressed': Boolean(kept), disabled: busy, onClick: toggle });
  }

  // Shared by every card in a chat: the history is read once per change.
  const histories = new WeakMap();
  function historyOf(window) {
    if (!histories.has(window)) histories.set(window, cardHistory(window.entries));
    return histories.get(window);
  }
  const bindingOf = (sessionId) => (sessionId === undefined ? undefined : ctx.get('sessions')?.binding(sessionId));

  function useStatus(sessionId, card, code) {
    const source = bindingOf(sessionId)?.eventSource;
    const subscribe = useCallback((fn) => source?.subscribe(fn) ?? (() => {}), [source]);
    // As text, so that a card is drawn again only when its own status changes.
    const status = useSyncExternalStore(subscribe, () => (source && card ? JSON.stringify(cardStatus(historyOf(source.getSnapshot()), card, code)) : '{}'));
    return useMemo(() => JSON.parse(status), [status]);
  }

  /** The buttons on show, in order. */
  const buttonsIn = (nodes, values) => nodes.filter((node) => isCardPartShown(node, values)).flatMap((node) => (node.type === 'button' ? [node]
    : buttonsIn([...node.body ?? [], ...(node.tabs ?? []).flatMap((t) => t.body)], values)));

  // Words sent but not in the chat yet, so that leaving and coming back does not open the card again.
  const outbox = new Map();

  /** `copy` is a saved card: it works on its own, but its buttons have no chat to send to. */
  function CardView({ code, card, complete, streaming, sessionId, denied, copy }) {
    const key = `${copy ? `saved-${copy.at}` : sessionId}:${card.id}:${cardHash(plainCard(code))}`;
    const [edits, setEdits] = useState(() => (streaming ? undefined : recall(key) ?? copy?.values));
    const [errors, setErrors] = useState({});
    const [hint, setHint] = useState(null);
    const [asking, setAsking] = useState(null);
    const [sent, setSent] = useState(() => outbox.get(key) ?? null); // null, 'sending', or the words that went out
    const [again, setAgain] = useState(false);
    const [full, setFull] = useState(false);
    const [source, setSource] = useState(false);
    const [notify, toast] = useToast();
    const busy = useRef(false);
    const view = useRef(null);
    const inline = useRef(null);
    const [parts] = useState(() => new Map());
    const values = useMemo(() => startCardValues(card.fields, edits), [card, edits]);
    const status = useStatus(sessionId, card, code);
    const answer = status.answer?.words ?? (sent === 'sending' ? null : sent);
    const off = status.replaced || (!card.keep && !again && Boolean(answer));
    const locked = streaming || !complete || off || denied || sent === 'sending';

    const closed = useRef(locked);
    closed.current = locked;
    useEffect(() => { if (locked) setAsking(null); }, [locked]);
    useEffect(() => { if (status.answer || status.replaced) outbox.delete(key); }, [status, key]);
    const shrink = () => { setFull(false); setTimeout(() => inline.current?.querySelector('[aria-label="Expand"]')?.focus({ preventScroll: true })); };

    const set = (name, value) => {
      const next = { ...values, [name]: value };
      setEdits(next);
      setHint(null);
      setErrors((old) => { const { [name]: _, ...rest } = old; return rest; });
      keep(key, next);
    };
    const deliver = async (button) => {
      if (busy.current || closed.current) return;
      const { words, text } = cardMessage(card, button, values);
      busy.current = true;
      setSent('sending');
      try {
        const session = bindingOf(sessionId)?.session;
        if (!session) throw new Error('This chat is not open.');
        const result = await session.prompt([{ type: 'text', text }], 'queue');
        if (!result.ok) throw new Error(result.error.message);
        outbox.set(key, words);
        setSent(words);
        setAgain(false);
      } catch (error) {
        setSent(null);
        notify(`Not sent: ${error.message}`, true);
      } finally {
        busy.current = false;
      }
    };
    const send = (button) => {
      if (locked || copy || !button) return;
      const wrong = button.include === false ? {} : checkCard(card, values);
      setErrors(wrong);
      const first = Object.keys(wrong)[0];
      if (first) {
        const field = view.current?.querySelector(`[data-field="${first}"]`);
        if (field) field.querySelector('input, textarea, button')?.focus();
        else notify(`${card.fields.find((f) => f.name === first)?.label || first}: ${wrong[first]}`, true);
        return;
      }
      if (button.confirm || button.style === 'danger') setAsking(button);
      else deliver(button);
    };

    const buttons = buttonsIn(card.body, values);
    const primary = buttons.find((b) => b.style === 'primary');
    const main = primary ?? buttons[0];
    const preview = (hint ?? main) && cardMessage(card, hint ?? main, values);
    const tree = { parts, values, errors, set, locked, copy: Boolean(copy), send, setHint, submit: () => send(primary ?? (buttons.length === 1 ? main : undefined)) }; // Enter never picks between buttons.
    const foot = streaming ? [h('span', { key: 'dot', className: 'dsos-ui-building' }), h('span', { key: 'text' }, 'Building…')]
      : !complete ? h('span', null, 'The reply stopped before this card was finished.')
        : status.replaced ? [h(Tag, { key: 'tag', tone: 'outline' }, 'Updated below')]
          : answer && !again && !(card.keep && hint) ? [h(Tag, { key: 'tag', tone: 'success' }, 'Sent'), h('span', { key: 'text' }, answer),
            !card.keep && !denied && h('button', { key: 'again', type: 'button', className: 'dsos-ui-again', onClick: () => { outbox.delete(key); setAgain(true); setSent(null); } }, 'Answer again')]
            : sent === 'sending' ? h('span', null, 'Sending…')
              : copy ? main && h('span', null, 'Saved copy. Its buttons work in the chat it came from.')
              : denied ? main && h('span', null, 'You cannot send messages in this chat.')
                : preview && h('span', { title: preview.text }, `Sends: ${[preview.words, ...preview.lines.map((l) => l.slice(2))].join(' · ')}`);

    const draw = (box) => h('div', {
      ref: box ?? inline, className: 'dsos-card', 'data-off': off ? '' : undefined, ...box ? { role: 'dialog', 'aria-modal': true, 'aria-label': card.title || 'Card', tabIndex: -1 } : {},
    },
    h('div', { className: 'dsos-card-header' }, h('span', null, 'ui'), h('div', { className: 'dsos-card-actions' },
      !copy && !streaming && complete && h(Bookmark, { code, title: fillCard(card.title, values), values, sessionId, notify }),
      h(Button, { icon: source ? 'eye' : 'code', label: source ? 'Show card' : 'Show source', onClick: () => setSource(!source) }),
      source && h(CopyButton, { text: code }),
      h(Button, { icon: box ? 'close' : 'fullscreen', label: box ? 'Close' : 'Expand', onClick: box ? shrink : () => setFull(true) }))),
    source ? h('pre', null, h('code', null, code)) : h('div', { ref: view, className: 'dsos-ui' },
      card.title && (!copy || box) && h('div', { className: 'dsos-ui-title', role: 'heading', 'aria-level': 3 }, h(Rich, { text: card.title })),
      card.subtitle && h('div', { className: 'dsos-ui-subtitle' }, h(Rich, { text: card.subtitle })),
      h(Body, { nodes: card.body }),
      foot && h('div', { className: 'dsos-ui-foot', role: 'status' }, foot)));

    const asked = asking && cardMessage(card, asking, values);
    return h(Card.Provider, { value: tree },
      full ? h(React.Fragment, null, h('div', { className: 'dsos-note' }, 'This card is open in the large view.'), h(Full, { onClose: shrink, children: draw })) : draw(),
      asked && h(Confirm, {
        title: `${asked.words.slice(0, 80)}?`, action: fillCard(asking.label, values) || 'Send', danger: asking.style === 'danger', onClose: () => setAsking(null), onConfirm: () => deliver(asking),
      }, typeof asking.confirm === 'string' ? fillCard(asking.confirm, values) : 'This is sent to the agent:', h('span', { className: 'dsos-ui-preview' }, asked.text)),
      toast);
  }

  function CardFence({ code, streaming, children, sessionId, useAccess }) {
    const denied = useAccess?.('session/prompt') === false;
    const read = useMemo(() => {
      try {
        const { value, complete } = parseCard(code);
        return { card: readCard(value, code), complete };
      } catch (error) {
        return { error: error.message };
      }
    }, [code]);
    if (read.error || !(read.card.body.length || read.card.title)) {
      if (streaming) return h('div', { className: 'dsos-card' }, h('div', { className: 'dsos-card-header' }, 'ui'), h('div', { className: 'dsos-ui' }, h('div', { className: 'dsos-ui-foot', style: { marginTop: 0 } }, h('span', { className: 'dsos-ui-building' }), h('span', null, 'Building…'))));
      return h('div', null, children, h('div', { role: 'status', className: 'dsos-note' }, `Could not draw this card: ${read.error ?? 'it is empty.'}`));
    }
    return h(Guard, { code, fallback: children }, h(CardView, { code, ...read, streaming, sessionId, denied }));
  }

  ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
    name: 'conversation.chat.markdown.fence', key: 'ui', id: 'dsh-os-ui',
  }, CardFence));

  /** A saved card on the Bookmarks page. */
  function SavedCard({ record }) {
    const read = useMemo(() => {
      try { return { card: readCard(parseCard(record.code).value, record.code) }; } catch (error) { return { error: error.message }; }
    }, [record.code]);
    const source = h('div', { className: 'dsos-prose' }, record.code);
    return read.error ? source : h(Guard, { code: record.code, fallback: source }, h(CardView, { code: record.code, card: read.card, complete: true, copy: record }));
  }
  installCardsPage(ctx, React, ui, { saved, draw: (record) => h(SavedCard, { key: `${record.id}-${record.at}`, record }) });

  const replies = new WeakMap();
  function repliesOf(window) {
    if (!replies.has(window)) replies.set(window, plainReplies(window.entries));
    return replies.get(window);
  }

  /** Under a longer reply without a card: asks the agent to draw it. */
  function ShowMe({ sessionId, messageId, useAccess }) {
    const denied = useAccess?.('session/prompt') === false;
    const binding = bindingOf(sessionId);
    const source = binding?.eventSource;
    const subscribe = useCallback((fn) => source?.subscribe(fn) ?? (() => {}), [source]);
    const text = useSyncExternalStore(subscribe, () => (source ? repliesOf(source.getSnapshot()).get(messageId) : undefined));
    const [asked, setAsked] = useState(false);
    const [notify, toast] = useToast();
    if (denied || !text) return toast;
    const ask = async () => {
      setAsked(true);
      try {
        const result = await binding.session.prompt([{ type: 'text', text: showMeMessage(text) }], 'queue');
        if (!result.ok) throw new Error(result.error.message);
        setTimeout(setAsked, 3000, false); // Long enough not to ask twice by accident.
      } catch (error) {
        setAsked(false);
        notify(`Not sent: ${error.message}`, true);
      }
    };
    return h(React.Fragment, null,
      h('button', { type: 'button', className: 'dsos-button dsos-show', 'data-variant': 'ghost', 'data-icon-only': '', 'aria-label': 'Show me as a card', title: 'Show me as a card', disabled: asked, onClick: ask },
        h(Icon, { name: 'show' })), toast);
  }
  ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
    name: 'conversation.chat.assistant-actions', id: 'dsh-os-show-me', order: 5,
  }, ShowMe));
}
