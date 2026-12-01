// node --test client/src/utils/learnerPrefs.test.mjs
// The Warrior clock: Normal unless someone chose otherwise (tester: "the Warrior timer is not working").
import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizePrefs, chosen, DEFAULT_PREFS, PRESETS } from "./learnerPrefs.js";

test("the Warrior clock is Normal unless the learner chose More time or No clock", () => {
  assert.equal(DEFAULT_PREFS.timer, "on");
  assert.equal(sanitizePrefs({}).timer, "on");
  assert.equal(sanitizePrefs(null).timer, "on");
  // Settings saved while "No clock" was the default carry it only because it was the default.
  assert.equal(sanitizePrefs({ timer: "off", font: "readable" }).timer, "on");
  // "More time" was always a choice.
  assert.deepEqual([sanitizePrefs({ timer: "relaxed" }).timer, sanitizePrefs({ timer: "relaxed" }).timerSet], ["relaxed", true]);
  // A choice made on purpose is kept.
  assert.equal(sanitizePrefs({ timer: "off", timerSet: true }).timer, "off");
  assert.equal(sanitizePrefs({ timer: "on", timerSet: true }).timer, "on");
});

test("a clock picked in the clock menu, the settings sheet, a preset or a plan is the learner's choice", () => {
  assert.deepEqual(chosen({ timer: "off" }), { timer: "off", timerSet: true });
  assert.deepEqual(chosen({ font: "readable" }), { font: "readable" }, "other settings leave the clock alone");
  assert.deepEqual(chosen({ timer: "on", timerSet: false }), { timer: "on", timerSet: false }, "an explicit mark wins (reset)");
  assert.equal(sanitizePrefs({ ...DEFAULT_PREFS, ...chosen(PRESETS.calm) }).timer, "off", "the calm preset's No clock is kept");
  assert.equal(sanitizePrefs(DEFAULT_PREFS).timer, "on", "back to how it started: Normal");
});
