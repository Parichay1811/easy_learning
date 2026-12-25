// A round where the microphone heard nothing (every item skipped) is time spent, not answers:
// the server gives it no badges, XP, session or learning day (server dashboard-counting tests).
// The page side, checked in the source: skipped answers are sent as `unheard`, and the end
// screen neither finishes an adventure stop (a learned day) nor shows badges for such a round.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("skipped answers are logged as unheard time, with no XP", () => {
  const src = read("../../hooks/useQuestionRound.js");
  assert.match(src, /const unheard = o\.status === "uncertain" && !correct;/);
  assert.match(src, /\.\.\.\(unheard \? \{ unheard: true \} : \{\}\)/);
  assert.match(src, /if \(unheard\) \{\s*roundUnheardRef\.current \+= 1;/);
});

test("a round with nothing heard does not finish an adventure stop or show badges", () => {
  const src = read("./RoundComplete.jsx");
  assert.match(src, /if \(advTag && total > 0\) reportStop\(advTag, "round"\);/);
  assert.match(src, /const shownBadges = total > 0 \?/);
});
