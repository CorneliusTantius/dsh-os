// Browser half of memory: the sidebar entry and the Memory page. build.mjs inlines this into client.js.

/** A dropdown that picks the model one of our background agents uses. Shared with the Skills page. */
function createModelPicker(React) {
  const h = React.createElement;
  const { useCallback, useEffect, useState } = React;
  return function ModelPicker({ role, label, onNotice }) {
    const [data, setData] = useState(null);
    const call = useCallback(async (body) => {
      const response = await fetch('api/dsh-os/memory', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store',
        headers: { 'content-type': 'application/json', 'x-dsh-os': 'memory' }, body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Request failed (HTTP ${response.status}).`);
      return result;
    }, []);
    const load = useCallback(() => call({ action: 'models' }).then(setData).catch((e) => onNotice(e.message)), [call, onNotice]);
    useEffect(() => { load(); }, [load]);

    const picked = data?.picked[role];
    const value = picked ? JSON.stringify([picked.provider, picked.model]) : '';
    const listed = data?.models.some((m) => m.provider === picked?.provider && m.model === picked?.model);
    const providers = [...new Set((data?.models ?? []).map((m) => m.provider))];
    const choose = async (event) => {
      const [provider, model] = event.target.value ? JSON.parse(event.target.value) : [];
      try {
        const { message } = await call({ action: 'set-model', role, provider, model });
        onNotice(message);
        await load();
      } catch (failure) {
        onNotice(failure.message);
      }
    };
    return h('label', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, label,
      h('select', {
        value, onChange: choose, disabled: !data,
        style: { maxWidth: 240, background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 999, padding: '4px 10px', font: 'inherit' },
      },
      h('option', { value: '' }, "Same as the chat"),
      picked && !listed && h('option', { value }, `${picked.model} (not listed)`),
      providers.map((id) => h('optgroup', { key: id, label: data.models.find((m) => m.provider === id).providerName },
        data.models.filter((m) => m.provider === id).map((m) => h('option', { key: m.model, value: JSON.stringify([m.provider, m.model]) }, m.name))))));
  };
}

function installMemoryPage(ctx, React) {
  const h = React.createElement;
  const { useCallback, useEffect, useMemo, useRef, useState } = React;
  const ID = 'dsh-os-memory';
  const ModelPicker = createModelPicker(React);
  const API = 'api/dsh-os/memory';
  const RED = '#D71921';
  const COLORS = { Projects: RED, Preferences: '#FFB02E', Knowledge: 'currentColor', Daily: '#8F8F8F', Inbox: '#8F8F8F' };
  const text = 'var(--dsw-alias-label-primary)';
  const muted = 'var(--dsw-alias-label-secondary)';
  const line = '1px solid var(--dsw-alias-border-l2)';
  const panel = 'var(--dsw-alias-bg-layer-1)';
  const field = { width: '100%', boxSizing: 'border-box', background: 'transparent', color: text, border: line, borderRadius: 8, padding: '8px 10px', font: 'inherit' };

  const when = (at) => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const button = (label, onClick, { on, danger, disabled, key } = {}) => h('button', {
    key: key ?? label, type: 'button', onClick, disabled, 'aria-pressed': on,
    style: {
      background: on ? text : 'transparent', color: on ? 'var(--dsw-alias-bg-base)' : danger ? RED : text, border: line, borderRadius: 999,
      padding: '4px 14px', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.4 : 1, font: 'inherit', fontSize: 13,
    },
  }, label);

  /** Small force layout. Notes already placed start where they were. */
  function layout(nodes, links, old) {
    const points = new Map(nodes.map((n, i) => {
      const angle = i * 2.39996;
      const radius = 40 * Math.sqrt(i + 1);
      const at = old?.get(n.id);
      return [n.id, { x: at?.x ?? radius * Math.cos(angle), y: at?.y ?? radius * Math.sin(angle), dx: 0, dy: 0 }];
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
      for (const l of links) {
        const a = points.get(l.source); const b = points.get(l.target);
        if (!a || !b) continue;
        const x = b.x - a.x; const y = b.y - a.y;
        const distance = Math.hypot(x, y) || 1;
        const pull = (distance - 120) / distance * 0.08;
        a.dx += x * pull; a.dy += y * pull;
        b.dx -= x * pull; b.dy -= y * pull;
      }
      for (const p of all) {
        const length = Math.hypot(p.dx, p.dy) || 1;
        p.x += p.dx / length * Math.min(length, heat);
        p.y += p.dy / length * Math.min(length, heat);
      }
    }
    return points;
  }

  function Graph({ data, found, selected, onSelect }) {
    const svg = useRef(null);
    const drag = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [view, setView] = useState({ x: 0, y: 0, k: 1 });
    const [points, setPoints] = useState(() => layout(data.notes, data.links));
    // Lay out again only when notes or links change, not on every refresh.
    const shape = `${data.notes.map((n) => n.id).join()}|${data.links.map((l) => `${l.source}-${l.target}`).join()}`;
    useEffect(() => { setPoints((old) => layout(data.notes, data.links, old)); }, [shape]);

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
    const dim = (id) => (found ? !found.has(id) : selected ? !near.has(id) : false);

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
          key: `${l.source}-${l.target}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y,
          stroke: hot ? RED : 'currentColor', strokeOpacity: hot ? 0.9 : 0.25, strokeWidth: 1.5,
          strokeDasharray: hot ? undefined : '1 5', strokeLinecap: 'round',
        });
      }),
      data.notes.map((n) => {
        const p = points.get(n.id);
        if (!p) return null;
        const r = 6 + Math.min(8, (degree.get(n.id) ?? 0) * 2);
        return h('g', {
          key: n.id, transform: `translate(${p.x} ${p.y})`, onPointerDown: (e) => down(e, n.id),
          tabIndex: 0, role: 'button', 'aria-label': n.name,
          onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(n.id); } },
          style: { cursor: 'pointer', opacity: dim(n.id) ? 0.2 : 1 },
        },
        n.id === selected && h('circle', { r: r + 6, fill: 'none', stroke: RED, strokeWidth: 1.5, strokeDasharray: '1 5', strokeLinecap: 'round' }),
        h('circle', { r, fill: COLORS[n.folder] ?? 'currentColor' }),
        n.stats.wrong > 0 && h('circle', { cx: r, cy: -r, r: 3.5, fill: RED }),
        h('text', { y: r + 16, textAnchor: 'middle', fill: 'currentColor', fontSize: 12 }, n.title));
      })));
  }

  function Note({ note, data, onSelect, onAct }) {
    const [draft, setDraft] = useState(null);
    const byId = new Map(data.notes.map((n) => [n.id, n]));
    const linked = data.links.flatMap((l) => (l.source === note.id ? [l.target] : l.target === note.id ? [l.source] : [])).map((id) => byId.get(id)).filter(Boolean);
    const { read, shown, helped, wrong, problem } = note.stats;

    const input = (key, label, rows) => h('label', { style: { display: 'block', marginTop: 12, fontSize: 12, color: muted } }, label,
      h(rows ? 'textarea' : 'input', {
        value: draft[key], rows, onChange: (e) => setDraft({ ...draft, [key]: e.target.value }),
        style: { ...field, marginTop: 4, resize: rows ? 'vertical' : undefined },
      }));

    return h('aside', { style: { width: 'min(420px, 50%)', borderLeft: line, padding: 20, overflow: 'auto', background: panel, boxSizing: 'border-box' } },
      h('div', { style: { display: 'flex', gap: 12, alignItems: 'start', justifyContent: 'space-between' } },
        h('h3', { style: { margin: 0, fontSize: 18, overflowWrap: 'anywhere' } }, note.title), button('Close', () => onSelect(null))),
      h('div', { style: { color: muted, fontSize: 12, marginTop: 6 } }, `${note.folder}, updated ${note.updated}`),
      h('div', { style: { color: muted, fontSize: 12 } }, `Shown ${shown}, read ${read}, helped ${helped}, wrong ${wrong}`),
      problem && h('div', { style: { color: RED, fontSize: 12, marginTop: 4 } }, `Marked wrong: ${problem}`),
      draft ? h('div', null,
        input('summary', 'Summary'), input('keywords', 'Keywords'), input('content', 'Content. Link notes with [[Folder/Title]].', 14),
        h('div', { style: { display: 'flex', gap: 8, marginTop: 12 } },
          button('Save', async () => { if (await onAct({ action: 'save', id: note.id, ...draft })) setDraft(null); }),
          button('Cancel', () => setDraft(null))))
        : h('div', null,
          note.summary && h('p', { style: { margin: '14px 0 0' } }, note.summary),
          h('div', { style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginTop: 14, lineHeight: 1.6 } }, note.body),
          note.keywords && h('div', { style: { color: muted, fontSize: 12, marginTop: 14 } }, `Keywords: ${note.keywords}`),
          note.workspace && h('div', { style: { color: muted, fontSize: 12, marginTop: 4, overflowWrap: 'anywhere' } }, `Folder: ${note.workspace}`),
          linked.length > 0 && h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 } },
            linked.map((n) => button(n.title, () => onSelect(n.id), { key: n.id }))),
          h('div', { style: { display: 'flex', gap: 8, marginTop: 20 } },
            button('Edit', () => setDraft({ summary: note.summary, keywords: note.keywords, content: note.body })),
            button('Archive', async () => { if (await onAct({ action: 'archive', id: note.id })) onSelect(null); }, { danger: true }))));
  }

  const rows = { flex: 1, overflow: 'auto', padding: '8px 20px 20px' };

  function Activity({ entries }) {
    if (!entries.length) return h('div', { style: { margin: 'auto', color: muted } }, 'The librarian has not run yet.');
    const names = { review: 'Review', remember: 'Request', tidy: 'Tidy', skill: 'Skill builder' };
    const describe = (a) => [
      a.saved?.length && `saved ${a.saved.join(', ')}`,
      a.archived?.length && `archived ${a.archived.join(', ')}`,
      a.score && `scored the work ${a.score}/5`,
      a.marks?.length && a.marks.map((m) => `${m.note} ${m.helped ? 'helped' : 'was wrong'}`).join(', '),
      a.skipped?.length && `skipped ${a.skipped.join('; ')}`,
    ].filter(Boolean).join('. ') || 'nothing to change';
    return h('div', { style: rows }, entries.map((a, i) => h('div', { key: i, style: { borderBottom: line, padding: '10px 0', overflowWrap: 'anywhere' } },
      h('div', { style: { fontSize: 12, color: muted } }, [names[a.kind] ?? a.kind, when(a.at), a.project, a.model].filter(Boolean).join(' · ')),
      h('div', { style: a.error ? { color: RED } : undefined }, a.error ? `Failed: ${a.error}` : describe(a)))));
  }

  function Scores({ entries }) {
    if (!entries.length) return h('div', { style: { margin: 'auto', color: muted } }, 'No task has been judged yet.');
    const average = entries.reduce((sum, t) => sum + t.score, 0) / entries.length;
    return h('div', { style: rows },
      h('div', { style: { color: muted, fontSize: 13, padding: '6px 0' } }, `Average ${average.toFixed(1)} of 5 over ${entries.length} task${entries.length === 1 ? '' : 's'}`),
      entries.map((t) => h('div', { key: t.id, style: { borderBottom: line, padding: '10px 0', display: 'flex', gap: 14, overflowWrap: 'anywhere' } },
        h('div', { style: { fontSize: 22, minWidth: 24, color: t.score <= 2 ? RED : text } }, t.score),
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', null, t.about), h('div', { style: { color: muted, fontSize: 13 } }, t.why),
          h('div', { style: { color: muted, fontSize: 12 } },
            [when(t.at), t.rating && `you gave a thumbs ${t.rating === 'positive' ? 'up' : 'down'}`, t.model].filter(Boolean).join(' · '))))));
  }

  function Habits({ habits, onAct }) {
    if (!habits.length) return h('div', { style: { margin: 'auto', color: muted, padding: 24, textAlign: 'center' } }, 'No habits found. One that costs points in 3 tasks becomes a standing instruction.');
    return h('div', { style: rows }, habits.map((x) => h('div', { key: x.id, style: { borderBottom: line, padding: '10px 0', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', overflowWrap: 'anywhere' } },
      h('div', { style: { flex: 1, minWidth: 200 } },
        h('div', null, x.what), h('div', { style: { fontSize: 13, color: muted } }, x.fix),
        h('div', { style: { fontSize: 12, color: x.state === 'on' ? RED : muted } },
          `${x.state === 'on' ? 'Applied to new chats' : x.state === 'off' ? 'Switched off' : 'Watching'} · seen in ${x.seen} task${x.seen === 1 ? '' : 's'}`)),
      x.state === 'on' ? button('Switch off', () => onAct({ action: 'habit', id: x.id, state: 'off' }))
        : button('Apply', () => onAct({ action: 'habit', id: x.id, state: 'on' })),
      button('Remove', () => onAct({ action: 'forget-habit', id: x.id }), { danger: true }))));
  }

  function Archive({ notes, onAct }) {
    const [confirm, setConfirm] = useState(null);
    if (!notes.length) return h('div', { style: { margin: 'auto', color: muted } }, 'Nothing is archived.');
    return h('div', { style: rows }, notes.map((n) => h('div', { key: n.id, style: { borderBottom: line, padding: '10px 0', display: 'flex', gap: 10, alignItems: 'center' } },
      h('div', { style: { flex: 1, minWidth: 0 } }, h('div', null, n.name), h('div', { style: { fontSize: 12, color: muted } }, n.summary)),
      button('Restore', () => onAct({ action: 'restore', id: n.id })),
      button(confirm === n.id ? 'Click again to delete' : 'Delete for good',
        () => (confirm === n.id ? onAct({ action: 'purge', id: n.id }) : setConfirm(n.id)), { danger: true, key: 'purge' }))));
  }

  function MemoryPage() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [tab, setTab] = useState('Graph');
    const [selected, setSelected] = useState(null);
    const [query, setQuery] = useState('');
    const [found, setFound] = useState(null);

    const call = useCallback(async (body) => {
      const response = await fetch(API, {
        credentials: 'same-origin', cache: 'no-store',
        ...body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-os': 'memory' }, body: JSON.stringify(body) } : {},
      });
      if (response.status === 404) throw new Error('Restart the app to finish setting up the memory page.');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Memory request failed (HTTP ${response.status}).`);
      return result;
    }, []);
    const load = useCallback(async () => {
      try {
        setData(await call());
        setError('');
      } catch (failure) {
        setError(failure.message);
      }
    }, [call]);
    const onAct = useCallback(async (body) => {
      try {
        const { message } = await call(body);
        setNotice(message ?? '');
        await load();
        return true;
      } catch (failure) {
        setNotice(failure.message);
        return false;
      }
    }, [call, load]);

    useEffect(() => {
      load();
      window.addEventListener('focus', load);
      return () => window.removeEventListener('focus', load);
    }, [load]);
    useEffect(() => {
      if (!data?.busy) return undefined;
      const timer = setTimeout(load, 3000);
      return () => clearTimeout(timer);
    }, [data, load]);
    useEffect(() => {
      if (!query.trim()) { setFound(null); return undefined; }
      let current = true;
      const timer = setTimeout(async () => {
        try {
          const { ids } = await call({ action: 'search', query });
          if (current) setFound(new Set(ids));
        } catch (failure) {
          setNotice(failure.message);
        }
      }, 200);
      return () => { current = false; clearTimeout(timer); };
    }, [query, data, call]);

    const note = data?.notes.find((n) => n.id === selected);
    const center = (message) => h('div', { style: { margin: 'auto', color: muted, padding: 24, textAlign: 'center' } }, message);

    let body;
    if (error) body = center(error);
    else if (!data) body = center('Loading…');
    else if (tab === 'Activity') body = h(Activity, { entries: data.activity });
    else if (tab === 'Scores') body = h(Scores, { entries: data.scores });
    else if (tab === 'Habits') body = h(Habits, { habits: data.habits, onAct });
    else if (tab === 'Archive') body = h(Archive, { notes: data.archived, onAct });
    else if (!data.notes.length) body = center('No memories yet. They appear here as the librarian saves them.');
    else {
      body = h('div', { style: { display: 'flex', flex: 1, minHeight: 0 } },
        h(Graph, { data, found, selected, onSelect: setSelected }),
        note && h(Note, { key: note.id, note, data, onSelect: setSelected, onAct }));
    }

    return h('div', { style: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minWidth: 0, color: text, background: 'var(--dsw-alias-bg-base)' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, padding: '44px 20px 12px', borderBottom: line, flexWrap: 'wrap' } },
        h('h2', { style: { margin: '0 6px 0 0', fontSize: 24 } }, 'Memory'),
        ['Graph', 'Activity', 'Scores', 'Habits', 'Archive'].map((name) => button(name, () => setTab(name), { on: tab === name })),
        tab === 'Graph' && h('input', {
          type: 'search', value: query, placeholder: 'Search notes', 'aria-label': 'Search notes',
          onChange: (e) => setQuery(e.target.value), style: { ...field, width: 200, padding: '4px 12px', borderRadius: 999 },
        }),
        h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' } },
          button(data?.busy ? 'Working…' : 'Tidy', () => onAct({ action: 'tidy' }), { key: 'tidy', disabled: !data || data.busy || data.notes.length < 2 }),
          button('Refresh', load)),
        h(ModelPicker, { role: 'librarian', label: 'Librarian and judge model', onNotice: setNotice }),
        h('div', { style: { width: '100%', display: 'flex', gap: 16, fontSize: 12, color: muted, flexWrap: 'wrap' } },
          data && h('span', null, `${data.notes.length} notes, ${data.links.length} links${found ? `, ${found.size} matching` : ''}`),
          ['Projects', 'Preferences', 'Knowledge', 'Daily'].map((folder) => h('span', { key: folder, style: { display: 'flex', alignItems: 'center', gap: 5 } },
            h('span', { style: { width: 8, height: 8, borderRadius: 4, color: text, background: COLORS[folder] } }), folder)),
          notice && h('span', { role: 'status', style: { color: text, overflowWrap: 'anywhere' } }, notice))),
      body);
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
