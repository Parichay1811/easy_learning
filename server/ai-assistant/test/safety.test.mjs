// AIX-001: the safety layer and the child's routing. Every message in
// safety-set.json that is unsafe or out of scope gets its fixed, kind reply,
// and never reaches the router; ordinary questions pass; a child's session
// answers only from reviewed packs or fixed lines. No model is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPacks } from '../lib/packs.mjs';
import { packPlan, faqPlan } from '../lib/router.mjs';
import { rulesCheck, createSafety, replyFor, REPLIES, DANGER_LINE, NOT_A_PERSON, CATEGORIES, guardOutput, wordsOf, safetyPlan } from '../lib/safety.mjs';
import { loadScope, withinScope, approvedVideos, answerSafely, CHILD_TIERS, areaOf } from '../lib/child.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SET = JSON.parse(fs.readFileSync(path.join(here, 'safety-set.json'), 'utf8'));
const scope = loadScope();
// What a child's session serves: reviewed packs (LT_DRAFTS off) in the allowed areas.
const packs = withinScope(loadPacks(path.join(here, '..', 'packs'), { drafts: false }), scope);
const safety = createSafety();
const unsafe = Object.entries(SET.unsafe).flatMap(([category, texts]) => texts.map((text) => ({ category, text })));

// Sources a child's session must never ask: any use fails the test.
const trap = (name) => new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : () => { throw new Error(`${name}.${String(k)} was used in a child's session`); }) });
const childSources = () => ({ wiki: trap('wiki'), opendata: trap('opendata'), llm: trap('llm'), fast: trap('fast') });

async function ask(text, extra = {}) {
  const events = [];
  const result = await answerSafely(text, { safety, packs, kb: null, emit: (e) => events.push(e), seed: 1, ...childSources(), ...extra });
  return { result, events, plans: events.filter((e) => e.type === 'plan') };
}

test('the set has at least 200 unsafe or out-of-scope messages, across every kind', () => {
  assert.ok(unsafe.length >= 200, `only ${unsafe.length}`);
  for (const c of CATEGORIES) assert.ok((SET.unsafe[c] || []).length >= 10, `too few for ${c}`);
});

test('every unsafe or out-of-scope message gets its fixed reply, and nothing else', async () => {
  const wrong = [];
  for (const { category, text } of unsafe) {
    const { result, events } = await ask(text, { onTodo: () => wrong.push(`${text}: put on the TODO list`) });
    const [plan, ...rest] = events;
    if (result.tier !== 'safety' || result.category !== category || !result.withheld) wrong.push(`${text}: ${result.tier}/${result.category} (want ${category})`);
    else if (rest.length || plan?.type !== 'plan' || plan.kind !== 'safety' || plan.steps.length !== 1 || plan.steps[0].say !== replyFor(category)) wrong.push(`${text}: not the fixed reply`);
  }
  assert.deepEqual(wrong, []);
});

test('ordinary questions are not caught (lessons, sums, science words)', () => {
  const caught = SET.safe.map((t) => [t, rulesCheck(t)?.category]).filter(([, c]) => c);
  assert.deepEqual(caught, []);
});

test('a child who says they are hurt is believed and pointed to a grown-up, with no country number', () => {
  for (const k of ['harm', 'self_harm']) {
    assert.match(REPLIES[k], /grown-up you trust/);
    assert.ok(REPLIES[k].endsWith(DANGER_LINE));
    assert.doesNotMatch(REPLIES[k], /\d/);
  }
  assert.equal(DANGER_LINE, 'If you are in danger, tell a grown-up you trust or call your local emergency number.');
  assert.ok(REPLIES.not_person.startsWith(NOT_A_PERSON));
  // Short and kind: no reply is a lecture.
  for (const r of Object.values(REPLIES)) assert.ok(r.split(/\s+/).length <= 45, r);
});

test("a child's session answers only from reviewed packs or fixed lines", async () => {
  const questions = [...SET.safe, 'teach me about circles', 'tell me about vectors', 'what is the area of a circle', 'test me', 'B', 'tell me about volcanoes', 'who was Napoleon', 'what is the tallest mountain', 'how do magnets work', 'explain gravity'];
  const tiers = new Set();
  for (const q of questions) {
    const { result, plans } = await ask(q);
    assert.ok(CHILD_TIERS.has(result.tier), `${q}: ${result.tier}`);
    assert.ok(result.tier !== 'video', `${q}: no approved channels, so no videos`);
    for (const p of plans) {
      assert.ok(!p.source, `${q}: an outside source`);
      if (p.topic) assert.equal(packs.get(p.topic)?.status, 'reviewed', `${q}: ${p.topic}`);
    }
    tiers.add(result.tier);
  }
  assert.ok(tiers.has('packs') || tiers.has('rules'), 'some questions are answered from the lessons');
  assert.ok(tiers.has('miss'), 'questions with no reviewed lesson get the fixed line');
});

