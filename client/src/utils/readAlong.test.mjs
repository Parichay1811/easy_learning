// node --test client/src/utils/readAlong.test.mjs
// Read-along: the word-timing estimate for the server voice (in order, covering
// the clip, pausing at punctuation, fitted to the pauses really in the audio),
// following it with a clock, the browser voice's character positions, and the
// syllable splitter behind the "Syllable dots" setting.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  tokenize, wordList, bareWord, wordAtChar, mapWord, findWords,
  estimateTimings, wordAt, speechSpan, syllables, syllablePieces,
} from "./readAlong.js";

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

function assertWellFormed(t, { from, to, duration }) {
  assert.ok(t.words.length > 0);
  for (let i = 0; i < t.words.length; i += 1) {
    const w = t.words[i];
    assert.ok(w.start <= w.end, `word ${i} ends after it starts`);
    assert.ok(w.start >= 0 && w.end <= duration + 1e-9, `word ${i} is inside the clip`);
    if (i) assert.ok(w.start >= t.words[i - 1].end - 1e-9, `word ${i} starts after the one before ends`);
  }
  if (from != null) assert.ok(near(t.words[0].start, from, 1e-6), "the first word starts with the speech");
  if (to != null) assert.ok(near(t.words.at(-1).end, to, 1e-6), "the last word ends with the speech");
}

test("words are counted the same way everywhere, spaces and punctuation kept", () => {
  const toks = tokenize("Hello,  my friend — 7 + 2?");
  assert.equal(toks.map((x) => x.text).join(""), "Hello,  my friend — 7 + 2?", "nothing is lost");
  assert.deepEqual(wordList("Hello,  my friend — 7 + 2?").map((w) => w.text), ["Hello,", "my", "friend", "7", "2?"]);
  assert.equal(bareWord("“Hello,”"), "Hello");
  assert.equal(bareWord("—"), "");
});

test("the estimate is in order, never overlaps and covers the whole clip", () => {
  const text = "The little fox jumped over the log, and then it ran home.";
  const t = estimateTimings(text, { duration: 4 });
  assert.equal(t.source, "estimate");
  assert.equal(t.words.length, wordList(text).length);
  assertWellFormed(t, { duration: 4 });
  assert.ok(t.words[0].start > 0 && t.words[0].start < 0.4, "a little quiet is allowed for at the start");
  assert.ok(t.words.at(-1).end < 4 && t.words.at(-1).end > 3.4, "and at the end");
  // Known speech span: exactly covered.
  const fitted = estimateTimings(text, { duration: 4, start: 0.5, end: 3.3, pauses: [] });
  assertWellFormed(fitted, { from: 0.5, to: 3.3, duration: 4 });
  // Only the duration and no quiet: words fill it from 0 to the end.
  const full = estimateTimings(text, { duration: 4, start: 0, end: 4 });
  assertWellFormed(full, { from: 0, to: 4, duration: 4 });
});

test("the estimate scales with the clip's real length", () => {
  const text = "Count the apples on the tree.";
  const a = estimateTimings(text, { duration: 2, start: 0, end: 2 });
  const b = estimateTimings(text, { duration: 4, start: 0, end: 4 });
  a.words.forEach((w, i) => {
    assert.ok(near(b.words[i].start, w.start * 2, 1e-9), "twice as long, every word twice as late");
  });
});

test("longer words take longer, and punctuation makes a pause", () => {
  const t = estimateTimings("A wonderful, big day", { duration: 3, start: 0, end: 3 });
  const [a, wonderful, big, day] = t.words;
  assert.ok(wonderful.end - wonderful.start > (a.end - a.start) * 2, "a long word is said for longer");
  const gapComma = big.start - wonderful.end;
  const gapPlain = day.start - big.end;
  assert.ok(gapComma > 0.1, "a pause after the comma");
  assert.ok(near(gapPlain, 0), "no pause between words without punctuation");
  const s = estimateTimings("One. Two three", { duration: 3, start: 0, end: 3 });
  assert.ok(s.words[1].start - s.words[0].end > gapComma * 0.9, "a full stop pauses at least as long as a comma");
});

