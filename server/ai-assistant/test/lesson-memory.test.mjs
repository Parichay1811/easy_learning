// What the lesson had on the board while a menu view or an earlier board
// borrows it (public/lesson-memory.js): "Lesson Board" puts it back; and the
// boards of the session, to step back through.
import test from "node:test";
import assert from "node:assert/strict";
import { createLessonMemory, resumePoint } from "../public/lesson-memory.js";

const lesson = (n = 3, extra = {}) => ({ plan: { kind: "explain", steps: Array.from({ length: n }, (_, i) => ({ say: `Step ${i}.`, draw: [] })) }, i: 0, ...extra });

test("the board is what was drawn since its last clear, each op at its own time", () => {
  const m = createLessonMemory();
  m.drew({ op: "clear" }, 0);
  m.drew({ op: "title", text: "Ask me anything" }, 0);
  m.drew({ op: "chips", items: ["a"] }, 1.2);
  assert.deepEqual(m.ops, [[{ op: "title", text: "Ask me anything" }, 0], [{ op: "chips", items: ["a"] }, 1.2]]);
  m.drew({ op: "clear" }, 9);
  m.drew({ op: "title", text: "Circles" }, 9);
  m.drew({ op: "mark", option: 1 }, 14);
  assert.deepEqual(m.ops, [[{ op: "title", text: "Circles" }, 9], [{ op: "mark", option: 1 }, 14]]);
});

test("a menu view takes the board and gives it back once, with where the lesson was", () => {
  const m = createLessonMemory();
  assert.equal(m.away, false);
  assert.equal(m.back(), null, "nothing to go back to while the lesson has the board");
  m.drew({ op: "title", text: "Circles" }, 3);
  const run = lesson(4, { i: 2, drawn: 2 });
  m.leave(run, { awaiting: { options: [1, 2] }, sticky: "Concept Explainer" });
  assert.equal(m.away, true);
  const was = m.back();
  assert.equal(was.run, run);
  assert.equal(was.i, 2);
  assert.equal(was.resume, true);
  assert.deepEqual(was.awaiting, { options: [1, 2] });
  assert.equal(was.sticky, "Concept Explainer");
  assert.deepEqual(was.ops, [[{ op: "title", text: "Circles" }, 3]]);
  assert.equal(m.away, false);
  assert.equal(m.back(), null);
});

test("from one menu view to another, the lesson kept is still the first one's", () => {
  const m = createLessonMemory();
  const run = lesson(3, { i: 1 });
  m.leave(run);
  m.leave({ plan: { kind: "say", menu: "concepts", steps: [{ say: "Key ideas.", draw: [] }] }, i: 0 });
  m.leave({ plan: { kind: "say", steps: [{ say: "Okay.", draw: [] }] }, i: 0, finished: true });
  assert.equal(m.back().run, run);
});

test("where a lesson carries on from", () => {
  assert.deepEqual(resumePoint(lesson(3, { i: 1 })), { i: 1, resume: true });
  // Interrupted in the pause after a sentence: the next one.
  assert.deepEqual(resumePoint(lesson(3, { i: 1, paused: true, between: true })), { i: 2, resume: true });
  assert.deepEqual(resumePoint(lesson(3, { i: 1, paused: true, between: false })), { i: 1, resume: true });
  // Nothing left to say: finished, stopped, past its last sentence, or its stream was dropped.
  assert.equal(resumePoint(lesson(3, { i: 2, finished: true })).resume, false);
  assert.equal(resumePoint(lesson(3, { i: 1, dead: true })).resume, false);
  assert.equal(resumePoint(lesson(3, { i: 2, paused: true, between: true })).resume, false);
  assert.equal(resumePoint(lesson(3, { i: 2, waiting: 3 })).resume, false);
  // Waiting for a sentence still on its way (the stream goes on while a menu view is up): that one.
  const streaming = lesson(3, { i: 2, waiting: 3 });
  streaming.plan.streaming = true;
  assert.deepEqual(resumePoint(streaming), { i: 3, resume: true });
  const arrived = lesson(4, { i: 2, waiting: 3 });
  assert.deepEqual(resumePoint(arrived), { i: 3, resume: true }, "it came meanwhile");
  // Short lines and menu views are never picked up again.
  for (const kind of ["ack", "say"]) assert.equal(resumePoint({ plan: { kind, steps: [{ say: "Okay." }] }, i: 0 }).resume, false);
  assert.equal(resumePoint({ plan: { kind: "say", menu: "try", steps: [{ say: "Try it." }] }, i: 0 }).resume, false);
  // Before anything ran.
  assert.deepEqual(resumePoint(null), { i: 0, resume: false });
  assert.deepEqual(resumePoint({ plan: { kind: "greet", steps: [{ say: "Hi." }] } }), { i: 0, resume: true });
});

