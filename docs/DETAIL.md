## DSH OS

A theme inspired by Nothing OS. It is unofficial and not affiliated with Nothing.

- Paper grey in light mode, true black in dark mode, with a red accent.
- Dot-matrix headings, brand font and home screen headline.
- Space Grotesk for interface text and Space Mono for code. A font you set in **Settings** takes priority.
- A dot-matrix mark on the home screen and a dot grid behind conversations.
- Rounder corners.
- Sidebar with a dot-matrix wordmark in place of the logo, and no New session button.
- Interface and chat text 2px larger, padding and margins 1px larger.

Switch light, dark or system in **Settings** as usual. Disable the plugin to restore the stock look.

Fonts: [Doto](https://github.com/oliverlalan/Doto), [Space Grotesk](https://github.com/floriankarsten/space-grotesk) and [Space Mono](https://github.com/googlefonts/spacemono), all under the SIL Open Font License 1.1 (see `fonts/OFL-*.txt`). Chinese, Japanese and Korean text uses the normal fonts.

## Memory

The agent saves lasting preferences, decisions, fixes and project facts on its own to an Obsidian vault in `~/.dsh/memory/`, and says so each time. New chats load your preferences and an index of notes.

- Open the folder as a vault in Obsidian to read, edit or delete notes.
- Every write is committed to a local git repository in the vault. Nothing is pushed anywhere.
- Say "don't remember this" to stop saving. Obvious passwords and keys are rejected, but do not rely on that check alone.
- **Memory** in the left sidebar shows your notes as a graph. Drag to move, scroll to zoom, and click a note to read it.
- Disabling the plugin keeps the vault.
