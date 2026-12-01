// node --test client/src/ar/core/grab.test.mjs
//
// Laundry Sort and Tidy the Room: "releasing the cloth/object automatically".
// A hand carrying something is replayed here frame by frame, including the
// things a real hand tracker does to a moving fist.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GrabController, handClosed, handOpen, zoneAt, GRAB } from './grab.js'

const STAGE = { stageW: 1280, stageH: 720 }
const FPS = 30
const dt = 1000 / FPS

/** A tracker hand. `fingers` = how many read as extended. */
function hand(x, y, { fingers = 0, pinching = false, side = 'right' } = {}) {
  const gesture = pinching ? 'pinch' : fingers === 0 ? 'fist' : fingers >= 4 ? 'open' : 'unknown'
  return { side, palm: { x, y }, tip: { x, y: y - 0.05 }, pinching, gesture, openness: fingers / 5 }
}

const shirt = { id: 'shirt', x: 0.3, y: 0.3, radius: 0.08 }
const BINS = [
  { id: 'bin-light', x: 0.3, y: 0.85, w: 0.3, h: 0.2 },
  { id: 'bin-dark', x: 0.7, y: 0.85, w: 0.3, h: 0.2 },
]

/** Picks the shirt up with a fist, then returns the controller and the time. */
function pickUp(opts) {
  const g = new GrabController({ mode: 'either', ...opts })
  const r = g.step([shirt], [hand(0.3, 0.3)], { ...STAGE, now: 0, zones: BINS })
  assert.ok(r.grabbed, 'picked up')
  return g
}

test('what counts as holding on, and as letting go', () => {
  assert.ok(handClosed(hand(0, 0, { fingers: 0 })))
  assert.ok(handClosed(hand(0, 0, { pinching: true, fingers: 3 })))
  assert.ok(handClosed(hand(0, 0, { fingers: 2 })), 'a loose fist with two fingers out still holds')
  assert.ok(!handClosed(hand(0, 0, { fingers: 5 })))
  assert.ok(handOpen(hand(0, 0, { fingers: 5 })))
  assert.ok(!handOpen(hand(0, 0, { fingers: 3 })), 'loosening is not letting go')
  assert.ok(!handOpen(hand(0, 0, { fingers: 5, pinching: true })))
})

test('the reported case: a moving fist that flickers never drops the shirt on the way', () => {
  const g = pickUp()
  // Carry it to the light basket over 2 s. Every few frames the fist reads as
  // "unknown" (a finger flicks out), and now and then the tracker loses the
  // hand for a few frames as it speeds up.
  let now = 0
  for (let i = 1; i <= 60; i++) {
    now += dt
    const y = 0.3 + (0.5 * i) / 60
    let hands = [hand(0.3, Math.min(y, 0.7), { fingers: i % 4 === 0 ? 3 : i % 7 === 0 ? 2 : 0 })]
    if (i % 15 >= 12) hands = [] // lost for 3 frames, four times
    const r = g.step([shirt], hands, { ...STAGE, now, zones: BINS })
    assert.equal(r.dropped, null, `dropped at frame ${i}`)
  }
  assert.ok(g.held, 'still held when it reaches the basket')
})

test('the old rule dropped it on the first flicker; that is what the tester saw', () => {
  // The same carry, judged the way the old controller did: any frame not
  // reading as closed, or with no hand, was a drop.
  const oldClosed = (h) => h && (h.pinching || h.gesture === 'fist')
  let firstDrop = null
  for (let i = 1; i <= 60 && firstDrop == null; i++) {
    let hands = [hand(0.3, 0.3, { fingers: i % 4 === 0 ? 3 : 0 })]
    if (i % 15 >= 12) hands = []
    if (!oldClosed(hands[0])) firstDrop = i
  }
  assert.equal(firstDrop, 4, 'dropped 130 ms into the carry')
})

test('a hand gone for a moment comes back to the same shirt; gone too long, it is put down', () => {
  const g = pickUp()
  let now = 0
  for (let k = 0; k < Math.floor((GRAB.lostMs - 100) / dt); k++) {
    now += dt
    assert.equal(g.step([shirt], [], { ...STAGE, now }).dropped, null)
  }
  now += dt
  const back = g.step([shirt], [hand(0.4, 0.5)], { ...STAGE, now })
  assert.equal(back.dropped, null)
  assert.ok(Math.abs(back.position.x - 0.4) < 1e-9, 'follows the hand again')
  let dropped = null
  for (let k = 0; k < 60 && !dropped; k++) {
    now += dt
    dropped = g.step([shirt], [], { ...STAGE, now }).dropped
  }
  assert.equal(dropped?.reason, 'lost')
})

test('letting go is an open hand that stays open, over the basket it lands in', () => {
  const g = pickUp()
  let now = 0
  // Carried to over the dark basket.
  for (let i = 0; i < 10; i++) g.step([shirt], [hand(0.7, 0.8)], { ...STAGE, now: (now += dt) })
  // One frame open is a flicker, not a release.
  assert.equal(g.step([shirt], [hand(0.7, 0.8, { fingers: 5 })], { ...STAGE, now: (now += dt), zones: BINS }).dropped, null)
  assert.equal(g.step([shirt], [hand(0.7, 0.8)], { ...STAGE, now: (now += dt), zones: BINS }).dropped, null)
  let r = null
  for (let k = 0; k < 20 && !r?.dropped; k++) r = g.step([shirt], [hand(0.7, 0.8, { fingers: 5 })], { ...STAGE, now: (now += dt), zones: BINS })
  assert.equal(r.dropped.reason, 'open')
  assert.equal(r.dropped.zone?.id, 'bin-dark')
})

test('holding it over a basket puts it in, for a child who finds opening the hand hard', () => {
  const g = pickUp()
  let now = 0
  let r = null
  let sawFill = 0
  for (let k = 0; k < 100 && !r?.dropped; k++) {
    r = g.step([shirt], [hand(0.3, 0.82)], { ...STAGE, now: (now += dt), zones: BINS })
    sawFill = Math.max(sawFill, r.zoneProgress || 0)
  }
  assert.equal(r.dropped.reason, 'zone')
  assert.equal(r.dropped.zone.id, 'bin-light')
  assert.ok(now >= GRAB.zoneDwellMs - dt, `went in after ${now} ms`)
  assert.ok(sawFill > 0.9, 'the fill is there to see first')
})

test('passing over the wrong basket on the way does not drop it there', () => {
  const g = pickUp()
  let now = 0
  // Sweep across the dark basket in half a second, then on to the light one.
  for (let k = 0; k < 15; k++) {
    const r = g.step([shirt], [hand(0.85 - k * 0.02, 0.84)], { ...STAGE, now: (now += dt), zones: BINS })
    assert.equal(r.dropped, null)
  }
})

test('the other hand passing by is not mistaken for the carrying hand', () => {
  const g = pickUp()
  let now = 0
  // The right hand is lost; the left hand is far away on the other side.
  const r = g.step([shirt], [hand(0.9, 0.2, { side: 'left', fingers: 5 })], { ...STAGE, now: (now += dt) })
  assert.equal(r.dropped, null)
  assert.ok(Math.abs(r.position.x - 0.3) < 1e-9, 'stays where it was')
})

test('zoneAt finds the basket under a point', () => {
  assert.equal(zoneAt(BINS, { x: 0.72, y: 0.9 }).id, 'bin-dark')
  assert.equal(zoneAt(BINS, { x: 0.5, y: 0.4 }), null)
})
