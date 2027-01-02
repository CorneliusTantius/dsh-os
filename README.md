# dsh-os

My all-in-one plugin for DeepSeek Harness.

## Index

- [Theme](src/theme): Nothing OS inspired look (unofficial)
- [Memory](src/memory): graph memory with its own librarian
- [Skills](src/skills): guides learned from your chats
- [Judge](src/judge): scores work and turns repeated flaws into instructions
- [Style](src/style): keeps replies short
- [Cards](src/cards): interactive cards the agent can answer with, a **Show me** button, and bookmarks
- [Mermaid](src/mermaid): diagram viewer in the chat

## Install

Needs DeepSeek Harness 0.4.0-rc.2 or newer in the 0.4 line.

1. Open **Plugins** > **Add plugin**.
2. Enter `git+https://github.com/CorneliusTantius/dsh-os.git`
3. Refresh the page, or restart the app if something is missing.

To update, remove the plugin and add it again. Your memory is kept.

More in [docs/DETAIL.md](docs/DETAIL.md).

Want only one part? See [docs/parts](docs/parts/README.md).

## License

[MIT](LICENSE). Some bundled pieces have their own: the [fonts](fonts) (SIL Open Font License 1.1), [Mermaid](vendor/LICENSE-mermaid) (MIT), and controls adapted from [DeepSeek Harness](vendor/LICENSE-dsh) (MIT). The whale is DeepSeek's logo and is not covered.
