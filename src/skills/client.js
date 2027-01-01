// Browser half of skills: the sidebar entry and the Skills page. build.mjs inlines this into client.js.
function installSkillsPage(ctx, React, ui) {
  const h = React.createElement;
  const { useCallback, useEffect, useState } = React;
  const ID = 'dsh-os-skills';
  const { Button, Confirm, Detail, Empty, Field, List, ModelPicker, Page, Row, Search, Tag, spentText, tokensText, useDrafts, useToast } = ui;
  const API = 'api/dsh-os/skills';
  const RED = '#D71921';

  const when = (at) => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

  function Learned({ skill, draft, setDraft, onClose, onAct }) {
    const [confirm, setConfirm] = useState(false);
    const act = (action) => onAct({ action, name: skill.name });
    const field = (key, label, multiline) => h(Field, { label, multiline, value: draft[key], onChange: (value) => setDraft({ ...draft, [key]: value }) });
    let footer;
    if (draft) {
      footer = [
        h(Button, { key: 'cancel', variant: 'ghost', onClick: () => setDraft(null) }, 'Cancel'),
        h(Button, { key: 'save', variant: 'primary', onClick: async () => { if (await onAct({ action: 'save', name: skill.name, ...draft })) setDraft(null); } }, 'Save'),
      ];
    } else if (skill.state === 'archived') {
      footer = [
        h(Button, { key: 'purge', danger: true, onClick: () => setConfirm(true) }, 'Delete'),
        h(Button, { key: 'restore', onClick: () => act('restore') }, 'Restore'),
      ];
    } else {
      footer = [
        h(Button, { key: 'archive', danger: true, onClick: () => act('archive') }, 'Archive'),
        h(Button, { key: 'edit', onClick: () => setDraft({ description: skill.description, body: skill.body }) }, 'Edit'),
      ];
    }
    return h(Detail, { title: skill.name, editing: !!draft, footer, onClose },
      h('div', { className: 'dsos-detail-meta' }, usage(skill)),
      draft ? h(React.Fragment, null, field('description', 'When to use it'), field('body', 'Guide', true))
        : h(React.Fragment, null, h('p', null, skill.description), h('div', { className: 'dsos-prose' }, skill.body)),
      confirm && h(Confirm, { title: 'Delete this skill?', action: 'Delete', onClose: () => setConfirm(false), onConfirm: () => act('purge') },
        `${skill.name} will be deleted for good.`));
  }

  const usage = (skill) => [`Used ${skill.uses} time${skill.uses === 1 ? '' : 's'}`, `updated ${skill.updated}`, skill.workspace && `only in ${skill.workspace}`].filter(Boolean).join(' · ');

  function SkillsPage() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [notify, toast] = useToast();
    const draftOf = useDrafts();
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
      try { setData(await call()); setError(''); } catch (failure) { setError(failure.message); notify(failure.message, true); }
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
    }, [call, load, notify]);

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

    const readOther = async (name) => {
      setOpen(name);
      if (bodies[name]) return;
      try {
        const { body } = await call({ action: 'read', name });
        setBodies((old) => ({ ...old, [name]: body }));
      } catch (failure) {
        setBodies((old) => ({ ...old, [name]: '' }));
        notify(failure.message, true);
      }
    };
    const matches = (s) => `${s.name} ${s.description}`.toLowerCase().includes(query.trim().toLowerCase());
    const close = () => setOpen(null);

    let body;
    let detail;
    if (error && !data) body = h(Empty, null, error);
    else if (!data) body = h(Empty, null, 'Loading…');
    else if (tab === 'Activity') {
      body = data.activity.length ? h(List, null, data.activity.map((a, i) => h(Row, {
        key: i, title: a.error || !a.saved?.length ? 'Saved nothing' : `Saved ${a.saved.join(', ')}`,
        tag: a.error && h(Tag, { tone: 'danger' }, 'Failed'),
        body: a.error || [a.why, ...a.skipped ?? []].filter(Boolean).join(' '), meta: [when(a.at), a.model, tokensText(a.tokens)].filter(Boolean).join(' · '),
      }))) : h(Empty, null, 'The skill builder has not run yet.');
    } else if (tab === 'Others') {
      const shown = data.others.filter(matches);
      const skill = data.others.find((s) => s.name === open);
      body = shown.length ? h(List, null, shown.map((s) => h(Row, {
        key: s.name, title: s.name, tag: h(Tag, null, s.source), body: s.description, open: open === s.name, onClick: () => readOther(s.name),
      }))) : h(Empty, null, data.others.length ? 'No skill matches.' : 'No other skills are visible. Open a chat first, then press Refresh.');
      detail = skill && h(Detail, { key: skill.name, title: skill.name, onClose: close },
        h('div', { className: 'dsos-detail-meta' }, `${skill.source} · read only`),
        h('div', { className: 'dsos-prose' }, bodies[open] === undefined ? 'Loading…' : bodies[open] || 'This skill could not be read.'));
    } else {
      const listed = data.learned.filter((s) => s.state === (tab === 'Archive' ? 'archived' : 'on'));
      const shown = listed.filter(matches);
      const skill = listed.find((s) => s.name === open);
      body = shown.length ? h(List, null, shown.map((s) => h(Row, {
        key: s.name, title: s.name, body: s.description, meta: usage(s), open: open === s.name, onClick: () => setOpen(s.name),
      }))) : h(Empty, null, query ? 'No skill matches.' : tab === 'Archive' ? 'Nothing is archived.'
        : 'No learned skills yet. They appear after repeatable work in a chat, or when you ask for one.');
      detail = skill && h(Learned, { key: skill.name, skill, ...draftOf(skill.name), onClose: close, onAct });
    }

    const count = (state) => data?.learned.filter((s) => s.state === state).length ?? 0;
    return h(React.Fragment, null, h(Page, {
      title: 'Skills', tabs: ['Learned', 'Others', 'Activity', 'Archive'], tab, onTab: (name) => { setTab(name); close(); }, detail, onClose: close,
      actions: h(Button, { icon: 'refresh', onClick: load }, 'Refresh'),
      picker: h(ModelPicker, { role: 'builder', label: 'Builder model', notify }),
      search: tab !== 'Activity' && h(Search, { label: 'Search skills', value: query, onChange: setQuery }),
      meta: data && [
        h('span', { key: 'count' }, `${count('on')} learned, ${data.others.length} others`),
        tab === 'Activity' && h('span', { key: 'spent' }, spentText(data.spent)),
        tab === 'Others' && h('span', { key: 'read-only' }, 'Read only: dsh-os never changes these.'),
        data.busy && h('span', { key: 'busy' }, 'Working…'),
      ],
    }, body), toast);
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
