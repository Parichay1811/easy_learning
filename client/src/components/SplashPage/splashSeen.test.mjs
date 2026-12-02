// node --test client/src/components/SplashPage/splashSeen.test.mjs
// G-604: the splash is for the first visit only (App.jsx shows it when !splashSeen()).
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const { splashSeen, markSplashSeen } = await import("./splashSeen.js");

test("first visit: shown; once it has played: not again", () => {
  assert.equal(splashSeen(), false);
  markSplashSeen();
  assert.equal(splashSeen(), true);
  assert.equal(splashSeen(), true);
});

test("storage that cannot be read shows it (and never throws)", () => {
  const saved = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error("private"); }, setItem() { throw new Error("private"); } };
  try {
    assert.equal(splashSeen(), false);
    assert.doesNotThrow(() => markSplashSeen());
  } finally {
    globalThis.localStorage = saved;
  }
});
