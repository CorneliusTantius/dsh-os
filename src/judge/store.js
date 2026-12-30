// The judge's records: a score for each reviewed task, and habits that cost points. The same habit
// in several tasks becomes a standing instruction. The judging itself is part of the librarian's review.
import { hasSecret } from '../memory/store.js';

export const SIGHTINGS_TO_APPLY = 3;
export const MAX_HABITS = 5;

export const JUDGE_RULES = `"judge": you also judge the agent's work. Null unless the new part of the chat has a task the agent was asked to carry out; chat and answered questions are not tasks.
Otherwise {"about":"the task in a few words","score":1-5,"why":"one or two sentences: what cost points and what would have avoided it","flaw":null}.
5: all of it done and checked, nothing the user would want different. 4: good, with small things to do better. 3: usable, but a part is missing, wrong or not checked, or the user had to correct it. 2: most of it is missing or wrong. 1: it did not do what was asked.
Be strict and fair. Do not take the agent's word for it: what the calls do not show was not done or not checked, and saying so honestly is better than hiding it. A correction or complaint means the work was not good, even if it is right now; a new request is no complaint. Do not mark down for what it could not know or do.
Set "flaw" only if a point was lost to a habit, a way of working that would cost other tasks points too. Most tasks have none. It is {"seen":3} for a habit already listed below, or {"what":"the habit in a few words","fix":"one instruction to the agent that prevents it"}.`;

/** What the user's thumbs say outweighs the judge's own score. */
export const effective = (score, rating) => (rating === 'negative' ? Math.min(score, 2) : rating === 'positive' ? Math.max(score, 4) : score);

const clean = (text, max) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** The latest rating of each rated reply: {seq, rating, note, at, text} by message id. */
export function ratings(events) {
  const replies = new Map();
  const found = new Map();
  for (const event of events) {
    if (event.type === 'assistant/message' && event.data.message?.id) {
      const text = (event.data.message.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join(' ');
      replies.set(event.data.message.id, { seq: event.seq, text: clean(text, 300) });
    } else if (event.type === 'feedback/message-put') {
      const { messageId, rating, note } = event.data.item;
      const reply = replies.get(messageId);
      if (reply) found.set(messageId, { ...reply, rating, note: clean(note, 500), at: event.seq });
    } else if (event.type === 'feedback/message-delete') {
      found.delete(event.data.messageId);
    }
  }
  return found;
}

/** One verdict for the replies in [from, to): any thumbs down counts, else any thumbs up. */
export function ratingIn(events, from, to) {
  const inside = [...ratings(events).values()].filter((r) => r.seq >= from && r.seq < to);
  return inside.some((r) => r.rating === 'negative') ? 'negative' : inside.length ? 'positive' : '';
}

export function createJudgeStore(store) {
  const { db } = store;
  db.exec(`
    CREATE TABLE IF NOT EXISTS judged (id INTEGER PRIMARY KEY AUTOINCREMENT, session TEXT, from_seq INTEGER, to_seq INTEGER, at INTEGER, about TEXT, score INTEGER, why TEXT, rating TEXT DEFAULT '', model TEXT);
    CREATE TABLE IF NOT EXISTS habits (id INTEGER PRIMARY KEY AUTOINCREMENT, what TEXT, fix TEXT, state TEXT DEFAULT 'watching', at INTEGER);
    CREATE TABLE IF NOT EXISTS sightings (habit INTEGER, task INTEGER, why TEXT, PRIMARY KEY (habit, task));
  `);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const one = (sql, ...args) => db.prepare(sql).get(...args);

  const habits = () => all(`SELECT habits.*, count(sightings.task) AS seen,
    (SELECT why FROM sightings WHERE habit = habits.id ORDER BY task DESC LIMIT 1) AS why
    FROM habits LEFT JOIN sightings ON sightings.habit = habits.id GROUP BY habits.id ORDER BY state = 'on' DESC, seen DESC, habits.id`);
  const active = () => habits().filter((h) => h.state === 'on');

  const scores = (limit = 50) => all('SELECT * FROM judged ORDER BY id DESC LIMIT ?', limit)
    .map((t) => ({ ...t, judged: t.score, score: effective(t.score, t.rating) }));

  /** Keep one verdict, and count the habit it names. Returns it with the score that stands. */
  function record(verdict, { session, from, to, rating, model }) {
    const score = Math.round(Number(verdict?.score));
    if (!(score >= 1 && score <= 5)) return null;
    const why = clean(verdict.why, 600);
    const task = Number(run('INSERT INTO judged (session, from_seq, to_seq, at, about, score, why, rating, model) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      String(session), from, to, Date.now(), clean(verdict.about, 160), score, why, rating, model ?? '').lastInsertRowid);
    const flaw = verdict.flaw;
    let habit;
    if (flaw && effective(score, rating) < 5) {
      habit = one('SELECT * FROM habits WHERE id = ?', Number(flaw.seen) || 0);
      const what = clean(flaw.what, 200);
      const fix = clean(flaw.fix, 300);
      if (!habit && what && fix && !hasSecret(`${what}\n${fix}`)) {
        const id = Number(run('INSERT INTO habits (what, fix, at) VALUES (?, ?, ?)', what, fix, Date.now()).lastInsertRowid);
        habit = one('SELECT * FROM habits WHERE id = ?', id);
      }
      if (habit) {
        run('INSERT OR IGNORE INTO sightings (habit, task, why) VALUES (?, ?, ?)', habit.id, task, why);
        const seen = one('SELECT count(*) AS n FROM sightings WHERE habit = ?', habit.id).n;
        if (habit.state === 'watching' && seen >= SIGHTINGS_TO_APPLY && active().length < MAX_HABITS) run("UPDATE habits SET state = 'on' WHERE id = ?", habit.id);
      }
    }
    return { score: effective(score, rating), why, habit: habit?.what };
  }

  /** A rating given after the review changes the score of the task that reply belongs to. */
  function rate(session, events, seq) {
    for (const task of all('SELECT * FROM judged WHERE session = ? AND from_seq <= ? AND to_seq > ?', String(session), seq, seq)) {
      run('UPDATE judged SET rating = ? WHERE id = ?', ratingIn(events, task.from_seq, task.to_seq), task.id);
    }
  }

  function setHabit(id, state) {
    if (!['on', 'off'].includes(state)) throw new Error('Unknown state.');
    if (state === 'on' && active().length >= MAX_HABITS) throw new Error(`Only ${MAX_HABITS} habit fixes can be on at once.`);
    if (!run('UPDATE habits SET state = ? WHERE id = ?', state, id).changes) throw new Error('No such habit.');
  }

  function removeHabit(id) {
    run('DELETE FROM sightings WHERE habit = ?', id);
    run('DELETE FROM habits WHERE id = ?', id);
  }

  return { record, rate, scores, habits, active, setHabit, removeHabit };
}
