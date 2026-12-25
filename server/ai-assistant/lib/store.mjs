// What the admin panel shows: topics that need a lesson (the TODO list,
// counted by how often students ask) and a log of how each question was
// answered and how long it took.
//
// What a child types is never kept, on disk or in the recent list: the parents'
// privacy centre promises it ("only the lesson topic", ParentPrivacy.jsx). A row
// has the lesson's id; a TODO has the title of the article that answered, or
// only counts when there was none. Rows are deleted after KEEP_DAYS (AIX-001):
// the log file, the recent list in memory and a TODO nobody has asked for
// since. prune() runs when the store opens and once a day after that.
import fs from 'node:fs';
import path from 'node:path';
import { readJson, writeWhole, writeWholeSync } from './files.mjs';

const keyOf = (text) => text.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
export const KEEP_DAYS = 30;
const DAY = 24 * 3600 * 1000;
// A question no lesson and no article covers: counted, its words not kept.
export const NO_TOPIC = 'Something with no lesson or article (words not kept)';

// now: the clock (tests set it); keepDays: how long a question is kept.
export function createStore(dataDir, { now = () => Date.now(), keepDays = KEEP_DAYS } = {}) {
  fs.mkdirSync(dataDir, { recursive: true });
  const todoFile = path.join(dataDir, 'todos.json');
  const logFile = path.join(dataDir, 'asks.jsonl');
  // No prototype: a question that is just "constructor" or "__proto__" is a
  // key like any other.
  const todos = Object.assign(Object.create(null), readJson(todoFile, {}));
  const recent = [];
  let timer = null;
  const text = () => JSON.stringify(todos, null, 1);
  const save = () => { clearTimeout(timer); timer = setTimeout(() => { timer = null; writeWhole(todoFile, text()).catch(() => {}); }, 300); };
  const cutoff = () => now() - keepDays * DAY;
  const fresh = (iso) => { const t = Date.parse(iso || ''); return Number.isFinite(t) && t >= cutoff(); };

  // Everything older than keepDays goes: rows of the log file (a row with no
  // readable date goes too), the recent list, and TODOs not asked since.
  // -> { kept, removed } rows of the log file.
  function prune() {
    const edge = cutoff();
    while (recent.length && !(Date.parse(recent[recent.length - 1].at) >= edge)) recent.pop();
    let todoGone = 0;
    for (const k of Object.keys(todos)) if (!fresh(todos[k].last || todos[k].first)) { delete todos[k]; todoGone++; }
    if (todoGone) { clearTimeout(timer); timer = null; writeWholeSync(todoFile, text()); }
    if (!fs.existsSync(logFile)) return { kept: 0, removed: 0 };
    const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
    const keep = lines.filter((l) => { try { return fresh(JSON.parse(l).at); } catch { return false; } });
    if (keep.length !== lines.length) writeWholeSync(logFile, keep.length ? `${keep.join('\n')}\n` : '');
    return { kept: keep.length, removed: lines.length - keep.length };
  }
  prune();
  const daily = setInterval(() => { try { prune(); } catch (e) { console.error('ai-assistant prune:', e.message); } }, DAY);
  daily.unref?.();

  return {
    // answered: the teacher gave a quick spoken answer, but there is no lesson.
    // topic: the title of the article or data that answered, never the question.
    addTodo(topic, { answered = false } = {}) {
      const text = String(topic || NO_TOPIC);
      const key = keyOf(text);
      if (!key) return;
      const at = new Date(now()).toISOString();
      const t = todos[key] || (todos[key] = { text, count: 0, first: at, done: false });
      t.count++;
      t.last = at;
      t.done = false;
      t.answered = answered;
      save();
    },
    doneTodo(key) { if (Object.hasOwn(todos, key)) { todos[key].done = true; save(); } },
    // A save still waiting is written now (the server is stopping).
    flush() { if (timer) { clearTimeout(timer); timer = null; try { writeWholeSync(todoFile, text()); } catch { /* nothing to lose but this */ } } },
    close() { clearInterval(daily); this.flush(); },
    todos: () => Object.entries(todos).map(([key, t]) => ({ key, ...t })).sort((a, b) => a.done - b.done || b.count - a.count),
    // Whoever calls it, a question's words are dropped here.
    log({ text: _words, ...entry }) {
      const row = { at: new Date(now()).toISOString(), ...entry };
      recent.unshift(row);
      if (recent.length > 200) recent.pop();
      fs.appendFile(logFile, JSON.stringify(row) + '\n', () => {});
    },
    recent: () => recent,
    prune,
    stats() {
      const byTier = {};
      for (const r of recent) byTier[r.tier] = (byTier[r.tier] || 0) + 1;
      return { total: recent.length, byTier };
    },
  };
}
