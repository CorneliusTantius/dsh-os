# dsh-os

My all-in-one plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). It holds a theme inspired by Nothing OS (unofficial) and an automatic Obsidian memory vault; see [docs/DETAIL.md](docs/DETAIL.md).

## Install

In DSH, open **Plugins** > **Add plugin** and enter:

```
git+https://github.com/CorneliusTantius/dsh-os.git
```

The repo is private, so the machine needs GitHub access in git first (`gh auth login`, then `gh auth setup-git`).

## Develop

Install the local folder instead, so edits apply directly. The theme is in `src/theme/`: after editing, run `node build.mjs` and commit the generated `client.js` too. Memory is in `src/memory/`; its page (`client.js` there) needs the build too, and host changes need an app restart. Further features go in this same plugin.