test("pauses found in the audio anchor the punctuation breaks", () => {
  const text = "First part, second part. Third part";
  const pauses = [{ start: 1.0, end: 1.3 }, { start: 2.0, end: 2.05 }, { start: 2.4, end: 2.9 }];
  const t = estimateTimings(text, { duration: 4, start: 0.2, end: 3.8, pauses });
  assertWellFormed(t, { from: 0.2, to: 3.8, duration: 4 });
  const w = Object.fromEntries(t.words.map((x) => [x.text, x]));
  // Each break takes the pause nearest to where it is expected; the short
  // breath at 2.0 s is not where the full stop should be, so it is passed over.
  assert.ok(near(w["part,"].end, 1.0) && near(w.second.start, 1.3), "the comma sits on the first pause");
  assert.ok(near(w["part."].end, 2.4) && near(w.Third.start, 2.9), "the full stop on the third");
  // One pause only: the comma takes it, the full stop keeps an estimated pause.
  const one = estimateTimings(text, { duration: 4, start: 0.2, end: 3.8, pauses: [pauses[0]] });
  assertWellFormed(one, { from: 0.2, to: 3.8, duration: 4 });
  assert.ok(near(one.words[1].end, 1.0));
  assert.ok(one.words[4].start - one.words[3].end > 0.1, "a pause is still left for the full stop");
  // A pause far from any break (a breath in the wrong place) is not used.
  const far = estimateTimings("Alpha beta gamma, delta", { duration: 4, start: 0, end: 4, pauses: [{ start: 0.3, end: 0.5 }] });
  const plain = estimateTimings("Alpha beta gamma, delta", { duration: 4, start: 0, end: 4 });
  assert.deepEqual(far, plain);
});

test("nothing to time: no words, no duration", () => {
  assert.deepEqual(estimateTimings("", { duration: 2 }).words, []);
  assert.deepEqual(estimateTimings("Hello there", { duration: 0 }).words, []);
  assert.deepEqual(estimateTimings("Hello there", {}).words, []);
});

test("following the clock only ever moves forward, and holds through pauses", () => {
  const t = estimateTimings("One, two three four.", { duration: 3, start: 0.3, end: 2.7 });
  let last = -1;
  for (let time = 0; time <= 3; time += 0.01) {
    const w = wordAt(t, time);
    assert.ok(w >= last, `never back (at ${time.toFixed(2)} s)`);
    last = w;
  }
  assert.equal(wordAt(t, 0.1), -1, "nothing lit before the speech starts");
  assert.equal(wordAt(t, 2.9), 3, "the last word stays lit to the end");
  const gapMid = (t.words[0].end + t.words[1].start) / 2;
  assert.equal(wordAt(t, gapMid), 0, "in the pause after the comma the word just said stays lit");
});

test("the browser voice's character positions map to words", () => {
  const text = "Hello, my friend.";
  assert.equal(wordAtChar(text, 0), 0);
  assert.equal(wordAtChar(text, 7), 1);
  assert.equal(wordAtChar(text, 6), 1, "a boundary on the space means the next word");
  assert.equal(wordAtChar(text, 10), 2);
  assert.equal(wordAtChar(text, 99), 2);
});

test("words said differently from how they are written still map forward", () => {
  // speakMath: "7 − 2 = ?" is said "seven minus two equals what?"
  const said = "seven minus two equals what?";
  const shown = "7 − 2 = ?";
  assert.equal(wordList(shown).length, 2, "only 7 and 2 are words on screen");
  const mapped = [0, 1, 2, 3, 4].map((i) => mapWord(said, shown, i));
  mapped.forEach((m, i) => { if (i) assert.ok(m >= mapped[i - 1], "never back"); });
  assert.equal(mapped[0], 0);
  assert.equal(mapped[4], 1);
  assert.equal(mapWord("a b c", "x y z", 1), 1, "same count: one to one");
  assert.equal(mapWord("a b", "x y", -1), -1);
});

test("a sentence is found inside its paragraph word by word", () => {
  const para = wordList("Read the story.\nThen answer: who ran home?");
  assert.equal(findWords(para, wordList("Then answer: who ran home?")), 3);
  assert.equal(findWords(para, wordList("Then   answer: who\nran home?")), 3, "spaces and line breaks do not matter");
  assert.equal(findWords(para, wordList("Nobody here.")), -1);
});

// A WAV the way the server voice sends it: 16-bit PCM, mono.
function wav(rate, segments) {
  const n = segments.reduce((s, [secs]) => s + Math.round(secs * rate), 0);
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, n * 2, true);
  let i = 0;
  for (const [secs, loud] of segments) {
    for (let k = 0; k < Math.round(secs * rate); k += 1, i += 1) v.setInt16(44 + i * 2, loud ? Math.round(Math.sin(k / 3) * 12000) : 0, true);
  }
  return buf;
}

