# Judge

Scores finished work from 1 to 5 and turns repeated mistakes into standing instructions. Details are in [DETAIL.md](../DETAIL.md#judge-and-habit-fixes).

**It cannot run alone.** The [Memory](memory.md) librarian asks for the score in its own review, its results are stored in the memory database, and the **Scores** and **Habits** tabs are on the Memory page. To use it, follow [Memory](memory.md), which includes it.

## Where it is

| What | File |
|---|---|
| Scoring rules, thumbs up and down, habits | `src/judge/store.js` |
| The request that asks for a score | `review` in `src/memory/librarian.js` |
| Habit instructions given to agents | `promptText` in `src/memory/index.js` |
| **Scores** and **Habits** tabs | `src/memory/client.js` |

## Use it in your own plugin

`createJudgeStore(store)` needs a store like the one in `src/memory/store.js`. Add `JUDGE_RULES` to your own review prompt, pass the `judge` part of the answer to `record`, and give agents the fixes from `active()`.

## Change it

In `src/judge/store.js`: `SIGHTINGS_TO_APPLY` is how often a habit must be seen before it becomes an instruction, and `MAX_HABITS` is how many can be on at once.
