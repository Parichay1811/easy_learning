// node --test client/src/play/demoRound.test.mjs
// "Play now" (LOOP-006): the whole demo round, the comfort choices and the voice
// make no request at all. fetch, XMLHttpRequest, sendBeacon and WebSocket are
// replaced by traps that record any call; the round is played start to finish.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";

// The client's imports leave out ".js" (Vite resolves them); do the same here.
registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); } catch (err) {
      if (specifier.startsWith(".") && !/\.[cm]?js$/.test(specifier)) return next(`${specifier}.js`, context);
      throw err;
    }
  },
});

const calls = [];
const trap = (kind) => (...args) => { calls.push([kind, String(args[0])]); return Promise.reject(new Error("no network in the demo")); };
globalThis.fetch = trap("fetch");
globalThis.XMLHttpRequest = class { open(...a) { calls.push(["xhr", String(a[1])]); } send() {} setRequestHeader() {} };
globalThis.WebSocket = class { constructor(u) { calls.push(["ws", String(u)]); } };
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: { sendBeacon: (u) => { calls.push(["beacon", String(u)]); return true; } },
});
// A device's storage (the comfort choices are kept there, like every comfort setting).
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
// An audio element, so the narrator could use the server voice if it were allowed to.
globalThis.Audio = class { play() { return Promise.resolve(); } pause() {} };

const { SAMPLE_QUESTIONS } = await import("./sampleQuestions.js");
const { startDemo, currentQuestion, answerDemo, nextDemo, demoProgress, rememberDemo, lastDemo, DEMO_CAMERA_GAME } = await import("./demoRound.js");
const { comfortFrom, comfortPatch, applyComfort, comfortChosen, COMFORT_OPTIONS } = await import("./comfort.js");
const { checkAnswer } = await import("../utils/scoreAnswer.js");
const { getPrefs } = await import("../utils/learnerPrefs.js");
const narrator = await import("../utils/narrator.js");

beforeEach(() => { calls.length = 0; });

test("five easy English questions, read and listen, each with a right answer among its options", () => {
  assert.equal(SAMPLE_QUESTIONS.length, 5);
  for (const q of SAMPLE_QUESTIONS) {
    assert.equal(q.subject, "english");
    assert.ok(["read", "listen"].includes(q.module), q.id);
    assert.ok(q.level <= 1, q.id);
    assert.equal(q.interaction, "tap_mcq");
    assert.ok(q.options.includes(q.correct_answer), q.id);
  }
  assert.ok(SAMPLE_QUESTIONS.some((q) => q.module === "listen"));
  assert.equal(new Set(SAMPLE_QUESTIONS.map((q) => q.id)).size, 5);
});

test("a whole round, marked like the card marks it, makes no request", () => {
  let round = startDemo();
  const picks = [];
  for (let i = 0; i < 5; i += 1) {
    const q = currentQuestion(round);
    assert.ok(q, `question ${i + 1}`);
    assert.deepEqual(demoProgress(round), { at: i + 1, total: 5 });
    // Right, wrong, right, right, wrong.
    const answer = [0, 2, 3].includes(i) ? q.correct_answer : q.options.find((o) => o !== q.correct_answer);
    const j = checkAnswer(q, answer);
    picks.push(j.status);
    round = answerDemo(round, { status: j.status, correct: j.correct });
    // A second report of the same question does not add a star.
    round = answerDemo(round, { status: "correct", correct: true });
    round = nextDemo(round);
  }
  assert.deepEqual(picks, ["correct", "incorrect", "correct", "correct", "incorrect"]);
  assert.equal(round.done, true);
  assert.equal(round.stars, 3);
  assert.equal(currentQuestion(round), null);
  rememberDemo(round);
  assert.equal(lastDemo().stars, 3);
  assert.equal(DEMO_CAMERA_GAME, "ball-pop");
  assert.deepEqual(calls, []);
});

test("the three comfort choices are learner settings on this device, and nothing is sent", () => {
  assert.deepEqual(COMFORT_OPTIONS, { words: ["big", "small"], voice: ["on", "off"], motion: ["lots", "calm"] });
  assert.deepEqual(comfortFrom(), { words: "small", voice: "on", motion: "lots" });
  assert.equal(comfortChosen(), false);
  applyComfort({ words: "big", voice: "off", motion: "calm" });
  const p = getPrefs();
  assert.equal(p.textScale, 1.2);
  assert.equal(p.bigTargets, true);
  assert.equal(p.voice, false);
  assert.equal(p.autoRead, false);
  assert.equal(p.motion, "reduced");
  assert.deepEqual(comfortFrom(p), { words: "big", voice: "off", motion: "calm" });
  assert.equal(comfortChosen(), true);
  assert.deepEqual(comfortPatch({ voice: "on" }), { voice: true, autoRead: true });
  assert.deepEqual(comfortPatch({ words: "huge" }), {});
  assert.deepEqual(calls, []);
});

test("while the demo is open the voice never asks the server", () => {
  // Without the demo the narrator fetches the natural voice ahead of time...
  narrator.preloadNarration("The cat sat on the mat.", { lang: "en-US" });
  assert.ok(calls.some(([k, u]) => k === "fetch" && u.includes("/api/ai-assistant/tts")), "the check itself works");
  calls.length = 0;
  // ...in the demo it does not (the device's own voice speaks instead).
  narrator.setDeviceVoiceOnly(true);
  try {
    narrator.preloadNarration("The dog ran to the park.", { lang: "en-US" });
    assert.deepEqual(calls, []);
  } finally {
    narrator.setDeviceVoiceOnly(false);
  }
});

test("the demo's code never imports the logging, the outbox, analytics or the question API", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const banned = [
    /dashboardSlice/, /questionsSlice/, /utils\/outbox/, /journeyApi/, /seo\/visits/, /authHeaders/,
    /analytics/i, /prefsSync/, /placementApi/, /store\/store/, /react-redux/,
  ];
  const files = readdirSync(here).filter((f) => /\.(js|jsx)$/.test(f));
  assert.ok(files.length >= 6);
  for (const f of files) {
    const src = readFileSync(join(here, f), "utf8");
    const imports = [...src.matchAll(/(?:import|from)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]);
    for (const spec of imports) {
      for (const b of banned) assert.ok(!b.test(spec), `${f} imports ${spec}`);
    }
    assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon/.test(src), `${f} makes a request`);
  }
});
