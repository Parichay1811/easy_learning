// LOOP-007: the pure rules of teaching the puppy (services/learning/teach.js).
const test = require('node:test')
const assert = require('node:assert/strict')
const { buildLesson, judge, sameIdea, explainedWrongs } = require('../services/learning/teach')

const q = (id, di, extra = {}) => ({
  id, interaction: 'tap_mcq', options: ['2', '3', '4'], correct_answer: '3', prompt: `${id}?`, distractor_insight: di, ...extra,
})
const list = (...qs) => qs.map((x) => ({ q: x, module: 'read' }))

test('two reasons that say the same thing count as one', () => {
  assert.ok(sameIdea('off-by-one addition error', 'off-by-one addition error, other direction'))
  assert.ok(sameIdea('Read partly', 'read partly'))
  assert.ok(!sameIdea('undershot the count', 'overshot the count'))
  assert.ok(!sameIdea('digits reversed', 'only one digit read'))
})

test('only wrong options with an insight can be the puppy\'s mistake', () => {
  const w = explainedWrongs(q('a', { 4: 'counted one twice', 3: 'not a wrong answer', 9: 'not an option' }))
  assert.deepEqual(w, [{ index: 2, option: '4', insight: 'counted one twice' }])
})

test('a lesson: three items, some wrong (never all), each wrong one with its true reason among the choices', () => {
  const items = buildLesson(list(
    q('a', { 2: 'skipped one', 4: 'counted one twice' }),
    q('b', { 2: 'skipped one', 4: 'counted one twice' }),
    q('c', {}),
  ), 'seed')
  assert.equal(items.length, 3)
  const wrong = items.filter((i) => !i.right)
  assert.equal(wrong.length, 2)
  for (const i of wrong) {
    assert.ok(['a', 'b'].includes(i.q))
    assert.ok(i.reasons.includes(i.reason))
    assert.ok(i.reasons.length >= 2)
  }
  assert.deepEqual(items.filter((i) => i.right).map((i) => [i.q, i.puppyAnswer]), [['c', '3']])
  assert.deepEqual(buildLesson(list(q('a', { 2: 'skipped one', 4: 'counted one twice' }), q('b', {}), q('c', {})), 'seed').filter((i) => !i.right).length, 1)
})

test('a guess is the puppy\'s mistake only when nothing better is there', () => {
  for (const seed of ['1', '2', '3', '4', '5']) {
    const items = buildLesson(list(q('a', { 2: 'a random guess', 4: 'counted one twice' }), q('b', {}), q('c', {})), seed)
    assert.equal(items.find((i) => !i.right).reason, 'counted one twice')
  }
})

test('no lesson without enough questions or an explained wrong answer', () => {
  assert.equal(buildLesson(list(q('a', { 2: 'skipped one', 4: 'counted one twice' }), q('b', {})), 's'), null)
  assert.equal(buildLesson(list(q('a', {}), q('b', {}), q('c', {})), 's'), null)
  // spoken or typed questions are not for the puppy
  assert.equal(buildLesson(list(q('a', { 2: 'skipped one', 4: 'counted one twice' }, { interaction: 'mic_record' }), q('b', {}), q('c', {})), 's'), null)
})

test('judge: a wrong answer needs "wrong" and its true reason; a right one needs "right"', () => {
  const truths = [{ q: 'a', right: true, reason: null }, { q: 'b', right: false, reason: 'skipped one' }]
  assert.equal(judge(truths, [{ mark: 'right' }, { mark: 'wrong', reason: 'Skipped one ' }]).allRight, true)
  assert.equal(judge(truths, [{ mark: 'right' }, { mark: 'wrong', reason: 'counted one twice' }]).allRight, false)
  assert.equal(judge(truths, [{ mark: 'wrong' }, { mark: 'wrong', reason: 'skipped one' }]).allRight, false)
  assert.equal(judge(truths, [{ mark: 'right' }, { mark: 'right' }]).allRight, false)
})

test('reasons in the reader\'s language: the language, else English, else the bank\'s note', () => {
  const { reasonIn, keyOf } = require('../services/learning/reasons')
  const source = require('../data/teach-reasons/source.json')
  for (const [k, note] of Object.entries(source)) assert.equal(keyOf(note), k)
  const note = 'not a note in the bank'
  assert.equal(reasonIn(`  ${note} `, 'de'), note)
  assert.equal(reasonIn(null, 'de'), null)
  assert.equal(reasonIn(note, '../../etc'), note)
})

test('judge: the true reason counts in the reader\'s language or as the bank\'s note', () => {
  const truth = { q: 'a', right: false, reason: 'Das zählt nicht', note: 'does not count', correct: 0 }
  assert.equal(judge([truth], [{ mark: 'wrong', reason: 'Das zählt nicht' }]).allRight, true)
  assert.equal(judge([truth], [{ mark: 'wrong', reason: 'does not count' }]).allRight, true)
  assert.equal(judge([truth], [{ mark: 'wrong', reason: 'something else' }]).allRight, false)
})

test('every language has a child-friendly wording for every teaching reason', () => {
  const fs = require('fs')
  const path = require('path')
  const dir = path.join(__dirname, '..', 'data', 'teach-reasons')
  const keys = Object.keys(require('../data/teach-reasons/source.json')).sort()
  const quoted = (s) => (s.match(/\{\{\w+\}\}/g) || []).sort()
  for (const lang of 'en de es fr id it ja ko nl pt ru tr vi zh'.split(' ')) {
    const words = JSON.parse(fs.readFileSync(path.join(dir, `${lang}.json`), 'utf8'))
    assert.deepEqual(Object.keys(words).sort(), keys, `${lang}: not the same reasons`)
    for (const [k, w] of Object.entries(words)) {
      assert.ok(typeof w === 'string' && w.trim() && w.length <= 110, `${lang} ${k}: ${w}`)
      assert.deepEqual(quoted(w), [], `${lang} ${k}: a placeholder in a reason`)
    }
  }
  const { reasonIn } = require('../services/learning/reasons')
  const [k, note] = Object.entries(require('../data/teach-reasons/source.json'))[0]
  const de = JSON.parse(fs.readFileSync(path.join(dir, 'de.json'), 'utf8'))
  const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'))
  assert.equal(reasonIn(note, 'de'), de[k])
  assert.equal(reasonIn(note, 'de-AT'), de[k])
  assert.equal(reasonIn(note, 'xx'), en[k])
})
