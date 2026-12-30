// Renders ```mermaid fences in the chat. build.mjs inlines this into client.js.
// `load` resolves the Mermaid library from the lazy chunk client.mermaid.js.
function installMermaid(ctx, React, load) {
  const h = React.createElement;
  const { useEffect, useRef, useState } = React;
  const RED = '#D71921';
  const line = '1px solid var(--dsw-alias-border-l2)';

  const themeFor = (dark) => ({
    darkMode: dark,
    fontFamily: "'Nothing Sans', sans-serif",
    fontSize: '15px',
    background: dark ? '#0E0E0F' : '#FFFFFF',
    primaryColor: dark ? '#1B1B1D' : '#F4F4F4',
    primaryTextColor: dark ? '#F4F4F4' : '#000000',
    primaryBorderColor: dark ? '#8F8F8F' : '#474747',
    secondaryColor: dark ? '#151516' : '#EAEAEA',
    tertiaryColor: dark ? '#0E0E0F' : '#FAFAFA',
    lineColor: dark ? '#8F8F8F' : '#6B6B6B',
    noteBkgColor: dark ? '#3A1214' : '#F9DCDD',
    noteBorderColor: RED,
    noteTextColor: dark ? '#F4F4F4' : '#000000',
  });

  // Mermaid keeps one global config, so renders run one at a time.
  let queue = Promise.resolve();
  let count = 0;
  const render = (code, dark) => {
    const run = async () => {
      const mermaid = await load();
      await document.fonts?.ready;
      mermaid.initialize({
        startOnLoad: false, securityLevel: 'strict', theme: 'base',
        themeVariables: themeFor(dark), suppressErrorRendering: true,
      });
      count += 1;
      return (await mermaid.render(`dsh-mermaid-${count}`, code)).svg;
    };
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  };

  const button = (label, onClick) => h('button', {
    type: 'button', onClick,
    style: {
      background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-secondary)', border: line,
      borderRadius: 999, padding: '2px 10px', cursor: 'pointer', font: 'inherit', fontSize: 12,
    },
  }, label);

  /** Full-screen view in the browser's top layer: drag to pan, scroll to zoom, Escape to close. */
  function Viewer({ svg, onClose }) {
    const dialog = useRef(null);
    const stage = useRef(null);
    const drag = useRef(null);
    const [view, setView] = useState({ x: 0, y: 0, k: 1 });

    useEffect(() => {
      dialog.current.showModal();
      const node = stage.current;
      const picture = node.querySelector('svg');
      // Mermaid caps the width inline; size it from its viewBox so zoom starts at "fit".
      const box = picture.viewBox.baseVal;
      const fit = Math.min(2, (node.clientWidth - 48) / box.width, (node.clientHeight - 48) / box.height);
      picture.style.maxWidth = 'none';
      picture.setAttribute('width', box.width * fit);
      picture.setAttribute('height', box.height * fit);
      const wheel = (event) => {
        event.preventDefault();
        const rect = node.getBoundingClientRect();
        const px = event.clientX - rect.left - rect.width / 2;
        const py = event.clientY - rect.top - rect.height / 2;
        setView((v) => {
          const k = Math.min(8, Math.max(0.2, v.k * Math.exp(-event.deltaY * 0.0015)));
          return { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
        });
      };
      node.addEventListener('wheel', wheel, { passive: false });
      return () => node.removeEventListener('wheel', wheel);
    }, []);

    return h('dialog', {
      ref: dialog, onClose,
      style: {
        width: '94vw', height: '90vh', maxWidth: '94vw', maxHeight: '90vh', padding: 0, border: line, borderRadius: 16,
        background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', overflow: 'hidden',
      },
    },
    h('div', { style: { position: 'absolute', top: 12, right: 12, zIndex: 1, display: 'flex', gap: 8 } },
      button('Reset', () => setView({ x: 0, y: 0, k: 1 })),
      button('Close', () => dialog.current.close())),
    h('div', {
      ref: stage,
      onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; },
      onPointerMove: (e) => {
        const from = drag.current;
        if (!from) return;
        const x = e.clientX - from.x; const y = e.clientY - from.y;
        drag.current = { x: e.clientX, y: e.clientY };
        setView((v) => ({ ...v, x: v.x + x, y: v.y + y }));
      },
      onPointerUp: () => { drag.current = null; },
      onPointerCancel: () => { drag.current = null; },
      style: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'grab', touchAction: 'none', userSelect: 'none' },
    }, h('div', {
      style: { transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` },
      // Mermaid's strict mode sanitizes the SVG.
      dangerouslySetInnerHTML: { __html: svg },
    })));
  }

  function MermaidFence({ code, streaming, children, useTheme }) {
    const dark = useTheme((s) => s.active.colorScheme) === 'dark';
    const [result, setResult] = useState({});
    const [source, setSource] = useState(false);
    const [open, setOpen] = useState(false);

    useEffect(() => {
      if (streaming) return undefined;
      let current = true;
      render(code, dark).then(
        (svg) => { if (current) setResult({ svg }); },
        (error) => { if (current) setResult({ error: String(error?.message ?? error).split('\n')[0] }); },
      );
      return () => { current = false; };
    }, [code, dark, streaming]);

    if (streaming || (!result.svg && !result.error)) return children;
    if (result.error) {
      return h('div', null, children,
        h('div', { role: 'status', style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, `Could not draw this diagram: ${result.error}`));
    }
    return h('div', { style: { margin: '8px 0' } },
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 6 } },
        button(source ? 'Diagram' : 'Source', () => setSource(!source)),
        !source && button('Expand', () => setOpen(true))),
      source ? children : h('div', {
        onClick: () => setOpen(true),
        title: 'Expand diagram',
        style: { border: line, borderRadius: 16, padding: 16, background: 'var(--dsw-alias-bg-layer-1)', overflow: 'auto', textAlign: 'center', cursor: 'zoom-in' },
        dangerouslySetInnerHTML: { __html: result.svg },
      }),
      open && h(Viewer, { svg: result.svg, onClose: () => setOpen(false) }));
  }

  ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
    name: 'conversation.chat.markdown.fence', key: 'mermaid', id: 'dsh-os-mermaid',
  }, MermaidFence));
}
