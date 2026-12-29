// node --test client/src/ar/core/pen.test.mjs
//
// Pinch & Write: "not able to recognize the gesture". Made-up hands, in palms
// (1 = wrist to the middle knuckle), as the tracker reports them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PenGrip, PenHelp, WritingHand, penGap, PEN } from './pen.js'
import { HAND } from './landmarks.js'
import { aspectDist } from './geometry.js'
import { OK_SIGN, TRIPOD, POINT, BESIDE_PINCH, BESIDE_OPEN, TWIN_OLD, TWIN_NEW } from './pen.fixture.mjs'

const STAGE = { stageW: 1280, stageH: 720 }
const K = 0.1 // one palm, as a share of the stage's height

/** A hand; `thumb`, `index`, `dip` and `middle` are fingertip positions in palms. */
function hand({ thumb, index = [-0.3, 1.8], dip = [-0.3, 1.5], middle = [0, 1.9], palmLength = 1 }) {
  const at = ([x, y]) => ({ x: 0.5 + (x * K * STAGE.stageH) / STAGE.stageW, y: 0.6 - y * K })
  const lm = Array.from({ length: 21 }, () => at([0, 0]))
  lm[HAND.WRIST] = at([0, 0])
  lm[HAND.MIDDLE_MCP] = at([0, palmLength])
  lm[HAND.INDEX_MCP] = at([-0.35, palmLength])
  lm[HAND.PINKY_MCP] = at([0.42, palmLength])
  lm[HAND.THUMB_TIP] = at(thumb)
  lm[HAND.INDEX_TIP] = at(index)
  lm[HAND.INDEX_DIP] = at(dip)
  lm[HAND.MIDDLE_TIP] = at(middle)
  return { lm }
}
const OPEN = hand({ thumb: [-1.1, 1.0] })
const POINTING = hand({ thumb: [-0.1, 0.8], middle: [0.05, 0.2] })
const PINCH = hand({ thumb: [-0.5, 1.4], index: [-0.45, 1.5], dip: [-0.3, 1.6] })
// A pencil grip: the thumb presses the side of the finger, the tips stay apart.
const PENCIL = hand({ thumb: [-0.55, 1.2], index: [-0.6, 1.75], dip: [-0.45, 1.5] })

test('a pinch and a pencil grip write; an open hand and a pointing finger do not', () => {
  for (const [name, h, want] of [['pinch', PINCH, true], ['pencil', PENCIL, true], ['open', OPEN, false], ['pointing', POINTING, false]]) {
    assert.equal(new PenGrip().step(h, { ...STAGE, now: 0 }), want, `${name}: ${penGap(h, STAGE.stageW, STAGE.stageH)}`)
  }
})

test('a pinch pointed at the camera (a palm that looks short) still writes', () => {
  const towards = hand({ thumb: [-0.5, 0.6], index: [-0.35, 0.95], dip: [-0.2, 1.0], middle: [0.2, 0.9], palmLength: 0.45 })
  assert.equal(new PenGrip().step(towards, { ...STAGE, now: 0 }), true)
})

test('a flicker or a lost frame does not lift the pen; opening the hand does', () => {
  const pen = new PenGrip()
  assert.ok(pen.step(PINCH, { ...STAGE, now: 0 }))
  assert.ok(pen.step(OPEN, { ...STAGE, now: 33 }), 'one open frame')
  assert.ok(pen.step(PINCH, { ...STAGE, now: 66 }))
  assert.ok(pen.step(null, { ...STAGE, now: 100 }), 'hand lost for a moment')
  assert.ok(pen.step(PINCH, { ...STAGE, now: 300 }))
  pen.step(OPEN, { ...STAGE, now: 333 })
  assert.equal(pen.step(OPEN, { ...STAGE, now: 333 + PEN.liftMs }), false)
  pen.step(PINCH, { ...STAGE, now: 600 })
  pen.step(null, { ...STAGE, now: 633 })
  assert.equal(pen.step(null, { ...STAGE, now: 634 + PEN.lostMs }), false, 'a hand that has gone lets go')
})

// ── real hands (pen.fixture.mjs) ─────────────────────────────────────────────
const CAM = { stageW: 960, stageH: 720 }
function real(points, extra = {}) {
  const lm = points.map(([x, y]) => ({ x, y }))
  const mean = (k) => (lm[HAND.WRIST][k] + lm[HAND.INDEX_MCP][k] + lm[HAND.PINKY_MCP][k]) / 3
  return {
    lm, palm: { x: mean('x'), y: mean('y') }, tip: lm[HAND.INDEX_TIP], speed: 0, t: 0,
    span: aspectDist(lm[HAND.WRIST], lm[HAND.MIDDLE_MCP], CAM.stageW, CAM.stageH), ...extra,
  }
}

