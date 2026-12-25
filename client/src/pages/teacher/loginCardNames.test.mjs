// node --test client/src/pages/teacher/loginCardNames.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNames } from "./loginCardNames.js";

test("one name per line, an optional age after a comma, semicolon or tab", () => {
  assert.deepEqual(parseNames("Mira, 6\nTom\n\n  Aisha Khan ;7 \r\nLeo\t5"), [
    { name: "Mira", age: 6 }, { name: "Tom", age: null }, { name: "Aisha Khan", age: 7 }, { name: "Leo", age: 5 },
  ]);
});

test("a comma that isn't an age stays part of the name; trailing commas go", () => {
  assert.deepEqual(parseNames("Smith, Jo\nAnn,"), [{ name: "Smith, Jo", age: null }, { name: "Ann", age: null }]);
  assert.deepEqual(parseNames(""), []);
  assert.deepEqual(parseNames(null), []);
});
