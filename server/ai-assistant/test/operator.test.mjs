// SEC-003: operator paths need the key the API hands over; students' paths never do.
import test from "node:test";
import assert from "node:assert/strict";
import { operatorAllowed, isOperatorPath, OPERATOR_HEADER } from "../lib/operator.mjs";

const KEY = "k".repeat(64);

test("operator paths are recognised, students' paths are not", () => {
  for (const p of ["/admin", "/admin/done", "/admin/reload", "/heard", "/mcp"]) assert.ok(isOperatorPath(p), p);
  for (const p of ["/ask", "/asr", "/tts", "/topics", "/lesson", "/catalog", "/videos", "/health", "/administrator", "/heardx"])
    assert.ok(!isOperatorPath(p), p);
});

test("with a key set, operator paths need exactly that key", () => {
  assert.equal(operatorAllowed("/admin", {}, KEY), false);
  assert.equal(operatorAllowed("/heard", { [OPERATOR_HEADER]: "wrong" }, KEY), false);
  assert.equal(operatorAllowed("/mcp", { [OPERATOR_HEADER]: "x".repeat(64) }, KEY), false);
  assert.equal(operatorAllowed("/admin/done", { [OPERATOR_HEADER]: KEY }, KEY), true);
});

test("students' paths never need the key", () => {
  assert.equal(operatorAllowed("/ask", {}, KEY), true);
  assert.equal(operatorAllowed("/tts", {}, KEY), true);
});

test("run on its own with no key, operator paths stay open for a developer", () => {
  assert.equal(operatorAllowed("/admin", {}, ""), true);
});
