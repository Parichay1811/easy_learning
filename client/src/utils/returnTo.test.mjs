// node --test client/src/utils/returnTo.test.mjs
// "Sign in to play" comes back to the lesson, and only ever to a page of this site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext, nextFrom, loginFor } from "./returnTo.js";

test("a lesson page goes into the sign-in link and comes back out", () => {
  const link = loginFor("/module/read/english?skill=x");
  assert.equal(link, "/login?next=%2Fmodule%2Fread%2Fenglish%3Fskill%3Dx");
  assert.equal(nextFrom(link.slice("/login".length)), "/module/read/english?skill=x");
  assert.equal(nextFrom("?next=/dashboard"), "/dashboard");
});

test("only paths of this site are followed", () => {
  for (const bad of ["https://evil.example/", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null, 42, "module/read", "/a\nb", `/${"x".repeat(400)}`]) {
    assert.equal(safeNext(bad), null, String(bad));
  }
  assert.equal(nextFrom(""), null);
  assert.equal(nextFrom("?next=https%3A%2F%2Fevil.example"), null);
  assert.equal(loginFor("https://evil.example"), "/login");
});

test("never back to a sign-in page (a loop)", () => {
  assert.equal(safeNext("/login"), null);
  assert.equal(safeNext("/login?next=/x"), null);
  assert.equal(safeNext("/parent-login"), null);
  assert.equal(safeNext("/logins-are-fun"), "/logins-are-fun");
});
