# Skills

Writes guides (`SKILL.md`) for kinds of work that went well in your chats, and offers them to later chats. Details are in [DETAIL.md](../DETAIL.md#skills).

**It cannot run alone.** The [Memory](memory.md) librarian decides when a chat is worth learning from, makes the model call, and keeps the activity and token counts. To use it, follow [Memory](memory.md), which includes it.

You do not need this part to use skills you write yourself. DSH loads those without a plugin.

## Where it is

| What | File |
|---|---|
| Skill files, versions and archive | `src/skills/store.js` |
| The prompt and checks for writing a skill | `src/skills/builder.js` |
| Offering skills to agents, and the page's data | `src/skills/index.js` |
| **Skills** page | `src/skills/client.js` |
| The `skill_build` tool | `src/memory/index.js` |
| When to learn from a chat | `review` in `src/memory/librarian.js` |

## Change it

- How many skills are kept: `MAX_SKILLS` in `src/skills/store.js`.
- What makes a good skill: the prompt in `src/skills/builder.js`.
- Skills are saved in `~/.dsh/dsh-os/skills/`.
