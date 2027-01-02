## DSH OS

A theme inspired by Nothing OS. It is unofficial and not affiliated with Nothing.

- Paper grey in light mode, true black in dark mode, with a red accent.
- Dot-matrix headings, brand font and home screen headline.
- Space Grotesk for interface text and Space Mono for code. A font you set in **Settings** takes priority.
- The DeepSeek whale in dots with a red tail on the home screen, and a dot grid behind conversations.
- Rounder corners.
- Sidebar with the dotted whale and a dot-matrix wordmark in place of the logo, and no New session button.
- The chat and its input box use two thirds of the space beside the sidebar. Drag the chat's edge to set your own width.
- Interface and chat text 2px larger, padding and margins 1px larger.

Switch light, dark or system in **Settings** as usual. Disable the plugin to restore the stock look.

After each start the plugin checks that DSH still has the style names and colors it relies on. If an update removed some, a message appears once and **Activity** on the **Memory** page lists them.

Fonts: [Doto](https://github.com/oliverlalan/Doto) (narrowed by `vendor/condense-doto.py`), [Space Grotesk](https://github.com/floriankarsten/space-grotesk) and [Space Mono](https://github.com/googlefonts/spacemono), all under the SIL Open Font License 1.1 (see `fonts/OFL-*.txt`). Chinese, Japanese and Korean text uses the normal fonts.

## Memory

Short notes linked to each other, kept in one SQLite file, `~/.dsh/dsh-os/memory/memory.db`.

```mermaid
flowchart TD
    DB[("memory.db<br/>notes, links, search, history, usage")]
    DB --> Start[Chat start] --> Agent[Agent in chat]
    DB --> Each[Matching pointers per message] --> Agent
    Agent <-->|search / read| DB
    Agent -->|remember / forget / chat quiet| Lib[Librarian]
    Tidy[Tidy] --> Lib
    Lib -->|only agent writer| DB
    You([You]) <--> Page[Memory page] <--> DB
```

### What agents get

- At the start of a chat: your preferences, the note about the current folder, and one line for every other note.
- With a message: up to 3 note names when it is clearly about them, each once per chat.
- On demand: `memory_search` (ranked, matches word forms, shows linked notes), `memory_read`, and `memory_remember`.

### The librarian

A separate background model call, and the only agent that writes.

- Reviews a chat after 5 quiet minutes, looking only at what is new. Most reviews save nothing, with at most two new notes. Subagent chats are skipped.
- Carries out "remember", "correct" and "forget" at once. Forgetting archives the note.
- Marks notes that helped or turned out wrong, and fixes wrong ones when the chat shows what is right.
- Tidies only when you press **Tidy**: merges, archives and links notes.
- Takes turns when two apps run at once, such as the desktop app and `dsh web`, so that they never work on the memory at the same time.
- Catches up on reviews that were still waiting when the app closed.
- Pick its model from the dropdown on the **Memory** page. The default is the chat's own model, which is also used if the picked one fails.
- Change the wait with `config: { idleMinutes: 10 }` on the `dsh-os` row.

### The Memory page

**Memory** in the left sidebar.

- **Graph:** notes as dots, links as lines, a red pip on notes marked wrong. Search, click to read, edit or archive.
- **Activity:** what the librarian did, with which model, and the tokens it took, with a total for the last 7 days. DSH does not know prices, so there are no costs in money. Scoring is part of the same request.
- **Archive:** restore notes, or delete them for good.

Nothing leaves your machine except what is sent to your model provider. Obvious passwords and keys are rejected, but do not rely on that check alone. Disabling the plugin keeps the database.

## Judge and habit fixes

The librarian's review also scores each task in the new part of a chat from 1 to 5, at no extra request.

- A thumbs down on a reply caps the task's score at 2, and a thumbs up raises it to at least 4, also when given after the review.
- A new skill is only learned from work scoring 4 or 5.
- A habit that costs points in 3 tasks becomes a standing instruction for new chats. At most 5 are on at once.
- **Scores** and **Habits** on the **Memory** page show them. Any habit fix can be switched off or removed.

## Skills

Guides for kinds of work, learned from your chats. Each is a `SKILL.md` in `~/.dsh/dsh-os/skills/<name>/`, which you can edit by hand. Archived ones move to `.archive/`, and the last 5 earlier versions stay in `.history/`. Agents see them in DSH's skill list beside your own, and load one when it fits.

- A separate **skill builder** call writes them. It runs when a chat review finds a multi-step task that worked and is likely to recur, or a learned skill that led wrong. Pick its model on the **Skills** page.
- Ask for one with "make a skill from this"; the chat agent calls `skill_build`.
- **It never changes your skills.** Global, project and bundled skills are read only, it cannot take their names, and they win over learned ones.
- A skill written for one project is offered only in that folder.
- **Skills** in the left sidebar lists learned and other skills, the builder's activity and tokens, and the archive.

## Short replies

Every chat, with any preset, is told to answer in at most 300 words and to show things in cards, lists and tables rather than paragraphs. Subagents are left out, since they report to another agent. Edit the wording in `src/style/index.js`.

## Cards

Agents can answer with interactive cards: a ```` ```ui ```` block of JSON is drawn in the chat with forms, tables, charts, calculators and buttons.

- Explanations come as diagrams you play through step by step, or click for details, and as slides.
- A card builds up while the reply is written, and its texts, numbers and charts can follow what you type.
- A click sends a normal chat message. The line at the bottom of a card shows what will be sent, and nothing is sent without a click or Enter in a field. Red buttons ask first.
- What you typed stays after a restart. A card locks once answered; **Answer again** opens it. When the agent sends a newer version, the old one says **Updated below**.
- **Show me**, under a longer reply that has no card, asks the agent to draw that reply as one. It sends a normal message, so it uses the chat's model.
- The bookmark on a card keeps it, with what you filled in, on the **Bookmarks** page in the left sidebar. Saved cards stay usable there, except buttons that send to a chat. Each is a file in `~/.dsh/dsh-os/cards/`.
- Cards are drawn from a fixed set of parts. They cannot hold HTML or scripts, load pictures or open anything but web links, and a click never skips DSH's own permission questions.
- The instructions for agents are in `src/cards/index.js`. They make cards the default for any answer longer than about two sentences, and add about 1,300 tokens to each chat.

## Mermaid

```` ```mermaid ```` blocks in the chat are drawn as diagrams. The buttons at the top show the source, copy it, or expand the diagram into a view you can zoom and drag. The bundled library is [Mermaid](https://github.com/mermaid-js/mermaid) (MIT).
