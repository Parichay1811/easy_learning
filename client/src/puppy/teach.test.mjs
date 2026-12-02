// LOOP-007: the puppy's kind replies while the child marks its answers.
//   node --test src/puppy/teach.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { markOk, replyKind, needsReason, marksBody, tally, cap } from "./teach.js";

test("a sentence starting with 'your puppy' gets its capital", () => {
  assert.equal(cap("your puppy is a little teacher now!"), "Your puppy is a little teacher now!");
  assert.equal(cap("小狗"), "小狗");
  assert.equal(cap(""), "");
});

const rightItem = { q: "a", module: "read", answer: 1, right: true, reason: null, reasons: [] };
const wrongItem = { q: "b", module: "listen", answer: 2, right: false, reason: "counted one twice", reasons: ["skipped one", "counted one twice"] };

test("a right answer needs 'right'; a wrong one needs 'wrong' and its true reason", () => {
  assert.equal(markOk(rightItem, { mark: "right" }), true);
  assert.equal(markOk(rightItem, { mark: "wrong", reason: "skipped one" }), false);
  assert.equal(markOk(wrongItem, { mark: "wrong", reason: " Counted one twice" }), true);
  assert.equal(markOk(wrongItem, { mark: "wrong", reason: "skipped one" }), false);
  assert.equal(markOk(wrongItem, { mark: "right" }), false);
  assert.equal(markOk(wrongItem, null), false);
});

test("the puppy is proud, thankful, or looks again together", () => {
  assert.equal(replyKind(rightItem, { mark: "right" }), "proud");
  assert.equal(replyKind(wrongItem, { mark: "wrong", reason: "counted one twice" }), "thanks");
  assert.equal(replyKind(wrongItem, { mark: "right" }), "again");
});

test("a 'wrong' mark waits for a reason", () => {
  assert.equal(needsReason({ mark: "wrong" }), true);
  assert.equal(needsReason({ mark: "wrong", reason: "skipped one" }), false);
  assert.equal(needsReason({ mark: "right" }), false);
});

test("the body sent to the server, and the tally", () => {
  const marks = [{ mark: "right" }, { mark: "wrong", reason: "skipped one" }];
  assert.deepEqual(marksBody([rightItem, wrongItem], marks), {
    items: [
      { q: "a", module: "read", answer: 1, mark: "right" },
      { q: "b", module: "listen", answer: 2, mark: "wrong", reason: "skipped one" },
    ],
  });
  assert.deepEqual(tally([rightItem, wrongItem], marks), { right: 1, total: 2 });
});
