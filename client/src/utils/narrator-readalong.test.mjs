// node --test client/src/utils/narrator-readalong.test.mjs
// Read-along with the browser voice: its "boundary" events become "word"
// events (which word of the sentence as shown), only ever forward, never for a
// hidden listening text; and a word said alone (replay: false) does not
// replace what Replay says.
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); } catch (err) {
      if (specifier.startsWith(".") && !/\.[cm]?js$/.test(specifier)) return next(`${specifier}.js`, context);
      throw err;
    }
  },
});

// A browser voice that reports a boundary at the start of every word (as
// Chrome's local voices do), then once more on an earlier word (as a voice
// that re-reads after a pause would), with no Audio (so no server voice).
const spoken = [];
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.speechSynthesis = {
  speaking: false,
  getVoices: () => [{ name: "Samantha", lang: "en-US", localService: true }],
  speak(u) {
    spoken.push(u.text);
    const starts = [...u.text.matchAll(/\S+/g)].map((m) => m.index);
    let k = 0;
    const next = () => {
      if (k < starts.length) { u.onboundary?.({ name: "word", charIndex: starts[k] }); k += 1; setTimeout(next, 2); return; }
      u.onboundary?.({ name: "word", charIndex: 0 }); // backwards: must be ignored
      u.onboundary?.({ name: "sentence", charIndex: 0 });
      setTimeout(() => u.onend?.({}), 2);
    };
    setTimeout(next, 1);
  },
  cancel() {},
  pause() {},
  resume() {},
  addEventListener() {},
  removeEventListener() {},
};
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; this.lang = ""; this.voice = null; } };

const { narrate, onNarration, replayNarration } = await import("./narrator.js");

function record() {
  const events = [];
  const off = onNarration((e) => events.push(e));
  return { events, off };
}

test("each word the browser voice starts is told, in order, per sentence", async () => {
  const { events, off } = record();
  const ok = await narrate("Hello, my good friend. How are you?", { lang: "en-US" });
  off();
  assert.equal(ok, true);
  const seq = events.filter((e) => e.type === "sentence" || e.type === "word").map((e) => (e.type === "sentence" ? `S${e.index}` : e.word));
  assert.deepEqual(seq, ["S0", 0, 1, 2, 3, "S1", 0, 1, 2], "every word once, forward only, starting again with each sentence");
  const s0 = events.find((e) => e.type === "sentence");
  assert.equal(s0.lang, "en-US", "the sentence says its language (for a tapped word and syllables)");
});

test("maths said in words lights the written symbols' words, forward", async () => {
  const { events, off } = record();
  await narrate("7 + 2 = 9", { lang: "en-US" });
  off();
  const words = events.filter((e) => e.type === "word").map((e) => e.word);
  assert.ok(words.length >= 2, `some words lit (${words})`);
  words.forEach((w, i) => { if (i) assert.ok(w > words[i - 1]); });
  assert.ok(words.at(-1) <= 2, "only the three numbers are words on screen");
});

test("a hidden listening text gives no word events", async () => {
  const { events, off } = record();
  await narrate("The secret word is apple.", { lang: "en-US", caption: false });
  off();
  assert.equal(events.filter((e) => e.type === "word").length, 0);
});

test("a word said alone does not replace what Replay says", async () => {
  await narrate("Find the biggest number.", { lang: "en-US" });
  await narrate("biggest", { lang: "en-US", user: true, replay: false });
  spoken.length = 0;
  await replayNarration();
  assert.deepEqual(spoken, ["Find the biggest number."]);
});
