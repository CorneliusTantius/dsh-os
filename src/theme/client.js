// Source for ../../client.js. Edit this file, then run `node build.mjs`.
window.__ModuleLoader__.load({
  id: '@local/dsh-os',
  factory(require) {
    const h = require('react').createElement;

    const RED = '#D71921';
    const both = (value) => ({ light: value, dark: value });
    const mode = (light, dark) => ({ light, dark });

    // Composed over the active theme, so Light/Dark/System keeps working.
    const TOKENS = {
      // Surfaces: paper grey in light, true black in dark.
      '--dsw-alias-bg-base': mode('#F1F1F1', '#000000'),
      '--dsw-alias-bg-layer-1': mode('#FFFFFF', '#0E0E0F'),
      '--dsw-alias-bg-layer-2': mode('#FFFFFF', '#151516'),
      '--dsw-alias-bg-layer-3': mode('#F7F7F7', '#1D1D1F'),
      '--dsw-alias-bg-overlay': mode('#FFFFFF', '#1B1B1D'),
      '--dsw-alias-bg-module-platform': mode('#EAEAEA', '#151516'),
      '--dsw-specific-sidebar-fill': mode('#E8E8E8', '#0A0A0A'),
      '--dsw-specific-sidebar-nav-item-active': mode('#FFFFFF', '#1D1D1F'),
      '--dsw-specific-sidebar-nav-item-active-accent': mode('#F9DCDD', '#3A1214'),
      '--dsw-specific-input-major': mode('#FFFFFF', '#121213'),
      '--dsw-specific-bubble': mode('#FFFFFF', '#1B1B1D'),
      '--dsw-specific-bubble-highlight': mode('#F6C9CB', '#4A171A'),
      '--dsw-specific-selector': mode('#EAEAEA', '#1D1D1F'),
      '--dsw-specific-tip': mode('#EAEAEA', '#1D1D1F'),
      '--dsw-menu-surface-fill': mode('rgba(255, 255, 255, 0.86)', 'rgba(24, 24, 26, 0.84)'),

      // Hairlines, slightly stronger than stock.
      '--dsw-alias-border-l1': mode('rgba(0, 0, 0, 0.09)', 'rgba(255, 255, 255, 0.11)'),
      '--dsw-alias-border-l2': mode('rgba(0, 0, 0, 0.17)', 'rgba(255, 255, 255, 0.19)'),
      '--dsw-alias-border-l3': mode('rgba(0, 0, 0, 0.24)', 'rgba(255, 255, 255, 0.26)'),
      '--dsw-alias-border-l4': mode('rgba(0, 0, 0, 0.32)', 'rgba(255, 255, 255, 0.32)'),
      '--dsw-alias-border-selected': both(RED),

      // Text.
      '--dsw-alias-label-primary': mode('#000000', '#F4F4F4'),
      '--dsw-alias-label-secondary': mode('#474747', '#BDBDBD'),
      '--dsw-alias-label-tertiary': mode('#6B6B6B', '#8F8F8F'),
      '--dsw-alias-label-caption': mode('#8A8A8A', '#6F6F6F'),

      // Monochrome primary controls, red accent.
      '--dsw-alias-brand-primary': mode('#000000', '#FFFFFF'),
      '--dsw-alias-brand-text': mode('#000000', '#FFFFFF'),
      '--dsw-alias-brand-primary-new-colorprimary-new-color': both(RED),
      '--dsw-alias-button-primary-hover': mode('#2B2B2B', '#DCDCDC'),
      '--dsw-alias-button-primary-dimmed': mode('#E2E2E2', '#232325'),
      '--dsw-alias-button-info-fill': both(RED),
      '--dsw-alias-button-info-hover': both('#B5141B'),
      '--dsw-alias-link': mode('#C4161D', '#FF5A60'),
      '--dsw-alias-state-business-primary': mode(RED, '#FF4D54'),
      '--dsw-alias-state-business-tertiary': mode('#F9DCDD', '#3A1214'),
      '--dsw-alias-label-deep-diving': mode('#B5141B', '#FF6B70'),
      '--dsw-alias-label-deep-diving-shimmer': mode('#5E0A0E', '#FFC2C4'),
      '--dsw-alias-toast-action': both('#FF5A60'),
      '--dsw-alias-trajectory-accent': both(RED),
      '--dsw-specific-sidebar-right-flash': both(RED),

      // States.
      '--dsw-alias-state-error-primary': mode(RED, '#FF5A60'),
      '--dsw-alias-state-success-primary': mode('#168A4A', '#3FCF7A'),
      '--dsw-alias-state-warn-primary': mode('#C77700', '#FFB02E'),
      '--dsw-alias-state-idle-primary': mode('#B5B5B5', '#4A4A4A'),

      // Interaction and content blocks, all neutral.
      '--dsw-alias-interactive-bg-hover': mode('rgba(0, 0, 0, 0.06)', 'rgba(255, 255, 255, 0.09)'),
      '--dsw-alias-interactive-bg-active': mode('rgba(0, 0, 0, 0.11)', 'rgba(255, 255, 255, 0.15)'),
      '--dsw-alias-card-fill': mode('#FFFFFF', '#121213'),
      '--dsw-alias-card-fill-hover': mode('#F6F6F6', '#1B1B1D'),
      '--dsw-alias-markdown-code-block': mode('#FFFFFF', '#0E0E0F'),
      '--dsw-alias-markdown-code-block-banner': mode('#F7F7F7', '#151516'),
      '--dsw-alias-markdown-inline-code': mode('#E6E6E6', '#1F1F21'),
      '--dsw-alias-scrollbar-bg-l1': mode('#CFCFCF', '#2A2A2C'),
      '--dsw-alias-scrollbar-bg-l2': mode('#CFCFCF', '#333336'),
      '--dsw-alias-scrollbar-hover-l1': mode('#AFAFAF', '#454548'),
      '--dsw-alias-scrollbar-hover-l2': mode('#AFAFAF', '#4C4C50'),
    };

    const CSS = `
@font-face {
  font-family: 'Nothing Dot';
  src: url(data:font/ttf;base64,__FONT:Doto-Black-Condensed__) format('truetype');
  font-weight: 100 900;
  font-display: swap;
}
@font-face {
  font-family: 'Nothing Sans';
  src: url(data:font/ttf;base64,__FONT:SpaceGrotesk-500__) format('truetype');
  font-weight: 400;
  font-display: swap;
}
@font-face {
  font-family: 'Nothing Sans';
  src: url(data:font/ttf;base64,__FONT:SpaceGrotesk-500__) format('truetype');
  font-weight: 500;
  font-display: swap;
}
@font-face {
  font-family: 'Nothing Sans';
  src: url(data:font/ttf;base64,__FONT:SpaceGrotesk-700__) format('truetype');
  font-weight: 700;
  font-display: swap;
}
@font-face {
  font-family: 'Nothing Mono';
  src: url(data:font/ttf;base64,__FONT:SpaceMono-400__) format('truetype');
  font-weight: 400;
  font-display: swap;
}
@font-face {
  font-family: 'Nothing Mono';
  src: url(data:font/ttf;base64,__FONT:SpaceMono-700__) format('truetype');
  font-weight: 700;
  font-display: swap;
}
/* A font list set by the user in Settings still wins. */
html body {
  --dsw-font-family: var(--dsh-font-family-text, 'Nothing Sans'), var(--dsh-font-family-text-default);
  --ds-font-family-code: var(--dsh-font-family-code, 'Nothing Mono'), var(--dsh-font-family-code-default);
  --dsw-font-family-brand: 'Nothing Dot', var(--dsh-font-family-text-default);
}
body {
  --dsw-radius-xs: 6px;
  --dsw-radius-sm: 11px;
  --dsw-radius-md: 16px;
  --dsw-radius-lg: 22px;
  --dsw-radius-xl: 28px;
  --nothing-dot: rgba(0, 0, 0, 0.13);
}
body[data-ds-dark-theme] { --nothing-dot: rgba(255, 255, 255, 0.11); }
[data-conversation-region='chat'] {
  background-image: radial-gradient(circle, var(--nothing-dot) 1px, transparent 1.5px);
  background-size: 18px 18px;
}
/* Wider chat and input box: DSH stops at 64% or 880px. The 400px left over let its session panel dock
   beside the chat. A width set by dragging the chat's edge still wins. The home screen keeps its own. */
[data-phase='active'] [data-conversation-content]:not([data-conversation-variant='embedded']) {
  --dsh-chat-content-width-resolved: var(--dsh-chat-user-width,
    clamp(680px, max(var(--dsh-conversation-column-width) * 0.64, var(--dsh-conversation-column-width) - 400px), 1400px));
}
h1, h2, h3, .nothing-headline {
  font-family: 'Nothing Dot', var(--dsw-font-family) !important;
  font-weight: 900 !important;
  letter-spacing: 0.01em;
  word-spacing: -0.12em;
}
/* Dots need size to read as letters, so headings in Markdown get their own. */
[class*='_markdown'] h1 { font-size: 38px !important; line-height: 1.35 !important; }
[class*='_markdown'] h2 { font-size: 32px !important; line-height: 1.35 !important; }
[class*='_markdown'] h3 { font-size: 27px !important; line-height: 1.4 !important; }
/* Compact Markdown has body-sized headings, too small for dots. */
[class*='_compact'] :is(h1, h2, h3) { font-family: var(--dsw-font-family) !important; font-weight: 600 !important; font-size: inherit !important; }
.nothing-headline { font-size: 1.18em; }
/* Minimal sidebar: dot-matrix wordmark instead of the logo, no New session row. */
[class*='_logoRow'] [class*='_brandMark'] { display: none !important; }
.nothing-wordmark {
  display: inline-block;
  font-family: 'Nothing Dot', var(--dsw-font-family);
  font-weight: 900;
  font-size: 17px;
  line-height: 24px;
  white-space: nowrap;
  transform: scaleY(1.2);
}
[class*='_logoRow'] { height: 44px !important; padding-block: 0 !important; margin-bottom: 4px !important; }
[class*='_newSessionRow'] { display: none !important; }
::selection { background: ${RED}; color: #fff; }
`;

    // The DeepSeek whale as a dot matrix ('o'), with a red tail ('x').
    const ROWS = [
      '..........o....x......',
      '....ooooooo....xx....x',
      '..ooooooooo....xxx.xxx',
      '.oooooooooooo..xxxxxxx',
      '.ooooooooooooo..xxxxx.',
      'ooooooooooooooo.xxx...',
      'o.....oooooooooooo....',
      'oo.....oooooo.oooo....',
      'oo.......oooo.oooo....',
      'oo.......ooooooooo....',
      '.oo.......ooooooo.....',
      '.oo........ooooo......',
      '..oo...oo...oooo......',
      '...ooo.oooo..oooo.....',
      '....ooooooooo.ooo.....',
      '......oooooo..........',
    ];

    // Coarser, for the small whale beside the sidebar name.
    const SMALL_ROWS = [
      '........o...x.....',
      '..ooooooo...xx...x',
      '.ooooooooo..xxxxxx',
      '.oooooooooo..xxxx.',
      'oooooooooooo.xx...',
      'o....ooooo.oooo...',
      'o......ooo..ooo...',
      'oo.....oooo.oo....',
      'oo......oooooo....',
      '.oo......oooo.....',
      '..oo..oo..ooo.....',
      '...ooooooooooo....',
      '....oooooo........',
    ];

    function whale(rows, width, radius) {
      const dots = [];
      rows.forEach((row, y) => [...row].forEach((cell, x) => {
        if (cell === '.') return;
        dots.push(h('circle', { key: `${x}-${y}`, cx: x * 5 + 2.5, cy: y * 5 + 2.5, r: radius, fill: cell === 'x' ? RED : 'currentColor' }));
      }));
      const columns = rows[0].length;
      return h('svg', {
        viewBox: `0 0 ${columns * 5} ${rows.length * 5}`, width, height: width * rows.length / columns, 'aria-hidden': true,
        style: { display: 'block', flex: 'none', color: 'var(--dsw-alias-label-primary)' },
      }, dots);
    }

    // Wider than tall, so it is drawn a little wider than the square mark it replaces.
    const DotMark = ({ size = 34 }) => whale(ROWS, size * 1.5, 2.1);

    function Headline({ children }) {
      return h('span', { className: 'nothing-headline' }, children);
    }

    // Sizing: the app hardcodes px sizes, so bump them in the loaded stylesheets.
    const TEXT_BUMP = 2;
    const SPACE_BUMP = 1;
    // Text sizes derived from the Settings values need the bump too.
    const FROM_SETTINGS = /var\(--dsh-(content|code)-font-(size|delta)(?!-)/;
    const plus = (px, n) => `${Number(px) + n}px`;

    function resize(prop, value) {
      if (/^(padding|margin)(-|$)/.test(prop)) {
        // Top-level positive lengths only; leave calc(), var() and negatives alone.
        return value.replace(/[\w-]*\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)|(?<![\w.-])(\d*\.?\d+)px/g,
          (all, px) => (px && Number(px) > 0 ? plus(px, SPACE_BUMP) : all));
      }
      if (prop === 'font' || (/^--dsw-font-/.test(prop) && !/-(size|height|family|weight|style)$/.test(prop))) {
        return value.replace(/(?<![\w.(-])(\d*\.?\d+)px(\s*\/\s*(\d*\.?\d+)px)?/,
          (all, size, line, height) => plus(size, TEXT_BUMP) + (line ? `/${plus(height, TEXT_BUMP)}` : ''));
      }
      if (prop === 'font-size' || prop === 'line-height' || /^--ds[wh]-.*(font-size|line-height)/.test(prop)) {
        const literal = /^(\d*\.?\d+)px$/.exec(value);
        if (literal) return Number(literal[1]) >= 8 ? plus(literal[1], TEXT_BUMP) : value;
        if (FROM_SETTINGS.test(value)) return `calc(${value} + ${TEXT_BUMP}px)`;
      }
      return value;
    }

    function installSizing() {
      const seen = new WeakSet();
      const undo = [];
      const visit = (rules) => {
        for (const rule of rules) {
          if (rule.cssRules?.length) visit(rule.cssRules);
          // Terminal and code editor measure their own cells.
          if (!rule.style || !rule.selectorText || seen.has(rule) || /xterm|\.cm-/.test(rule.selectorText)) continue;
          seen.add(rule);
          const before = rule.style.cssText;
          let changed = false;
          for (const declaration of before.split(';')) {
            const colon = declaration.indexOf(':');
            if (colon < 0) continue;
            const prop = declaration.slice(0, colon).trim();
            const raw = declaration.slice(colon + 1).trim();
            const value = raw.replace(/\s*!important$/, '');
            const next = resize(prop, value);
            if (next === value) continue;
            rule.style.setProperty(prop, next, raw === value ? '' : 'important');
            changed = true;
          }
          if (changed) undo.push([rule, before]);
        }
      };
      const scan = () => {
        for (const sheet of document.styleSheets) {
          if (sheet.ownerNode?.dataset?.plugin === '@local/dsh-os') continue;
          if (sheet.ownerNode?.closest?.('svg')) continue;
          try { visit(sheet.cssRules); } catch { /* unreadable or still loading */ }
        }
      };
      const observer = new MutationObserver(scan);
      observer.observe(document.head, { childList: true, subtree: true, characterData: true });
      document.head.addEventListener('load', scan, true);
      scan();
      return () => {
        observer.disconnect();
        document.head.removeEventListener('load', scan, true);
        for (const [rule, cssText] of undo) rule.style.cssText = cssText;
      };
    }

    function Wordmark() {
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 8 } },
        whale(SMALL_ROWS, 28, 2.4), h('span', { className: 'nothing-wordmark' }, 'DeepSeek Harness'));
    }

    /* __UI__ */
    /* __THEME_CHECK__ */
    /* __MEMORY_PAGE__ */
    /* __SKILLS_PAGE__ */
    /* __CARDS__ */
    /* __MERMAID__ */

    return {
      inject: ['theme', 'slots'],
      apply(ctx) {
        const ui = createUi(require('react'), require('react-dom').createPortal);
        installMemoryPage(ctx, require('react'), ui);
        installSkillsPage(ctx, require('react'), ui);
        installCards(ctx, require('react'), ui, require('react-dom').createPortal);
        installMermaid(ctx, require('react'), ui, () => require.async('./client.mermaid.js').then((chunk) => chunk.mermaid));
        // Values our controls use without a fallback, besides the ones the theme overrides.
        const used = [...(UI_CSS + CARD_CSS).matchAll(/var\((--dsw?-[\w-]+)\)/g)].map((m) => m[1]);
        const ThemeCheck = createThemeCheck(require('react'), ui, new Set([...Object.keys(TOKENS), ...used, '--dsh-chat-content-width-resolved']));
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'dsh-os-theme-check' }, ThemeCheck));
        ctx.effect(installSizing);
        ctx.effect(() => ctx.theme.overrideTokens('@local/dsh-os', TOKENS));
        for (const [name, css] of [['@local/dsh-os', CSS], ['@local/dsh-os/ui', UI_CSS + CARD_CSS]]) {
          ctx.effect(() => {
            const style = document.createElement('style');
            style.dataset.plugin = name;
            style.textContent = css;
            document.head.appendChild(style);
            return () => style.remove();
          });
        }
        // Lower priority wins the single seat over the shipped name.
        ctx.slots.inject('sidebar.brand.name', () => ctx.slots.register({
          name: 'sidebar.brand.name', priority: -10,
        }, Wordmark));
        ctx.slots.inject('conversation.hero.brand.mark', () => ctx.slots.register({
          name: 'conversation.hero.brand.mark',
        }, DotMark));
        ctx.slots.inject('conversation.hero.headline', () => ctx.slots.register({
          name: 'conversation.hero.headline', id: 'dsh-os', order: -10,
        }, Headline));
      },
    };
  },
});