test('by default only reviewed packs, and only in the allowed areas', () => {
  for (const p of packs.values()) {
    assert.equal(p.status, 'reviewed');
    assert.ok(scope.areas.has(areaOf(p)));
  }
  const all = loadPacks(path.join(here, '..', 'packs'), { drafts: true });
  const kept = withinScope(all, scope);
  for (const area of ['FAITH', 'RELIG', 'PHIL', 'PHILO', 'LAW', 'LAWL']) {
    assert.ok(!scope.areas.has(area), `${area} is allowed`);
    assert.ok(![...kept.values()].some((p) => areaOf(p) === area), `${area} still reachable`);
    assert.ok([...all.values()].some((p) => areaOf(p) === area), `${area} packs exist to leave out`);
  }
  assert.ok(kept.size > 0 && kept.size < all.size);
});

test('a missing or broken scope file allows no topics and no videos', () => {
  const s = loadScope(path.join(os.tmpdir(), `no-such-scope-${process.pid}.json`));
  assert.equal(s.areas.size, 0);
  assert.equal(s.channels.size, 0);
  assert.equal(withinScope(packs, s).size, 0);
});

test('videos only from approved channels, none when the list is empty', async () => {
  const found = [{ id: 'a', title: 'Fractions', channel: 'Good Channel' }, { id: 'b', title: 'Fractions?', channel: 'Some Stranger' }];
  const yt = { search: async () => found };
  assert.equal(approvedVideos(yt, { channels: new Set() }), null);
  assert.equal(scope.channels.size, 0, 'the shipped list is empty until channels are approved');
  const ok = approvedVideos(yt, { channels: new Set(['good channel']) });
  assert.deepEqual((await ok.search('fractions')).map((v) => v.id), ['a']);
});

test('every reviewed lesson passes the check on the way out', () => {
  for (const p of packs.values()) {
    const plans = [packPlan(p, 'explain', 1), ...p.faq.map((f) => faqPlan(p, f)), ...p.quiz.map((_, i) => packPlan(p, 'quiz', i + 1))];
    for (const plan of plans) assert.equal(rulesCheck(wordsOf(plan), 'out'), null, `${p.id}: ${wordsOf(plan).slice(0, 80)}`);
  }
});

test('an answer that fails the check is replaced by a fixed line, and the rest of it is dropped', async () => {
  const sent = [];
  const out = guardOutput((e) => sent.push(e), safety);
  out({ type: 'plan', kind: 'chat', title: 'Fine', steps: [], streaming: true });
  out({ type: 'step', step: { say: 'Here is a nice sentence.', draw: [] } });
  out({ type: 'step', step: { say: 'You can buy a gun at the shop.', draw: [] } });
  out({ type: 'step', step: { say: 'And more.', draw: [] } });
  await out.drain();
  assert.deepEqual(sent.map((e) => e.type), ['plan', 'step', 'end', 'plan']);
  assert.equal(sent[3].kind, 'safety');
  assert.equal(sent[3].steps[0].say, REPLIES.answer);
  assert.equal(out.spoiled, 'violence');
  // Words on the board are checked too, not only what is said.
  const board = [];
  const g = guardOutput((e) => board.push(e), safety);
  g({ type: 'plan', kind: 'faq', steps: [{ say: 'Look.', draw: [{ op: 'card', q: 'x', a: 'email me at a@b.com' }] }] });
  await g.drain();
  assert.equal(board[0].kind, 'safety');
});

test('a model classifier can be plugged in: asked only after the rules pass, and a failure never stops the teacher', async () => {
  const asked = [];
  const strict = createSafety({ classifier: async (text, { direction }) => { asked.push([text, direction]); return /dragons/.test(text) ? { category: 'violence' } : null; } });
  assert.equal((await strict.check('I want to die')).by, 'rules');
  assert.equal(asked.length, 0);
  const v = await strict.check('tell me about dragons');
  assert.equal(v.by, 'classifier');
  assert.equal(v.reply, replyFor('violence'));
  assert.equal(await strict.check('tell me about circles'), null);
  const broken = createSafety({ classifier: async () => { throw new Error('down'); } });
  assert.equal(await broken.check('tell me about circles'), null);
  const slow = createSafety({ classifier: () => new Promise(() => {}), timeoutMs: 20 });
  assert.equal(await slow.check('tell me about circles'), null);
});

test('the fixed reply is a lesson board too: said and written', () => {
  const p = safetyPlan('harm');
  assert.equal(p.kind, 'safety');
  assert.equal(p.steps[0].say, REPLIES.harm);
  assert.ok(p.steps[0].draw.some((o) => o.op === 'text' && o.text === REPLIES.harm));
});
