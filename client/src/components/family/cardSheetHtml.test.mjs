// node --test client/src/components/family/cardSheetHtml.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardSheetHtml, shortLink, CARDS_PER_PAGE, PICTURE_EMOJI, PICTURE_WORDS } from "./cardSheetHtml.js";

const card = (i) => ({ name: `Child ${i}`, loginCode: "ABC 234", pictures: ["dog", "star", "cat"] });

test("every card shows the name, the code and the three pictures in order, with words", () => {
  const html = cardSheetHtml({ cards: [card(1)], heading: "🌟 Year 1", signInUrl: "https://learnigo.eu/login?classcode=1" });
  assert.match(html, /Child 1/);
  assert.match(html, /ABC 234/);
  const pics = html.indexOf("🐶") < html.indexOf("⭐") && html.indexOf("⭐") < html.indexOf("🐱");
  assert.ok(pics, "pictures keep their order");
  for (const w of ["Dog", "Star", "Cat"]) assert.match(html, new RegExp(`>${w}<`));
  assert.match(html, /Year 1/);
  assert.match(html, /<b>learnigo\.eu\/login<\/b>/, "the printed link is short and has no query");
  assert.match(html, /<svg class="qr"/);
});

test("8 cards to an A4 page", () => {
  const html = cardSheetHtml({ cards: Array.from({ length: 19 }, (_, i) => card(i)) });
  assert.equal(CARDS_PER_PAGE, 8);
  assert.equal((html.match(/<section class="sheet">/g) || []).length, 3);
  assert.equal((html.match(/<article class="card">/g) || []).length, 19);
  assert.match(html, /@page\{size:A4 portrait/);
  assert.match(html, /break-inside:avoid/);
});

test("names and labels are escaped (a name can't inject markup)", () => {
  const html = cardSheetHtml({ cards: [{ name: "<img src=x onerror=alert(1)>", loginCode: "A\"B", pictures: ["dog"] }], heading: "<b>x</b>", labels: { myCode: "<script>" } });
  assert.ok(!html.includes("<img src=x"));
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<b>x</b>"));
  assert.match(html, /&lt;img src=x/);
});

test("the QR and link only open the sign-in page: no code or name in them", () => {
  assert.equal(shortLink("https://learnigo.eu/login?classcode=1"), "learnigo.eu/login");
  const html = cardSheetHtml({ cards: [card(1)], signInUrl: "https://learnigo.eu/login?classcode=1" });
  assert.ok(!/classcode=1[^"]*ABC/.test(html));
  assert.ok(!html.includes("ABC234"));
});

test("translated picture words are used; the alphabet matches the server's", () => {
  const html = cardSheetHtml({ cards: [card(1)], labels: { words: { dog: "Hund" } } });
  assert.match(html, />Hund</);
  assert.match(html, />Star</);
  assert.deepEqual(Object.keys(PICTURE_EMOJI), ["dog", "cat", "lion", "frog", "panda", "unicorn", "octopus", "apple", "star", "rocket", "rainbow", "flower"]);
  assert.deepEqual(Object.keys(PICTURE_WORDS), Object.keys(PICTURE_EMOJI));
});
