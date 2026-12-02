import test from "node:test";
import assert from "node:assert/strict";
import { fitFrame, hopKeyframes, gazeTowards, visibleShare, pickSpot, stillBox, rectDrift, mirrorFor, planMove } from "./geometry.js";

const manifest = { width: 480, height: 454, body: { left: 0.1583, top: 0.141, right: 0.8208, bottom: 0.9692 } };

test("the dog's body fills the spot like the old still picture (frame overhangs for ears and paws)", () => {
  const spot = { left: 100, top: 200, width: 120, height: 140 };
  const f = fitFrame(spot, manifest.body, manifest);
  const bodyTop = f.top + manifest.body.top * f.height;
  const bodyBottom = f.top + manifest.body.bottom * f.height;
  const bodyCx = f.left + ((manifest.body.left + manifest.body.right) / 2) * f.width;
  assert.ok(Math.abs(bodyBottom - (spot.top + spot.height)) < 0.01, "paws on the spot's floor");
  assert.ok(Math.abs(bodyTop - spot.top) < 1, "head at the spot's top");
  assert.ok(Math.abs(bodyCx - (spot.left + spot.width / 2)) < 0.01, "centred");
  assert.ok(f.width > spot.width && f.height > spot.height, "room around the body");
});

test("a hop rises above both ends and lands exactly on the target", () => {
  const a = { left: 0, top: 500, width: 100, height: 100 };
  const b = { left: 600, top: 300, width: 160, height: 160 };
  const k = hopKeyframes(a, b);
  assert.deepEqual(k[0], { t: 0, ...a });
  const end = k[k.length - 1];
  assert.ok(Math.abs(end.left - b.left) < 1e-9 && Math.abs(end.top - b.top) < 1e-9 && end.width === b.width);
  const mid = k[Math.floor(k.length / 2)];
  assert.ok(mid.top + mid.height < Math.min(a.top + a.height, b.top + b.height), "the arc goes up");
});

test("gaze: which side, and 'ahead' when the target is in front", () => {
  const dog = { left: 500, top: 500, width: 100, height: 100 };
  assert.equal(gazeTowards(dog, { left: 100, top: 500, width: 50, height: 40 }).dir, "left");
  assert.equal(gazeTowards(dog, { left: 900, top: 500, width: 50, height: 40 }).dir, "right");
  assert.equal(gazeTowards(dog, { left: 520, top: 200, width: 60, height: 40 }).dir, "center");
});

test("visible share of a rect", () => {
  assert.equal(visibleShare({ left: 0, top: 0, width: 100, height: 100 }, 1000, 1000), 1);
  assert.equal(visibleShare({ left: -50, top: 0, width: 100, height: 100 }, 1000, 1000), 0.5);
  assert.equal(visibleShare({ left: 0, top: 2000, width: 100, height: 100 }, 1000, 1000), 0);
});

test("spot choice: dialogs win, bigger wins, the current spot is kept while still on screen", () => {
  const r = (top, h = 120) => ({ left: 10, top, width: h, height: h });
  const page = { id: "page", rect: r(100, 140) };
  const small = { id: "small", rect: r(400, 100) };
  assert.equal(pickSpot([page, small], null, 1000, 800), "page");
  const dialog = { id: "dialog", rect: r(300, 110), modal: true };
  assert.equal(pickSpot([page, small, dialog], "page", 1000, 800), "dialog", "a dialog takes the dog");
  // Scrolled so the current spot is 40% visible: stays (no hopping back and forth).
  const scrolled = { id: "page", rect: { left: 10, top: -84, width: 140, height: 140 } };
  assert.equal(pickSpot([scrolled, small], "page", 1000, 800), "page");
  // Mostly gone: moves on.
  const gone = { id: "page", rect: { left: 10, top: -120, width: 140, height: 140 } };
  assert.equal(pickSpot([gone, small], "page", 1000, 800), "small");
  assert.equal(pickSpot([], "page", 1000, 800), null);
});

test("a stage's still sits where its live clip will (same fit, as percentages of the box)", () => {
  const s2 = { width: 480, height: 610, body: { left: 0.0896, top: 0.2213, right: 0.8333, bottom: 0.977 } };
  const box = stillBox(s2.body, s2);
  const f = fitFrame({ left: 0, top: 0, width: 308, height: 360 }, s2.body, s2);
  assert.equal(box.left, `${((f.left / 308) * 100).toFixed(3)}%`);
  assert.equal(box.height, `${((f.height / 360) * 100).toFixed(3)}%`);
  // The body's floor is the box's floor, whatever the stage's frame size.
  const bottom = parseFloat(box.top) + parseFloat(box.height) * s2.body.bottom;
  assert.ok(Math.abs(bottom - 100) < 0.01, "paws on the floor of the box");
});

test("drift between two rects", () => {
  const a = { left: 10, top: 20, width: 100, height: 90 };
  assert.equal(rectDrift(a, a), 0);
  assert.equal(rectDrift(a, { ...a, top: 26 }), 6);
  assert.equal(rectDrift(a, null), Infinity);
});

test("mirroring: a right-facing film is mirrored to go left, a left-facing one to go right", () => {
  assert.equal(mirrorFor(1), false);
  assert.equal(mirrorFor(-1), true);
  assert.equal(mirrorFor(1, "left"), true);
  assert.equal(mirrorFor(-1, "left"), false);
});

test("how the dog travels: walks only when its stage can, hops near, blinks a leap, never walks while busy", () => {
  const vw = 1280;
  const vh = 800;
  const at = (left, top, w = 120) => ({ left, top, width: w, height: w });
  const far = { from: at(100, 500), to: at(700, 300), vw, vh, newPage: true };
  assert.equal(planMove({ ...far, canWalk: true }), "walk");
  assert.equal(planMove({ ...far, canWalk: true, busy: true }), "hop", "the voice is speaking: it hurries");
  assert.equal(planMove({ ...far, canWalk: false }), "hop", "a stage with no walk clip hops (never another stage's walk)");
  assert.equal(planMove({ ...far, from: at(20, 20), to: at(1100, 640), canWalk: false }), "blink", "across the whole screen");
  assert.equal(planMove({ ...far, from: at(20, 20), to: at(1100, 640), canWalk: true }), "walk");
  assert.equal(planMove({ ...far, newPage: false, canWalk: true }), "hop", "a move within a page is a quick hop");
  assert.equal(planMove({ ...far, from: null, canWalk: true, everHosted: true }), "walkIn");
  assert.equal(planMove({ ...far, from: null, canWalk: true, everHosted: false }), "appear", "a first arrival bounds in");
  assert.equal(planMove({ ...far, from: at(-900, 500), canWalk: false, everHosted: true }), "appear");
});
