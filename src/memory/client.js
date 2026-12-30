// Browser half of memory: the sidebar entry and the graph page. build.mjs inlines this into client.js.
function installMemoryPage(ctx, React) {
  const h = React.createElement;
  const { useCallback, useEffect, useMemo, useRef, useState } = React;
  const ID = 'dsh-os-memory';
  const COLORS = { Projects: '#D71921', Preferences: '#FFB02E', Knowledge: 'currentColor', Daily: '#8F8F8F', Inbox: '#8F8F8F' };
  const text = 'var(--dsw-alias-label-primary)';
  const muted = 'var(--dsw-alias-label-secondary)';
  const line = '1px solid var(--dsw-alias-border-l2)';

  /** Small force layout, run once per data load. */
  function layout(nodes, links) {
    const points = new Map(nodes.map((n, i) => {
      const angle = i * 2.39996;
      const radius = 40 * Math.sqrt(i + 1);
      return [n.id, { x: radius * Math.cos(angle), y: radius * Math.sin(angle), dx: 0, dy: 0 }];
    }));
    const all = [...points.values()];
    for (let step = 0; step < 250; step += 1) {
      const heat = 12 * (1 - step / 250) + 0.5;
      for (const p of all) { p.dx = -p.x * 0.02; p.dy = -p.y * 0.02; }
      for (let i = 0; i < all.length; i += 1) {
        for (let j = i + 1; j < all.length; j += 1) {
          const a = all[i]; const b = all[j];
          const x = a.x - b.x || 0.1; const y = a.y - b.y || 0.1;
          const push = 6000 / (x * x + y * y);
          a.dx += x * push * 0.05; a.dy += y * push * 0.05;
          b.dx -= x * push * 0.05; b.dy -= y * push * 0.05;
        }
      }
      for (const { source, target } of links) {
        const a = points.get(source); const b = points.get(target);
        const x = b.x - a.x; const y = b.y - a.y;
        const pull = (Math.hypot(x, y) - 110) * 0.0008 * 25;
        const d = Math.hypot(x, y) || 1;
        a.dx += (x / d) * pull; a.dy += (y / d) * pull;
        b.dx -= (x / d) * pull; b.dy -= (y / d) * pull;
      }
      for (const p of all) {
        const d = Math.hypot(p.dx, p.dy) || 1;
        p.x += (p.dx / d) * Math.min(d, heat);
        p.y += (p.dy / d) * Math.min(d, heat);
      }
    }
    return new Map([...points].map(([id, p]) => [id, { x: p.x, y: p.y }]));
  }

  function Graph({ data, selected, onSelect }) {
    const svg = useRef(null);
    const drag = useRef(null);
    const [size, setSize] = useState({ width: 800, height: 600 });
    const [view, setView] = useState({ x: 0, y: 0, k: 1 });
    const [points, setPoints] = useState(() => layout(data.nodes, data.links));
    useEffect(() => { setPoints(layout(data.nodes, data.links)); }, [data]);

    useEffect(() => {
      const node = svg.current;
      const resize = new ResizeObserver(() => setSize({ width: node.clientWidth, height: node.clientHeight }));
      resize.observe(node);
      // Registered directly: React's wheel listener is passive and cannot stop page scroll.
      const wheel = (event) => {
        event.preventDefault();
        const box = node.getBoundingClientRect();
        const px = event.clientX - box.left - box.width / 2;
        const py = event.clientY - box.top - box.height / 2;
        setView((v) => {
          const k = Math.min(4, Math.max(0.2, v.k * Math.exp(-event.deltaY * 0.0015)));
          return { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
        });
      };
      node.addEventListener('wheel', wheel, { passive: false });
      return () => { resize.disconnect(); node.removeEventListener('wheel', wheel); };
    }, []);

    const degree = useMemo(() => {
      const count = new Map();
      for (const l of data.links) for (const id of [l.source, l.target]) count.set(id, (count.get(id) ?? 0) + 1);
      return count;
    }, [data]);
    const near = new Set(selected ? [selected] : []);
    for (const l of data.links) {
      if (l.source === selected) near.add(l.target);
      if (l.target === selected) near.add(l.source);
    }

    const down = (event, id) => {
      event.stopPropagation();
      svg.current.setPointerCapture(event.pointerId);
      drag.current = { id, x: event.clientX, y: event.clientY, moved: false };
    };
    const move = (event) => {
      const d = drag.current;
      if (!d) return;
      const x = event.clientX - d.x; const y = event.clientY - d.y;
      if (!d.moved && Math.hypot(x, y) < 3) return;
      drag.current = { ...d, x: event.clientX, y: event.clientY, moved: true };
      if (d.id === null) setView((v) => ({ ...v, x: v.x + x, y: v.y + y }));
      else {
        setPoints((old) => {
          const p = old.get(d.id);
          return p ? new Map(old).set(d.id, { x: p.x + x / view.k, y: p.y + y / view.k }) : old;
        });
      }
    };
    const up = () => {
      const d = drag.current;
      drag.current = null;
      if (d && !d.moved) onSelect(d.id);
    };

    return h('svg', {
      ref: svg, onPointerDown: (e) => down(e, null), onPointerMove: move, onPointerUp: up, onPointerCancel: up,
      style: { flex: 1, minWidth: 0, height: '100%', color: text, cursor: 'grab', touchAction: 'none', userSelect: 'none' },
    }, h('g', { transform: `translate(${size.width / 2 + view.x} ${size.height / 2 + view.y}) scale(${view.k})` },
      data.links.map((l) => {
        const a = points.get(l.source); const b = points.get(l.target);
        if (!a || !b) return null;
        const hot = l.source === selected || l.target === selected;
        return h('line', {
          key: `${l.source}>${l.target}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          stroke: hot ? '#D71921' : 'currentColor', strokeOpacity: hot ? 0.9 : 0.25, strokeWidth: 1.5,
          strokeDasharray: hot ? undefined : '1 5', strokeLinecap: 'round',
        });
      }),
      data.nodes.map((n) => {
        const p = points.get(n.id);
        if (!p) return null;
        const r = 6 + Math.min(8, (degree.get(n.id) ?? 0) * 2);
        return h('g', {
          key: n.id, transform: `translate(${p.x} ${p.y})`, onPointerDown: (e) => down(e, n.id),
          tabIndex: 0, role: 'button', 'aria-label': n.id,
          onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(n.id); } },
          style: { cursor: 'pointer', opacity: selected && !near.has(n.id) ? 0.3 : 1 },
        },
        n.id === selected && h('circle', { r: r + 6, fill: 'none', stroke: '#D71921', strokeWidth: 1.5, strokeDasharray: '1 5', strokeLinecap: 'round' }),
        h('circle', { r, fill: COLORS[n.folder] ?? 'currentColor' }),
        h('text', { y: r + 16, textAnchor: 'middle', fill: 'currentColor', fontSize: 12 }, n.title));
      })));
  }

  function MemoryPage() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [selected, setSelected] = useState(null);

    const load = useCallback(async () => {
      setError('');
      try {
        const response = await fetch('api/dsh-os/memory-graph', { credentials: 'same-origin', cache: 'no-store' });
        if (response.status === 404) throw new Error('Restart the app to finish setting up the memory page.');
        if (!response.ok) throw new Error(`Could not load memory (HTTP ${response.status}).`);
        setData(await response.json());
      } catch (failure) {
        setError(failure.message);
      }
    }, []);
    useEffect(() => {
      load();
      window.addEventListener('focus', load);
      return () => window.removeEventListener('focus', load);
    }, [load]);

    const note = data?.nodes.find((n) => n.id === selected);
    const center = (message) => h('div', { style: { margin: 'auto', color: muted, padding: 24, textAlign: 'center' } }, message);
    const button = (label, onClick) => h('button', {
      type: 'button', onClick,
      style: { background: 'transparent', color: text, border: line, borderRadius: 999, padding: '4px 14px', cursor: 'pointer', font: 'inherit' },
    }, label);

    return h('div', { style: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minWidth: 0, color: text, background: 'var(--dsw-alias-bg-base)' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 16, padding: '44px 20px 12px', borderBottom: line, flexWrap: 'wrap' } },
        h('h2', { style: { margin: 0, fontSize: 24 } }, 'Memory'),
        data && h('span', { style: { color: muted, fontSize: 13 } }, `${data.nodes.length} notes, ${data.links.length} links`),
        h('span', { style: { display: 'flex', gap: 12, fontSize: 12, color: muted } },
          ['Projects', 'Preferences', 'Knowledge', 'Daily'].map((folder) => h('span', { key: folder, style: { display: 'flex', alignItems: 'center', gap: 5 } },
            h('span', { style: { width: 8, height: 8, borderRadius: 4, color: text, background: COLORS[folder] } }), folder))),
        h('span', { style: { marginLeft: 'auto' } }, button('Refresh', load))),
      error ? center(error)
        : !data ? center('Loading…')
          : !data.nodes.length ? center('No memories yet. They appear here as the agent saves them.')
            : h('div', { style: { display: 'flex', flex: 1, minHeight: 0 } },
              h(Graph, { data, selected, onSelect: setSelected }),
              note && h('aside', { style: { width: 'min(360px, 45%)', borderLeft: line, padding: 20, overflow: 'auto', background: 'var(--dsw-alias-bg-layer-1)' } },
                h('div', { style: { display: 'flex', gap: 12, alignItems: 'start', justifyContent: 'space-between' } },
                  h('h3', { style: { margin: 0, fontSize: 18 } }, note.title), button('Close', () => setSelected(null))),
                h('div', { style: { color: muted, fontSize: 12, marginTop: 6 } }, `${note.folder}${note.updated ? `, updated ${note.updated}` : ''}`),
                h('div', { style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginTop: 16, lineHeight: 1.6 } }, note.body))));
  }

  function MemoryIcon({ size }) {
    return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
      h('path', { d: 'M4 4L12 6M4 4L7 12M12 6L7 12', stroke: 'currentColor', strokeWidth: 1.2, fill: 'none' }),
      h('circle', { cx: 4, cy: 4, r: 2.2 }), h('circle', { cx: 12, cy: 6, r: 2.2 }), h('circle', { cx: 7, cy: 12, r: 2.2 }));
  }

  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: ID }, MemoryPage));
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: ID, order: 20, label: () => 'Memory',
  }, MemoryIcon));
}
