# dsh-plugins

My plugins for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Each plugin has its own folder.

| Plugin | What it does |
|---|---|
| [dsh-theme](dsh-theme) | Nothing OS inspired theme (unofficial) |

## Install

In DSH, open **Plugins** > **Add plugin** and enter:

```
git+https://github.com/CorneliusTantius/dsh-plugins.git#path:/dsh-theme
```

Change the folder name to install another plugin. The repo is private, so the machine needs GitHub access in git first (`gh auth login`, then `gh auth setup-git`).

## Develop

Install the local folder instead, so edits apply directly. For the theme, edit `dsh-theme/src/client.js`, then run `node build.mjs` in `dsh-theme` and commit the generated `client.js` too.