test("the clip itself says where the speech and its pauses are", () => {
  const buf = wav(24000, [[0.45, false], [1.0, true], [0.3, false], [0.8, true], [0.05, false], [0.6, true], [0.7, false]]);
  const span = speechSpan(buf);
  assert.ok(near(span.duration, 3.9, 0.001));
  assert.ok(Math.abs(span.start - 0.45) <= 0.011, `speech starts at 0.45 s (${span.start})`);
  assert.ok(Math.abs(span.end - 3.2) <= 0.011, `and ends at 3.2 s (${span.end})`);
  assert.equal(span.pauses.length, 1, "a 0.3 s pause is a pause; 50 ms is not");
  assert.ok(Math.abs(span.pauses[0].start - 1.45) <= 0.011 && Math.abs(span.pauses[0].end - 1.75) <= 0.011);
  const t = estimateTimings("Hello there, my good friend.", span);
  assertWellFormed(t, { from: span.start, to: span.end, duration: span.duration });
  assert.ok(near(t.words[1].end, span.pauses[0].start), "the comma falls on the pause");
  assert.equal(speechSpan(new ArrayBuffer(10)), null, "not a WAV: nothing known");
  assert.equal(speechSpan(new TextEncoder().encode("ID3 not a wav at all, an mp3 maybe....................").buffer), null);
});

/* ── Syllables ── */

const EXPECTED = {
  baby: "ba·by", tiger: "ti·ger", rabbit: "rab·bit", pencil: "pen·cil", table: "ta·ble", little: "lit·tle",
  apple: "ap·ple", children: "chil·dren", monster: "mon·ster", hundred: "hun·dred", running: "run·ning",
  jumping: "jump·ing", playing: "play·ing", banana: "ba·na·na", butterfly: "but·ter·fly", computer: "com·pu·ter",
  animal: "a·ni·mal", dinosaur: "di·no·saur", wonderful: "won·der·ful", important: "im·por·tant",
  yellow: "yel·low", flower: "flow·er", lion: "li·on", piano: "pi·a·no", nation: "na·tion",
  question: "ques·tion", wanted: "want·ed", boxes: "box·es", lovely: "love·ly", sister: "sis·ter",
  basket: "bas·ket", secret: "se·cret", zebra: "ze·bra", chicken: "chick·en", pumpkin: "pump·kin",
  people: "peo·ple", candle: "can·dle", sometimes: "some·times", nothing: "no·thing", rainbow: "rain·bow",
  garden: "gar·den", window: "win·dow", happily: "hap·pi·ly", delicious: "de·li·cious",
};

test("English words split into syllables a child would clap", () => {
  const wrong = Object.entries(EXPECTED).filter(([w, want]) => syllables(w, "en").join("·") !== want)
    .map(([w, want]) => `${w}: ${syllables(w, "en").join("·")} (want ${want})`);
  assert.deepEqual(wrong, []);
});

test("one-syllable words stay whole (silent e, -ed, -es)", () => {
  for (const w of ["make", "time", "jumped", "played", "makes", "they", "were", "there", "come", "have", "cake", "school", "friend", "bright"]) {
    assert.deepEqual(syllables(w, "en"), [w], w);
  }
});

test("syllables never change the word", () => {
  const words = "Elephant Butterfly WONDERFUL together because family mother after strawberry information alphabet caterpillar crocodile umbrella Wednesday".split(" ");
  for (const w of words) {
    const parts = syllables(w, "en");
    assert.equal(parts.join(""), w, `${w} joins back`);
    assert.ok(parts.every((p) => p.length > 0 && /[aeiouy]/i.test(p)), `${w}: every part has a vowel (${parts.join("·")})`);
  }
  assert.deepEqual(syllables("Elephant", "en"), ["E", "le", "phant"], "capitals kept");
});

test("other languages, short words, digits and apostrophes are not split", () => {
  assert.deepEqual(syllables("Schmetterling", "de"), ["Schmetterling"]);
  assert.deepEqual(syllables("mariposa", "es-ES"), ["mariposa"]);
  assert.deepEqual(syllables("cat", "en"), ["cat"]);
  assert.deepEqual(syllables("don't", "en"), ["don't"]);
  assert.deepEqual(syllables("2026", "en"), ["2026"]);
  assert.deepEqual(syllables("", "en"), [""]);
});

test("a token keeps its punctuation, with dots only between syllables", () => {
  const pieces = syllablePieces("“Butterfly,”", "en");
  assert.equal(pieces.map((p) => p.text).join(""), "“Butterfly,”");
  assert.deepEqual(pieces.filter((p) => p.dot).map((p) => p.text), ["ter", "fly"]);
  assert.deepEqual(syllablePieces("well-known", "en").map((p) => p.text), ["well", "-", "known"]);
  assert.ok(syllablePieces("Schmetterling", "de").every((p) => !p.dot));
});
