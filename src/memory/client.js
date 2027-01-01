// Browser half of memory: the sidebar entry and the Memory page. build.mjs inlines this into client.js.

function installMemoryPage(ctx, React, ui) {
  const h = React.createElement;
  const { useCallback, useEffect, useMemo, useRef, useState } = React;
  const ID = 'dsh-os-memory';
  const { Button, Confirm, Detail, Empty, Field, List, ModelPicker, Page, Pill, Row, Search, Switch, Tag, spentText, tokensText, useDrafts, useToast } = ui;
  const API = 'api/dsh-os/memory';
  const RED = '#D71921';
  const COLORS = { Projects: RED, Preferences: '#FFB02E', Knowledge: 'currentColor', Daily: '#8F8F8F', Inbox: '#8F8F8F' };
  const text = 'var(--dsw-alias-label-primary)';

  const when = (at) => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const join = (...parts) => parts.filter(Boolean).join(' · ');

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
      style: { position: 'absolute', inset: 0, width: '100%', height: '100%', color: text, cursor: 'grab', touchAction: 'none', userSelect: 'none' },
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

  function Note({ note, data, draft, setDraft, onSelect, onAct }) {
    const byId = new Map(data.notes.map((n) => [n.id, n]));
    const linked = data.links.flatMap((l) => (l.source === note.id ? [l.target] : l.target === note.id ? [l.source] : [])).map((id) => byId.get(id)).filter(Boolean);
    const { read, shown, helped, wrong, problem } = note.stats;
    const field = (key, label, multiline) => h(Field, { label, multiline, value: draft[key], onChange: (value) => setDraft({ ...draft, [key]: value }) });

    return h(Detail, {
      title: note.title, editing: !!draft, onClose: () => onSelect(null),
      footer: draft ? [
        h(Button, { key: 'cancel', variant: 'ghost', onClick: () => setDraft(null) }, 'Cancel'),
        h(Button, { key: 'save', variant: 'primary', onClick: async () => { if (await onAct({ action: 'save', id: note.id, ...draft })) setDraft(null); } }, 'Save'),
      ] : [
        h(Button, { key: 'archive', danger: true, onClick: async () => { if (await onAct({ action: 'archive', id: note.id })) onSelect(null); } }, 'Archive'),
        h(Button, { key: 'edit', onClick: () => setDraft({ summary: note.summary, keywords: note.keywords, content: note.body }) }, 'Edit'),
      ],
    },
    h('div', { className: 'dsos-detail-meta' },
      h('div', null, `${note.folder}, updated ${note.updated}`),
      h('div', null, `Shown ${shown}, read ${read}, helped ${helped}, wrong ${wrong}`),
      problem && h('div', { className: 'dsos-detail-error' }, `Marked wrong: ${problem}`)),
    draft ? [
      h(React.Fragment, { key: 'fields' }, field('summary', 'Summary'), field('keywords', 'Keywords'), field('content', 'Content. Link notes with [[Folder/Title]].', true)),
    ] : [
      note.summary && h('p', { key: 'summary' }, note.summary),
      h('div', { key: 'body', className: 'dsos-prose' }, note.body),
      (note.keywords || note.workspace) && h('div', { key: 'meta', className: 'dsos-detail-meta' },
        note.keywords && h('div', null, `Keywords: ${note.keywords}`), note.workspace && h('div', null, `Folder: ${note.workspace}`)),
      linked.length > 0 && h('div', { key: 'linked', className: 'dsos-pills' }, linked.map((n) => h(Pill, { key: n.id, onClick: () => onSelect(n.id) }, n.title))),
    ]);
  }

  function Activity({ entries }) {
    if (!entries.length) return h(Empty, null, 'The librarian has not run yet.');
    const names = { review: 'Review', remember: 'Request', tidy: 'Tidy', skill: 'Skill builder', theme: 'Theme check' };
    const describe = (a) => [
      a.saved?.length && `saved ${a.saved.join(', ')}`,
      a.archived?.length && `archived ${a.archived.join(', ')}`,
      a.score && `scored the work ${a.score}/5`,
      a.marks?.length && a.marks.map((m) => `${m.note} ${m.helped ? 'helped' : 'was wrong'}`).join(', '),
      a.skipped?.length && `skipped ${a.skipped.join('; ')}`,
    ].filter(Boolean).join('. ') || 'nothing to change';
    return h(List, null, entries.map((a, i) => h(Row, {
      key: i, title: names[a.kind] ?? a.kind, tag: a.error && h(Tag, { tone: 'danger' }, 'Failed'),
      body: a.error || describe(a), meta: join(when(a.at), a.project, a.model, tokensText(a.tokens)),
    })));
  }

  function Scores({ entries }) {
    if (!entries.length) return h(Empty, null, 'No task has been judged yet.');
    return h(List, null, entries.map((t) => h(Row, {
      key: t.id, title: t.about, body: t.why,
      trailing: h(Tag, { tone: t.score >= 4 ? 'success' : t.score <= 2 ? 'danger' : 'neutral' }, `${t.score} of 5`),
      meta: join(when(t.at), t.rating && `you gave a thumbs ${t.rating === 'positive' ? 'up' : 'down'}`, t.model),
    })));
  }

  function Habits({ habits, onAct }) {
    const [confirm, setConfirm] = useState(null);
    if (!habits.length) return h(Empty, null, 'No habits found. One that costs points in 3 tasks becomes a standing instruction.');
    return h(React.Fragment, null, h(List, null, habits.map((x) => h(Row, {
      key: x.id, title: x.what, body: x.fix,
      tag: x.state === 'on' ? h(Tag, { tone: 'success' }, 'Applied') : h(Tag, { tone: 'outline' }, x.state === 'off' ? 'Switched off' : 'Watching'),
      meta: `Seen in ${x.seen} task${x.seen === 1 ? '' : 's'}`,
      trailing: [
        h(Switch, { key: 'switch', checked: x.state === 'on', label: `Apply to new chats: ${x.what}`, onChange: (on) => onAct({ action: 'habit', id: x.id, state: on ? 'on' : 'off' }) }),
        h(Button, { key: 'remove', icon: 'trash', label: 'Remove', onClick: () => setConfirm(x) }),
      ],
    }))),
    confirm && h(Confirm, {
      title: 'Remove this habit?', action: 'Remove', onClose: () => setConfirm(null), onConfirm: () => onAct({ action: 'forget-habit', id: confirm.id }),
    }, confirm.what));
  }

  function Archive({ notes, onAct }) {
    const [confirm, setConfirm] = useState(null);
    if (!notes.length) return h(Empty, null, 'Nothing is archived.');
    return h(React.Fragment, null,
      h(List, null, notes.map((n) => h(Row, {
        key: n.id, title: n.name, body: n.summary,
        trailing: [
          h(Button, { key: 'restore', onClick: () => onAct({ action: 'restore', id: n.id }) }, 'Restore'),
          h(Button, { key: 'purge', danger: true, onClick: () => setConfirm(n) }, 'Delete'),
        ],
      }))),
      confirm && h(Confirm, {
        title: 'Delete this note?', action: 'Delete', onClose: () => setConfirm(null), onConfirm: () => onAct({ action: 'purge', id: confirm.id }),
      }, `${confirm.name} will be deleted for good.`));
  }

  function MemoryPage() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [notify, toast] = useToast();
    const draftOf = useDrafts();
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
        notify(failure.message, true);
      }
    }, [call, notify]);
    const onAct = useCallback(async (body) => {
      try {
        const { message } = await call(body);
        notify(message);
        await load();
        return true;
      } catch (failure) {
        notify(failure.message, true);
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
          notify(failure.message, true);
        }
      }, 200);
      return () => { current = false; clearTimeout(timer); };
    }, [query, data, call, notify]);

    const note = data?.notes.find((n) => n.id === selected);

    let body;
    if (error && !data) body = h(Empty, null, error);
    else if (!data) body = h(Empty, null, 'Loading…');
    else if (tab === 'Activity') body = h(Activity, { entries: data.activity });
    else if (tab === 'Scores') body = h(Scores, { entries: data.scores });
    else if (tab === 'Habits') body = h(Habits, { habits: data.habits, onAct });
    else if (tab === 'Archive') body = h(Archive, { notes: data.archived, onAct });
    else if (!data.notes.length) body = h(Empty, null, 'No memories yet. They appear here as the librarian saves them.');
    else body = h('div', { className: 'dsos-bleed' }, h(Graph, { data, found, selected, onSelect: setSelected }));

    let meta;
    if (data && tab === 'Graph') {
      meta = [
        h('span', { key: 'count' }, `${data.notes.length} notes, ${data.links.length} links${found ? `, ${found.size} matching` : ''}`),
        ...['Projects', 'Preferences', 'Knowledge', 'Daily'].map((folder) => h('span', { key: folder, style: { display: 'flex', alignItems: 'center', gap: 6 } },
          h('span', { style: { width: 8, height: 8, borderRadius: '50%', cornerShape: 'round', color: text, background: COLORS[folder] } }), folder)),
      ];
    } else if (data?.scores.length && tab === 'Scores') {
      const average = data.scores.reduce((sum, t) => sum + t.score, 0) / data.scores.length;
      meta = `Average ${average.toFixed(1)} of 5 over ${data.scores.length} task${data.scores.length === 1 ? '' : 's'}`;
    }

    if (data && tab === 'Activity') meta = spentText(data.spent);

    return h(React.Fragment, null, h(Page, {
      title: 'Memory', tabs: ['Graph', 'Activity', 'Scores', 'Habits', 'Archive'], tab, onTab: setTab, meta,
      actions: [
        h(Button, { key: 'tidy', disabled: !data || data.busy || data.notes.length < 2, onClick: () => onAct({ action: 'tidy' }) }, data?.busy ? 'Working…' : 'Tidy'),
        h(Button, { key: 'refresh', icon: 'refresh', onClick: load }, 'Refresh'),
      ],
      picker: h(ModelPicker, { role: 'librarian', label: 'Librarian and judge model', notify }),
      search: tab === 'Graph' && h(Search, { label: 'Search notes', value: query, onChange: setQuery }),
      detail: tab === 'Graph' && note && h(Note, { key: note.id, note, data, ...draftOf(note.id), onSelect: setSelected, onAct }),
      onClose: () => setSelected(null),
    }, body), toast);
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
