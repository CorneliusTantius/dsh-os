# Mermaid

Draws `mermaid` code blocks in the chat as diagrams, with buttons to see the source, copy it, or open a view you can zoom and drag.

Start with the [starter](README.md#starter).

## Copy

```text title=copy
src/ui/client.js
src/mermaid/client.js
client.mermaid.js
vendor/LICENSE-dsh
vendor/LICENSE-mermaid
```

`client.mermaid.js` is the Mermaid library. It loads only when a chat has a diagram.

## Edit

The library file names the plugin it belongs to, near its top. Use your plugin's name.

```diff title=client.mermaid.js
-id: '@local/dsh-os',
+id: '@local/my-plugin',
```

`entry.js`

```js title=entry.js
return {
  inject: ['slots'],
  apply(ctx) {
    const React = require('react');
    const ui = createUi(React, require('react-dom').createPortal);
    installMermaid(ctx, React, ui, () => require.async('./client.mermaid.js').then((chunk) => chunk.mermaid));
    ctx.effect(() => {
      const style = document.createElement('style');
      style.textContent = UI_CSS;
      document.head.appendChild(style);
      return () => style.remove();
    });
  },
};
```

## Build

```sh title=build
node build.mjs src/ui/client.js src/mermaid/client.js entry.js
```

## Change it

- Diagram colors and font: `themeFor` in `src/mermaid/client.js`.
- A newer Mermaid: see the top of `vendor/mermaid.mjs`.
