// node --test src/utils/authHeaders.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { studentToken, authHeaders } from "./authHeaders.js";

const storage = (items) => ({ getItem: (k) => (k in items ? items[k] : null) });

test("a Google learner (firebase_jwt only) is signed in, like a password learner", () => {
  globalThis.localStorage = storage({ firebase_jwt: "g-token" });
  assert.equal(studentToken(), "g-token");
  assert.deepEqual(authHeaders(), { Authorization: "Bearer g-token" });
  globalThis.localStorage = storage({ jwt_token: "p-token" });
  assert.equal(studentToken(), "p-token");
});

test("a guest has no token, and blocked storage is a guest, not an error", () => {
  globalThis.localStorage = storage({});
  assert.equal(studentToken(), "");
  assert.deepEqual(authHeaders(), {});
  globalThis.localStorage = { getItem: () => { throw new Error("blocked"); } };
  assert.equal(studentToken(), "");
  delete globalThis.localStorage;
});
