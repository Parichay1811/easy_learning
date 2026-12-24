// node --test client/src/ar/core/pen.test.mjs
//
// Pinch & Write: "not able to recognize the gesture". Made-up hands, in palms
// (1 = wrist to the middle knuckle), as the tracker reports them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PenGrip, penGap, PEN } from './pen.js'
import { HAND } from './landmarks.js'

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
