// Browser half of skills: the sidebar entry and the Skills page. build.mjs inlines this into client.js.
function installSkillsPage(ctx, React) {
  const h = React.createElement;
  const { useCallback, useEffect, useState } = React;
  const ID = 'dsh-os-skills';
  const ModelPicker = createModelPicker(React);
  const API = 'api/dsh-os/skills';
  const RED = '#D71921';
  const text = 'var(--dsw-alias-label-primary)';
  const muted = 'var(--dsw-alias-label-secondary)';
  const line = '1px solid var(--dsw-alias-border-l2)';
  const field = { width: '100%', boxSizing: 'border-box', background: 'transparent', color: text, border: line, borderRadius: 8, padding: '8px 10px', font: 'inherit' };

  const when = (at) => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const button = (label, onClick, { on, danger, key } = {}) => h('button', {
    key: key ?? label, type: 'button', onClick, 'aria-pressed': on,
    style: {
      background: on ? text : 'transparent', color: on ? 'var(--dsw-alias-bg-base)' : danger ? RED : text, border: line, borderRadius: 999,
      padding: '4px 14px', cursor: 'pointer', font: 'inherit', fontSize: 13,
    },
  }, label);
  const empty = (message) => h('div', { style: { color: muted, padding: '24px 0' } }, message);

  /** One row of a list: its name and description, opening to show more. */
  function Row({ name, meta, description, open, onToggle, children }) {
    return h('div', { style: { borderBottom: line, padding: '12px 0' } },
      h('button', {
        type: 'button', onClick: onToggle, 'aria-expanded': open,
        style: { display: 'block', width: '100%', textAlign: 'left', background: 'transparent', border: 0, padding: 0, color: text, font: 'inherit', cursor: 'pointer' },
      },
      h('div', { style: { display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' } },
        h('span', { style: { fontWeight: 600, overflowWrap: 'anywhere' } }, name), h('span', { style: { color: muted, fontSize: 12 } }, meta)),
      h('div', { style: { color: muted, fontSize: 13, marginTop: 2 } }, description)),
      open && children);
  }

  const guide = (body) => h('div', {
    style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginTop: 12, lineHeight: 1.6, background: 'var(--dsw-alias-bg-layer-1)', border: line, borderRadius: 8, padding: 14 },
  }, body);

  function Learned({ skill, open, onToggle, onAct }) {
    const [draft, setDraft] = useState(null);
    const [confirm, setConfirm] = useState(false);
    const archived = skill.state === 'archived';
    const meta = [`used ${skill.uses} time${skill.uses === 1 ? '' : 's'}`, `updated ${skill.updated}`, skill.workspace && `only in ${skill.workspace}`].filter(Boolean).join(' · ');
    const act = (action) => onAct({ action, name: skill.name });
    const input = (key, label, rows) => h('label', { style: { display: 'block', marginTop: 12, fontSize: 12, color: muted } }, label,
      h(rows ? 'textarea' : 'input', { value: draft[key], rows, onChange: (e) => setDraft({ ...draft, [key]: e.target.value }), style: { ...field, marginTop: 4, resize: rows ? 'vertical' : undefined } }));
    return h(Row, { name: skill.name, meta, description: skill.description, open, onToggle },
      draft ? h('div', null,
        input('description', 'When to use it'), input('body', 'Guide', 16),
        h('div', { style: { display: 'flex', gap: 8, marginTop: 12 } },
          button('Save', async () => { if (await onAct({ action: 'save', name: skill.name, ...draft })) setDraft(null); }),
          button('Cancel', () => setDraft(null))))
        : h('div', null, guide(skill.body),
          h('div', { style: { display: 'flex', gap: 8, marginTop: 12 } },
            archived ? [
              button('Restore', () => act('restore')),
              button(confirm ? 'Click again to delete' : 'Delete for good', () => (confirm ? act('purge') : setConfirm(true)), { danger: true, key: 'purge' }),
            ] : [
              button('Edit', () => setDraft({ description: skill.description, body: skill.body })),
              button('Archive', () => act('archive'), { danger: true }),
            ])));
  }

  function SkillsPage() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [tab, setTab] = useState('Learned');
    const [open, setOpen] = useState(null);
    const [query, setQuery] = useState('');
    const [bodies, setBodies] = useState({});

    const call = useCallback(async (body) => {
      const response = await fetch(API, {
        credentials: 'same-origin', cache: 'no-store',
        ...body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-dsh-os': 'skills' }, body: JSON.stringify(body) } : {},
      });
      if (response.status === 404) throw new Error('Restart the app to finish setting up the skills page.');
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Skills request failed (HTTP ${response.status}).`);
      return result;
    }, []);
    const load = useCallback(async () => {
      try { setData(await call()); setError(''); } catch (failure) { setError(failure.message); }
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

    const toggle = (key) => setOpen((old) => (old === key ? null : key));
    const readOther = async (name) => {
      toggle(`other:${name}`);
      if (bodies[name] !== undefined) return;
      try {
        const { body } = await call({ action: 'read', name });
        setBodies((old) => ({ ...old, [name]: body }));
      } catch (failure) {
        setNotice(failure.message);
      }
    };
    const matches = (s) => `${s.name} ${s.description}`.toLowerCase().includes(query.trim().toLowerCase());

    let body;
    if (error) body = empty(error);
    else if (!data) body = empty('Loading…');
    else if (tab === 'Activity') {
      body = data.activity.length ? data.activity.map((a, i) => h('div', { key: i, style: { borderBottom: line, padding: '10px 0', overflowWrap: 'anywhere' } },
        h('div', { style: { fontSize: 12, color: muted } }, [when(a.at), a.model].filter(Boolean).join(' · ')),
        h('div', { style: a.error ? { color: RED } : undefined }, a.error ? `Failed: ${a.error}`
          : [a.saved?.length ? `Saved ${a.saved.join(', ')}.` : 'Saved nothing.', a.why, ...a.skipped ?? []].filter(Boolean).join(' '))))
        : empty('The skill builder has not run yet.');
    } else if (tab === 'Others') {
      const shown = data.others.filter(matches);
      body = shown.length ? shown.map((s) => h(Row, {
        key: s.name, name: s.name, meta: s.source, description: s.description, open: open === `other:${s.name}`, onToggle: () => readOther(s.name),
      }, guide(bodies[s.name] === undefined ? 'Loading…' : bodies[s.name] || 'This skill could not be read.')))
        : empty(data.others.length ? 'No skill matches.' : 'No other skills are visible. Open a chat first, then press Refresh.');
    } else {
      const shown = data.learned.filter((s) => s.state === (tab === 'Archive' ? 'archived' : 'on')).filter(matches);
      body = shown.length ? shown.map((s) => h(Learned, { key: s.name, skill: s, open: open === s.name, onToggle: () => toggle(s.name), onAct }))
        : empty(query ? 'No skill matches.' : tab === 'Archive' ? 'Nothing is archived.'
          : 'No learned skills yet. They appear after repeatable work in a chat, or when you ask for one.');
    }

    const count = (state) => data?.learned.filter((s) => s.state === state).length ?? 0;
    return h('div', { style: { display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minWidth: 0, color: text, background: 'var(--dsw-alias-bg-base)' } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, padding: '44px 20px 12px', borderBottom: line, flexWrap: 'wrap' } },
        h('h2', { style: { margin: '0 6px 0 0', fontSize: 24 } }, 'Skills'),
        ['Learned', 'Others', 'Activity', 'Archive'].map((name) => button(name, () => { setTab(name); setOpen(null); }, { on: tab === name })),
        tab !== 'Activity' && h('input', {
          type: 'search', value: query, placeholder: 'Search skills', 'aria-label': 'Search skills',
          onChange: (e) => setQuery(e.target.value), style: { ...field, width: 200, padding: '4px 12px', borderRadius: 999 },
        }),
        h('span', { style: { marginLeft: 'auto' } }, button('Refresh', load)),
        h(ModelPicker, { role: 'builder', label: 'Builder model', onNotice: setNotice }),
        h('div', { style: { width: '100%', display: 'flex', gap: 16, fontSize: 12, color: muted, flexWrap: 'wrap' } },
          data && h('span', null, `${count('on')} learned, ${data.others.length} others`),
          tab === 'Others' && h('span', null, 'Read only: dsh-os never changes these.'),
          data?.busy && h('span', null, 'Working…'),
          notice && h('span', { role: 'status', style: { color: text, overflowWrap: 'anywhere' } }, notice))),
      h('div', { style: { flex: 1, overflow: 'auto', padding: '4px 20px 24px' } }, body));
  }

  function SkillsIcon({ size }) {
    return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
      [[3, 3], [8, 3], [13, 3], [3, 8], [3, 13], [8, 13], [13, 13], [8, 8]].map(([cx, cy]) => h('circle', { key: `${cx}-${cy}`, cx, cy, r: 1.7 })),
      h('circle', { cx: 13, cy: 8, r: 1.7, fill: RED }));
  }

  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: ID }, SkillsPage));
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: ID, order: 21, label: () => 'Skills',
  }, SkillsIcon));
}
