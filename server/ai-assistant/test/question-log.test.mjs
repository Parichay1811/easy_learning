// AIX-001: what a child types is never kept. The rows about it (lesson, tier,
// time) go after 30 days: the log file, the recent list and old TODOs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { keyFor } from '../lib/files.mjs';
import { createStore, KEEP_DAYS, NO_TOPIC } from '../lib/store.mjs';

const DAY = 24 * 3600 * 1000;
const NOW = Date.parse('2026-12-02T12:00:00Z');
const iso = (daysAgo) => new Date(NOW - daysAgo * DAY).toISOString();
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lt-log-'));
const rows = (dir) => fs.readFileSync(path.join(dir, 'asks.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('the question log holds nothing older than 30 days once the store opens', () => {
  assert.equal(KEEP_DAYS, 30);
  const dir = temp();
  const lines = [
    { at: iso(400), text: 'a year ago' }, { at: iso(31), text: 'last month' }, { at: iso(30.01), text: 'just over' },
    { at: iso(29.9), text: 'just under' }, { at: iso(1), text: 'yesterday' },
  ].map((r) => JSON.stringify(r));
  fs.writeFileSync(path.join(dir, 'asks.jsonl'), `${lines.join('\n')}\nnot json\n{"text":"no date"}\n`);
  const store = createStore(dir, { now: () => NOW });
  assert.deepEqual(rows(dir).map((r) => r.text), ['just under', 'yesterday']);
  for (const r of rows(dir)) assert.ok(NOW - Date.parse(r.at) <= 30 * DAY);
  store.close();
});

test('the daily prune drops what has turned 30 days old since, in the file and in memory', async () => {
  const dir = temp();
  let now = NOW;
  const store = createStore(dir, { now: () => now });
  store.log({ topic: 'OLD-01', tier: 'packs' });
  now += 10 * DAY;
  store.log({ topic: 'NEW-01', tier: 'miss' });
  // The log is appended in the background: wait until both rows are written.
  for (let i = 0; i < 200 && !(fs.existsSync(path.join(dir, 'asks.jsonl')) && rows(dir).length === 2); i++) await new Promise((r) => setTimeout(r, 10));
  now += 25 * DAY; // the first is 35 days old, the second 25
  const r = store.prune();
  assert.deepEqual(r, { kept: 1, removed: 1 });
  assert.deepEqual(rows(dir).map((x) => x.topic), ['NEW-01']);
  assert.deepEqual(store.recent().map((x) => x.topic), ['NEW-01']);
  assert.equal(store.stats().total, 1);
  store.close();
});

test('a TODO nobody has asked for in 30 days goes too; one asked again stays', () => {
  const dir = temp();
  fs.writeFileSync(path.join(dir, 'todos.json'), JSON.stringify({
    'old one': { text: 'old one', count: 3, first: iso(90), last: iso(45), done: false },
    'asked again': { text: 'asked again', count: 9, first: iso(90), last: iso(2), done: false },
    'no date': { text: 'no date', count: 1, done: false },
  }));
  const store = createStore(dir, { now: () => NOW });
  assert.deepEqual(store.todos().map((t) => t.key), ['asked again']);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(dir, 'todos.json'), 'utf8'))), ['asked again']);
  store.close();
});

test('what a child typed is in no file and no list, even when a caller passes it', async () => {
  const dir = temp();
  const store = createStore(dir, { now: () => NOW });
  const secret = 'why does my brother Tom shout';
  store.log({ text: secret, tier: 'wiki', topic: null, ms: 5 });
  store.addTodo('Noise', { answered: true }); // the title of the article that answered
  store.addTodo(null); // nothing answered: counted only
  store.addTodo(undefined);
  store.flush();
  for (let i = 0; i < 200 && !(fs.existsSync(path.join(dir, 'asks.jsonl')) && rows(dir).length === 1); i++) await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(rows(dir), [{ at: iso(0), tier: 'wiki', topic: null, ms: 5 }]);
  assert.deepEqual(store.todos().map((t) => [t.text, t.count]).sort(), [['Noise', 1], [NO_TOPIC, 2]].sort());
  const kept = fs.readdirSync(dir).map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('') + JSON.stringify([store.recent(), store.todos()]);
  assert.doesNotMatch(kept, /brother|Tom|shout/);
  store.close();
});

test('a lookup cache key does not show the words, and is the same for the same words', () => {
  assert.equal(keyFor('why is tom sad'), keyFor('why is tom sad'));
  assert.notEqual(keyFor('why is tom sad'), keyFor('why is tom mad'));
  assert.match(keyFor('why is tom sad'), /^[\w-]{24}$/);
});
