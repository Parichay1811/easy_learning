// node --test src/pages/parent/homeSummary.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { MOOD, bestAt, needsHelp, nextStep, isShortClass } from "./homeSummary.js";

const skill = (id, state, correct, attempts, lastAt = "2026-12-01") => ({ id, name: id, state, correct, attempts, lastAt });
const insights = (findings, skills) => ({ findings, skills: { subjects: [{ subject: "maths", skills }] } });

test("how the week went", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 7].map(MOOD), ["quiet", "some", "some", "good", "good", "great", "great"]);
});

test("best at: a skill just learned, then a known skill, then a strong one, then a subject", () => {
  const list = [skill("a", "secure", 9, 10), skill("b", "review", 8, 10, "2026-12-20"), skill("c", "practising", 5, 5)];
  assert.equal(bestAt(insights([{ id: "mastered", skill: { id: "new", name: "New", subject: "maths" } }], list)).id, "new");
  assert.equal(bestAt(insights([], list)).id, "b");
  assert.equal(bestAt(insights([], [skill("c", "practising", 5, 5), skill("d", "practise", 5, 5)])).id, "c");
  assert.deepEqual(bestAt(null, { maths: { read: { answered: 10, correct: 7 } }, english: { read: { answered: 10, correct: 9 } } }), { type: "subject", subject: "english" });
  assert.equal(bestAt(null, { maths: { read: { answered: 2, correct: 2 } } }), null);
  assert.equal(bestAt(insights([], [skill("maths.general", "secure", 9, 10)])), null, "\"Practice\" is not a skill to name");
  assert.equal(bestAt(undefined, undefined), null);
});

test("needs help with: never the same thing as best at, and nothing when all is well", () => {
  const list = [skill("a", "practise", 1, 4), skill("b", "practise", 3, 6)];
  assert.equal(needsHelp(insights([{ id: "practise:x", skill: { id: "x", name: "X" } }], list)).id, "x");
  assert.equal(needsHelp(insights([], list)).id, "a");
  assert.equal(needsHelp(insights([], list), null, { type: "skill", id: "a" }).id, "b");
  const grid = { maths: { read: { answered: 20, correct: 10 } }, english: { read: { answered: 20, correct: 19 } } };
  assert.deepEqual(needsHelp(null, grid, { type: "subject", subject: "english" }), { type: "subject", subject: "maths" });
  assert.equal(needsHelp(null, { english: grid.english }, null), null);
});

test("one next step, the most useful first", () => {
  const base = { waiting: 0, setupDue: false, help: null, days: 3, hasGoal: true };
  assert.equal(nextStep({ ...base, waiting: 1, setupDue: true }), "requests");
  assert.equal(nextStep({ ...base, setupDue: true, help: {} }), "setup");
  assert.equal(nextStep({ ...base, help: {}, days: 0 }), "help");
  assert.equal(nextStep({ ...base, days: 0, hasGoal: false }), "quiet");
  assert.equal(nextStep({ ...base, hasGoal: false }), "goal");
  assert.equal(nextStep(base), "praise");
});

test("class names", () => {
  assert.deepEqual(["4A", "5", "10 b", "Year 3", "Blue", ""].map(isShortClass), [true, true, true, false, false, false]);
});
