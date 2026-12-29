// node --test client/src/ar/engines/recallHelp.test.mjs
//
// What's Missing?: "it's directly pointing to the right answer".
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RecallHelp, RECALL_WAIT_MS } from './recallHelp.js'

test('nothing is given away at the start', () => {
  for (const hasScene of [true, false]) {
    const h = new RecallHelp({ hasScene })
    h.start(1000)
    assert.equal(h.tick(1000 + RECALL_WAIT_MS - 1), false)
    assert.deepEqual([h.given, h.sceneOpen, h.mayShowAnswer], [false, false, false])
  }
})

test('a wrong try opens the bag first; the answer may be shown only after that', () => {
  const h = new RecallHelp({ hasScene: true })
  h.start(0)
  h.wrongTry(500)
  assert.deepEqual([h.given, h.sceneOpen, h.mayShowAnswer], [true, true, false])
  assert.equal(h.tick(500 + RECALL_WAIT_MS), true)
  assert.equal(h.mayShowAnswer, true)
  assert.equal(h.tick(500 + 5 * RECALL_WAIT_MS), false, 'no more steps')
})

test('without a scene the first step is the usual prompt', () => {
  const h = new RecallHelp()
  h.start(0)
  assert.equal(h.tick(RECALL_WAIT_MS), true)
  assert.equal(h.mayShowAnswer, true)
})