test("every board of the session is kept, to step back through: the last few, each with what it was", () => {
  const m = createLessonMemory({ keep: 3 });
  assert.equal(m.count, 0);
  m.drew({ op: "clear" }, 0, { title: "Hello!", kind: "greet" });
  m.drew({ op: "title", text: "Ask me anything" }, 0);
  m.drew({ op: "clear" }, 5, { title: "Volcanoes", kind: "explain", source: null });
  m.drew({ op: "title", text: "Volcanoes" }, 5);
  m.drew({ op: "parts", items: [] }, 6);
  assert.equal(m.count, 2);
  assert.deepEqual(m.look(0), { ops: [[{ op: "title", text: "Ask me anything" }, 0]], title: "Hello!", kind: "greet", source: null });
  assert.equal(m.looking, 0);
  assert.equal(m.look(1).ops.length, 2);
  // A board cleared before anything was drawn on it is not a board of its own.
  m.drew({ op: "clear" }, 9, { title: "Nothing yet" });
  m.drew({ op: "clear" }, 10, { title: "Marie Curie", kind: "chat", source: { site: "Wikipedia", url: "https://en.wikipedia.org/wiki/Marie_Curie" } });
  m.drew({ op: "title", text: "Marie Curie" }, 10);
  assert.equal(m.count, 3);
  assert.equal(m.look(2).title, "Marie Curie");
  assert.equal(m.look(2).source.site, "Wikipedia");
  // Only the last `keep` are kept: the welcome board goes first.
  m.drew({ op: "clear" }, 20, { title: "Photosynthesis", kind: "explain" });
  m.drew({ op: "title", text: "Photosynthesis" }, 20);
  assert.equal(m.count, 3);
  assert.equal(m.look(0).title, "Volcanoes");
  assert.equal(m.look(3), null);
  assert.equal(m.look(-1), null);
  // What it hands out is a copy: drawing it again never changes the board kept.
  m.look(2).ops.push(["x", 1]);
  assert.equal(m.look(2).ops.length, 1);
  assert.deepEqual(m.ops, [[{ op: "title", text: "Photosynthesis" }, 20]]);
});

test("stepping back borrows the board like a menu view; coming back shows the newest board again", () => {
  const m = createLessonMemory();
  m.drew({ op: "clear" }, 0, { title: "One" });
  m.drew({ op: "title", text: "One" }, 0);
  m.drew({ op: "clear" }, 4, { title: "Two" });
  m.drew({ op: "title", text: "Two" }, 4);
  const run = lesson(3, { i: 1 });
  m.leave(run, { sticky: "Concept Explainer" });
  assert.equal(m.look(0).title, "One");
  assert.equal(m.looking, 0);
  const was = m.back();
  assert.equal(was.run, run);
  assert.equal(was.resume, true);
  assert.deepEqual(was.ops, [[{ op: "title", text: "Two" }, 4]], "the newest board, not the one looked at");
  assert.equal(m.looking, -1);
});

test("an answer that arrives while the board is borrowed waits for the learner to come back", () => {
  const m = createLessonMemory();
  const plan = { kind: "explain", title: "Volcanoes", steps: [] };
  assert.equal(m.hold(plan), false, "nothing borrows the board: the answer is not held");
  assert.equal(m.held, null);
  m.leave(lesson(3, { i: 0 }));
  assert.equal(m.hold(plan), true);
  assert.equal(m.held, plan);
  assert.equal(m.back().held, plan);
  assert.equal(m.held, null, "handed out once");
  // Stop drops it.
  m.leave(lesson(3, { i: 0 }));
  m.hold(plan);
  m.hold(null);
  assert.equal(m.back().held, null);
});
