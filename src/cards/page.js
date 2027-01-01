// The Bookmarks page with the cards you saved. Called by installCards in client.js; build.mjs inlines both.
function installCardsPage(ctx, React, ui, { saved, draw }) {
  const h = React.createElement;
  const { useEffect, useMemo, useState } = React;
  const { Button, Confirm, Detail, Empty, List, Page, Row, Search, useToast } = ui;
  const ID = 'dsh-os-bookmarks';
  const when = (at) => new Date(at).toLocaleDateString([], { dateStyle: 'medium' });

  function BookmarksPage() {
    const { cards, error } = saved.use();
    const [open, setOpen] = useState(null);
    const [query, setQuery] = useState('');
    const [confirm, setConfirm] = useState(false);
    const [notify, toast] = useToast();
    useEffect(() => {
      saved.load();
      window.addEventListener('focus', saved.load);
      return () => window.removeEventListener('focus', saved.load);
    }, []);

    const listed = useMemo(() => cards?.map((c) => ({ ...c, about: aboutCard(c.code) })), [cards]);
    const words = query.trim().toLowerCase();
    const shown = listed?.filter((c) => `${c.title} ${c.about.subtitle} ${c.code}`.toLowerCase().includes(words));
    const card = listed?.find((c) => c.id === open);
    const close = () => setOpen(null);
    const openChat = () => {
      try {
        ctx.get('uiWorkspace').openSession(card.session);
      } catch {
        notify('This chat could not be opened.', true);
      }
    };

    let body;
    if (!listed) body = h(Empty, null, error || 'Loading…');
    else if (!shown.length) body = h(Empty, null, listed.length ? 'No bookmark matches.' : 'No bookmarks yet. Press the bookmark at the top of a card in a chat to keep it here.');
    else {
      body = h(List, null, shown.map((c) => h(Row, {
        key: c.id, title: c.title, body: c.about.subtitle, meta: [when(c.at), c.about.parts].filter(Boolean).join(' · '),
        open: open === c.id, onClick: () => { setConfirm(false); setOpen(c.id); },
      })));
    }
    const detail = card && h(Detail, {
      key: card.id, title: card.title, onClose: close,
      footer: [
        h(Button, { key: 'remove', danger: true, onClick: () => setConfirm(true) }, 'Remove'),
        card.session && h(Button, { key: 'chat', onClick: openChat }, 'Open chat'),
      ],
    }, draw(card), confirm && h(Confirm, {
      title: 'Remove this bookmark?', action: 'Remove', onClose: () => setConfirm(false),
      onConfirm: () => saved.act({ action: 'remove', id: card.id }).then(() => { close(); notify('Removed.'); }, (failure) => notify(failure.message, true)),
    }, 'The card stays in the chat it came from.'));
    return h(React.Fragment, null, h(Page, {
      title: 'Bookmarks', detail, onClose: close,
      search: listed?.length > 0 && h(Search, { label: 'Search bookmarks', value: query, onChange: setQuery }),
      meta: listed?.length > 0 && h('span', null, `${listed.length} saved`),
    }, body), toast);
  }

  function BookmarksIcon({ size }) {
    return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': true },
      [[3, 3], [8, 3], [13, 3], [3, 8], [13, 8], [3, 13], [13, 13]].map(([cx, cy]) => h('circle', { key: `${cx}-${cy}`, cx, cy, r: 1.7 })),
      h('circle', { cx: 8, cy: 10.5, r: 1.7, fill: '#D71921' }));
  }

  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: ID }, BookmarksPage));
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: ID, order: 22, label: () => 'Bookmarks',
  }, BookmarksIcon));
}
