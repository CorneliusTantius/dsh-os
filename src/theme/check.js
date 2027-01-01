// Notices when a DSH update renames something the look depends on. build.mjs inlines this into client.js.
// The app's stylesheets say what still exists, whichever view is open.
const THEME_HOOKS = {
  _logoRow: 'sidebar header', _brandMark: 'sidebar logo', _newSessionRow: 'New session row', _markdown: 'chat headings', _compact: 'small chat headings',
};

/** What the look relies on and the loaded stylesheets no longer have, in words. */
function findThemeProblems(sheets, tokens) {
  const missing = new Set(Object.keys(THEME_HOOKS));
  const undeclared = new Set(tokens);
  const visit = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules?.length) visit(rule.cssRules);
      if (!rule.selectorText) continue;
      for (const hook of missing) if (rule.selectorText.includes(hook)) missing.delete(hook);
      for (const name of rule.style ?? []) undeclared.delete(name);
    }
  };
  for (const sheet of sheets) {
    if (sheet.ownerNode?.dataset?.plugin?.startsWith('@local/dsh-os')) continue;
    try { visit(sheet.cssRules); } catch { /* unreadable */ }
  }
  return [...[...missing].map((hook) => `${THEME_HOOKS[hook]} (${hook})`), ...[...undeclared].map((name) => `color or size ${name}`)];
}

/** An invisible part of the app's frame that checks once after startup and shows a message if something broke. */
function createThemeCheck(React, ui, tokens) {
  const { useEffect } = React;
  return function ThemeCheck() {
    const [notify, toast] = ui.useToast();
    useEffect(() => {
      let timer;
      const report = async (problems, tries = 1) => {
        try {
          const response = await fetch('api/dsh-os/memory', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', 'x-dsh-os': 'memory' }, body: JSON.stringify({ action: 'theme-report', problems }),
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          notify((await response.json()).message, true);
        } catch {
          // The host half may still be loading.
          if (tries < 5) timer = setTimeout(report, 30000, problems, tries + 1);
        }
      };
      const check = (last) => {
        const problems = findThemeProblems(document.styleSheets, tokens);
        // Some stylesheets load late, so look again before reporting.
        if (problems.length && !last) { timer = setTimeout(check, 40000, true); return; }
        report(problems);
      };
      timer = setTimeout(check, 20000);
      return () => clearTimeout(timer);
    }, [notify]);
    return toast;
  };
}