test('real hands: a pinch and a three-finger pen hold write; an open or pointing hand does not', () => {
  for (const [name, points, want] of [['pinch', OK_SIGN, true], ['three fingers', TRIPOD, true], ['pinch beside a hand', BESIDE_PINCH, true], ['open', BESIDE_OPEN, false], ['pointing', POINT, false]]) {
    const h = real(points)
    assert.equal(new PenGrip().step(h, { ...CAM, now: 0 }), want, `${name}: ${penGap(h, CAM.stageW, CAM.stageH)}`)
  }
})

test('the hand that pinches writes, wherever it is in the list, and keeps the pen', () => {
  const open = real(BESIDE_OPEN, { side: 'left' })
  const pinch = real(BESIDE_PINCH, { side: 'right' })
  for (const hands of [[open, pinch], [pinch, open]]) {
    const w = new WritingHand()
    w.pick([open], { ...CAM, now: 0 }, { pinch: true })
    assert.equal(w.pick(hands, { ...CAM, now: 33 }, { pinch: true }), pinch)
    assert.equal(w.pick(hands, { ...CAM, now: 66 }, { pinch: true, held: true }), pinch)
    assert.equal(w.pick([open], { ...CAM, now: 99 }, { pinch: true, held: true }), null, 'out of sight: the other hand does not take the pen')
    assert.equal(w.pick(hands, { ...CAM, now: 132 }, { pinch: true, held: true }), pinch)
    assert.equal(w.pick([open], { ...CAM, now: 200 + PEN.lostMs }, { pinch: true }), open, 'gone for good')
  }
})

test('one hand the tracker names twice is one hand: the fresher reading', () => {
  const old = real(TWIN_OLD, { side: 'left', t: 100 })
  const fresh = real(TWIN_NEW, { side: 'right', t: 133 })
  assert.equal(new WritingHand().pick([old, fresh], { ...CAM, now: 133 }, { pinch: true }), fresh)
})

test('a resting fist gives the pen up to the hand that is writing', () => {
  const fist = real(TRIPOD, { side: 'left' })
  const writes = real(BESIDE_PINCH, { side: 'right', speed: 0.4 })
  const w = new WritingHand()
  assert.equal(w.pick([fist], { ...CAM, now: 0 }, { pinch: true }), fist)
  assert.equal(w.pick([fist, writes], { ...CAM, now: 33 }, { pinch: true, held: true }), fist)
  assert.equal(w.pick([fist, writes], { ...CAM, now: 40 + PEN.swapMs }, { pinch: true, held: true }), writes)
})

test('a hand on the line takes over from a resting one, even when it writes very slowly', () => {
  const rests = real(BESIDE_OPEN, { side: 'left', speed: 0.02 })
  const writes = real(POINT, { side: 'right', speed: 0.05 })
  const line = { at: { x: writes.tip.x + 0.02, y: writes.tip.y }, within: 0.12 }
  assert.ok(aspectDist(rests.tip, line.at, CAM.stageW, CAM.stageH) > line.within)
  const w = new WritingHand()
  assert.equal(w.pick([rests], { ...CAM, now: 0 }, line), rests)
  assert.equal(w.pick([rests, writes], { ...CAM, now: 33 }, line), rests)
  assert.equal(w.pick([rests, writes], { ...CAM, now: 40 + PEN.swapMs }, line), writes)
  assert.equal(w.pick([rests, writes], { ...CAM, now: 80 + PEN.swapMs }, line), writes, 'and keeps it')
})

test('one finger takes over after about four seconds without a pinch, not while the pinch works', () => {
  const run = (down, ms, help = new PenHelp()) => {
    for (let t = 0; t < ms; t += 50) if (help.step({ down, inView: true, dtMs: 50 })) return t + 50
    return null
  }
  assert.equal(run(false, 6000), 4000)
  const worked = new PenHelp()
  assert.equal(run(true, 1000, worked), null)
  assert.equal(run(false, 11000, worked), null, 'a rest between lines')
  const away = new PenHelp()
  for (let t = 0; t < 9000; t += 50) assert.equal(away.step({ down: false, inView: false, dtMs: 50 }), false)
})
