// node --test client/src/ar/core/pathTracer.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PathTracer } from './pathTracer.js'

const CTX = { dt: 0.033, now: 1, stageW: 960, stageH: 720 }
/** A straight stroke down the middle, as many points as the letter "l" has. */
const line = (n = 30, from = 0.3, to = 0.7) => Array.from({ length: n }, (_, i) => ({ x: 0.5, y: from + ((to - from) * i) / (n - 1) }))
const at = (y) => ({ x: 0.5, y })

test('a touch near the end of a short stroke does not fill it', () => {
  const t = new PathTracer(line(), { tolerance: 0.11 })
  for (let k = 0; k < 60; k++) assert.equal(t.step(at(0.69), CTX).justFinished, false)
  assert.equal(t.coverage, 0)
})

test('a fast sweep along the stroke still counts: three frames, start to end', () => {
  for (const [n, tolerance] of [[30, 0.11], [30, 0.048], [90, 0.075]]) {
    const t = new PathTracer(line(n), { tolerance })
    t.step(at(0.3), CTX)
    t.step(at(0.5), CTX)
    assert.equal(t.step(at(0.7), CTX).justFinished, true, `${n} points at ${tolerance}: ${t.coverage}`)
  }
})

test('lifting at the start and coming down at the end is not a sweep', () => {
  const t = new PathTracer(line(), { tolerance: 0.075 })
  t.step(at(0.3), CTX)
  t.step(null, CTX)
  t.step(at(0.7), CTX)
  assert.ok(t.coverage < 0.5, String(t.coverage))
})

test('a slow trace covers the stroke and finishes once', () => {
  const t = new PathTracer(line(), { tolerance: 0.06 })
  let done = 0
  for (let k = 0; k <= 80; k++) if (t.step(at(0.3 + (0.4 * k) / 80), CTX).justFinished) done++
  assert.equal(done, 1)
  assert.equal(t.coverage, 1)
})
