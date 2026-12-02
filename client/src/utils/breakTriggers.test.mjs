// MOV-003: the movement break and the calm corner are offered at the right moments only.
//   node --test src/utils/breakTriggers.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { breakOffer, STRETCH_GAP_MS } from "./breakTriggers.js";

const now = 10 * STRETCH_GAP_MS;

test("three misses in a row offer the calm corner, once a round", () => {
  assert.equal(breakOffer({ answered: 3, total: 10, missRun: 3, now }), "calm");
  assert.equal(breakOffer({ answered: 4, total: 10, missRun: 4, offered: { calm: true }, now }), null);
  assert.equal(breakOffer({ answered: 2, total: 10, missRun: 2, now }), null);
});

test("a stretch is offered after the sixth answer of a long enough round", () => {
  assert.equal(breakOffer({ answered: 6, total: 10, now }), "stretch");
  assert.equal(breakOffer({ answered: 5, total: 10, now }), null);
  assert.equal(breakOffer({ answered: 7, total: 10, now }), null, "only at that moment, not every answer after");
  assert.equal(breakOffer({ answered: 6, total: 6, now }), null, "not in a short round");
});

test("never twice a round, and not again within ten minutes", () => {
  assert.equal(breakOffer({ answered: 6, total: 10, offered: { stretch: true }, now }), null);
  assert.equal(breakOffer({ answered: 6, total: 10, lastStretchAt: now - 60_000, now }), null);
  assert.equal(breakOffer({ answered: 6, total: 10, lastStretchAt: now - STRETCH_GAP_MS, now }), "stretch");
});

test("no break after the last answer: the round ends there", () => {
  assert.equal(breakOffer({ answered: 8, total: 8, missRun: 3, now }), null);
  assert.equal(breakOffer({ answered: 6, total: 6, missRun: 3, now }), null);
  assert.equal(breakOffer({ answered: 7, total: 8, missRun: 3, now }), "calm");
});

test("the calm corner comes first when both would apply", () => {
  assert.equal(breakOffer({ answered: 6, total: 10, missRun: 3, now }), "calm");
});

test("the rules read answers only: no camera, face or mood inputs", () => {
  const src = breakOffer.toString();
  assert.ok(!/face|camera|mood|emotion|attention/i.test(src));
});
