// Renders ```mermaid fences in the chat. build.mjs inlines this into client.js.
// `load` resolves the Mermaid library from the lazy chunk client.mermaid.js.
function installMermaid(ctx, React, ui, load) {
  const h = React.createElement;
  const { useEffect, useRef, useState } = React;
  const { Button } = ui;
  const RED = '#D71921';
  const MIN = 0.25;
  const MAX = 8;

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

  /** Full-screen view in the browser's top layer: drag to pan, scroll to zoom, Escape or a click outside to close. */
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
          const k = Math.min(MAX, Math.max(MIN, v.k * Math.exp(-event.deltaY * 0.0015)));
          return { k, x: px - ((px - v.x) / v.k) * k, y: py - ((py - v.y) / v.k) * k };
        });
      };
      node.addEventListener('wheel', wheel, { passive: false });
      return () => node.removeEventListener('wheel', wheel);
    }, []);

    // Steps to the next quarter, around the middle of the view.
    const step = (by) => setView((v) => {
      const k = Math.min(MAX, Math.max(MIN, ((by > 0 ? Math.floor(v.k * 4) : Math.ceil(v.k * 4)) + by) / 4));
      return { k, x: v.x / v.k * k, y: v.y / v.k * k };
    });

    return h('dialog', { ref: dialog, className: 'dsos-viewer', 'aria-label': 'Diagram', closedby: 'any', onClose },
    h(Button, { icon: 'close', label: 'Close', onClick: () => dialog.current.close() }),
    h('div', { className: 'dsos-zoom', role: 'toolbar', 'aria-label': 'Zoom' },
      h(Button, { icon: 'minus', label: 'Zoom out', disabled: view.k <= MIN, onClick: () => step(-1) }),
      h(Button, { variant: 'ghost', title: 'Reset view', 'aria-label': `Reset view, now ${Math.round(view.k * 100)}%`, onClick: () => setView({ x: 0, y: 0, k: 1 }) }, `${Math.round(view.k * 100)}%`),
      h(Button, { icon: 'plus', label: 'Zoom in', disabled: view.k >= MAX, onClick: () => step(1) })),
    h('div', {
      ref: stage, className: 'dsos-viewer-stage',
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
    const [copied, setCopied] = useState(false);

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
        h('div', { role: 'status', className: 'dsos-note' }, `Could not draw this diagram: ${result.error}`));
    }
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 1000);
      } catch { /* Clipboard access was refused; the icon stays as it was. */ }
    };
    return h('div', { className: 'dsos-card' },
      h('div', { className: 'dsos-card-header' }, 'mermaid', h('div', { className: 'dsos-card-actions' },
        h(Button, { icon: source ? 'eye' : 'code', label: source ? 'Show diagram' : 'Show source', onClick: () => setSource(!source) }),
        h(Button, { icon: copied ? 'check' : 'copy', label: copied ? 'Copied' : 'Copy source', onClick: copy }),
        h(Button, { icon: 'fullscreen', label: 'Expand', onClick: () => setOpen(true) }))),
      source ? h('pre', null, h('code', null, code)) : h('div', {
        className: 'dsos-card-picture', title: 'Expand diagram', onClick: () => setOpen(true), dangerouslySetInnerHTML: { __html: result.svg },
      }),
      open && h(Viewer, { svg: result.svg, onClose: () => setOpen(false) }));
  }

  ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
    name: 'conversation.chat.markdown.fence', key: 'mermaid', id: 'dsh-os-mermaid',
  }, MermaidFence));
}
