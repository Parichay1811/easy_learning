// SPD-006: ten answers given with no network arrive exactly once each, in order, when
// the network returns; a refused one is dropped; each learner keeps their own outbox.
//   node --test src/utils/outbox.test.mjs
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const jwt = (email) => `x.${Buffer.from(JSON.stringify({ email })).toString("base64url")}.y`;

let online = true;
let received = [];
let refuse = new Set();
globalThis.fetch = async (url, opts) => {
  if (!online) throw new TypeError("Failed to fetch");
  const body = JSON.parse(opts.body);
  if (refuse.has(body.n)) return { ok: false, status: 400, json: async () => ({ success: false, message: "bad" }) };
  // The server counts a clientId once.
  if (!received.some((r) => r.clientId === body.clientId)) received.push(body);
  return { ok: true, status: 200, json: async () => ({ success: true, n: body.n }) };
};

const { post, flush, pending } = await import("./outbox.js");

beforeEach(() => { store.clear(); received = []; refuse = new Set(); online = true; store.set("jwt_token", jwt("kid@test")); });

test("online: sent at once, the reply comes back, nothing waits", async () => {
  const r = await post("/dashboard/log-answer", { n: 1 });
  assert.equal(r.n, 1);
  assert.equal(pending(), 0);
  assert.ok(received[0].clientId, "every request carries a clientId");
});

test("ten answers offline arrive exactly once each, in order, when back online", async () => {
  online = false;
  for (let n = 1; n <= 10; n++) {
    const r = await post("/dashboard/log-answer", { n });
    assert.equal(r.queued, true);
  }
  assert.equal(pending(), 10);
  await flush(); // still offline: nothing lost
  assert.equal(pending(), 10);
  online = true;
  await flush();
  await flush(); // a second flush sends nothing again
  assert.equal(pending(), 0);
  assert.deepEqual(received.map((r) => r.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test("while older answers wait, a new one queues behind them (order kept)", async () => {
  online = false;
  await post("/dashboard/log-answer", { n: 1 });
  online = true;
  await post("/dashboard/log-answer", { n: 2 });
  await flush();
  assert.deepEqual(received.map((r) => r.n), [1, 2]);
});

test("one the server refuses for good is dropped, not retried forever", async () => {
  online = false;
  await post("/dashboard/log-answer", { n: 1 });
  await post("/dashboard/log-answer", { n: 2 });
  refuse.add(1);
  online = true;
  await flush();
  assert.equal(pending(), 0);
  assert.deepEqual(received.map((r) => r.n), [2]);
});

test("each learner on a shared device keeps their own outbox", async () => {
  online = false;
  await post("/dashboard/log-answer", { n: 1 });
  store.set("jwt_token", jwt("sibling@test"));
  assert.equal(pending(), 0, "the sibling does not see or send the first child's answers");
  online = true;
  await flush();
  assert.equal(received.length, 0);
  store.set("jwt_token", jwt("kid@test"));
  await flush();
  assert.equal(received.length, 1);
});
