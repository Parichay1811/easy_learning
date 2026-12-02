// PUP-001: the puppy grows only from skills mastered, and never shrinks.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { reached, merge, shape, CHAPTERS } = require('../services/learning/puppy')
const cfg = require('../config/learning')

let n = 0
const skill = (subject, modules, { mastered = true } = {}) => ({
  skill: `k${n++}`, subject, modules,
  mastery: mastered ? 0.95 : 0.4, box: mastered ? 3 : 0, rightItems: ['a', 'b'], topStage: 2, stageAvail: 2,
})

test('a new learner has a tiny pup with no powers and no chapters', () => {
  const r = reached([])
  assert.equal(r.stage, 0)
  assert.deepEqual(r.powers, { listen: 0, read: 0, write: 0, speak: 0 })
  assert.deepEqual(r.open, [])
})

test('skills still being learned earn nothing', () => {
  const r = reached([skill('english', ['read'], { mastered: false })])
  assert.equal(r.mastered, 0)
  assert.equal(r.stage, 0)
})

test('the first mastered skill grows the puppy and opens its first chapter', () => {
  const r = reached([skill('english', ['read'])])
  assert.equal(r.stage, 1)
  assert.equal(r.powers.read, 1)
  assert.deepEqual(r.open, ['english-read-1'])
})

test('stages need both more skills and more skill areas', () => {
  const four = [skill('maths', ['listen']), skill('maths', ['listen']), skill('maths', ['listen']), skill('maths', ['listen'])]
  assert.equal(reached(four).stage, 1, 'four skills in one area: still Curious pup')
  four[3] = skill('maths', ['write'])
  assert.equal(reached(four).stage, 2, 'four skills in two areas: Brave explorer')
})

test('the hero dog needs every skill area in one world', () => {
  const spread = Array.from({ length: 20 }, (_, i) => skill('english', [cfg.MODULES[i % 4]]))
  assert.equal(reached(spread).stage, 4, 'twenty skills, all four areas in English: Hero dog')
  // Twenty skills over all four areas, but no world has all four: Clever companion.
  const split = Array.from({ length: 20 }, (_, i) => (i < 10 ? skill('english', [['listen', 'read'][i % 2]]) : skill('maths', [['write', 'speak'][i % 2]])))
  const r = reached(split)
  assert.equal(r.areas, 4)
  assert.equal(r.wholeWorld, false)
  assert.equal(r.stage, 3)
  const oneArea = Array.from({ length: 20 }, () => skill('english', ['read']))
  assert.ok(reached(oneArea).stage < 3, 'one area only never passes Curious pup')
})

test('chapters open in order with more skills in that world and area', () => {
  const two = [skill('science', ['speak']), skill('science', ['speak'])]
  assert.deepEqual(reached(two).open.sort(), ['science-speak-1', 'science-speak-2'])
  const four = [...two, skill('science', ['speak']), skill('science', ['speak'])]
  assert.ok(reached(four).open.includes('science-speak-3'))
})

test('nothing reached is ever taken away: merge keeps the highest of everything', () => {
  const before = { stage: 3, powers: { listen: 2, read: 1, write: 0, speak: 0 }, opened: ['english-read-1'] }
  const after = merge(before, reached([]))
  assert.equal(after.stage, 3)
  assert.equal(after.powers.listen, 2)
  assert.deepEqual(after.opened, ['english-read-1'])
})

test('the growth moment shows once, from the stage last watched', () => {
  const r = reached([])
  const s = shape({ stage: 2, seenStage: 0, powers: {}, opened: [], seen: [] }, r)
  assert.deepEqual(s.grew, { from: 's1', to: 's3' })
  assert.equal(shape({ stage: 2, seenStage: 2, powers: {}, opened: [], seen: [] }, r).grew, null)
})

test('there are 36 chapters: 3 worlds x 4 skill areas x 3', () => {
  assert.equal(CHAPTERS.length, 36)
  assert.equal(new Set(CHAPTERS.map((c) => c.id)).size, 36)
})

test('the puppy rules never read time: no dates, days in a row or minutes', () => {
  const src = fs.readFileSync(path.join(__dirname, '../services/learning/puppy.js'), 'utf8').replace(/^\s*\/\/.*$/gm, '')
  for (const bad of [/new Date/, /Date\.now/, /lastAt|lastCorrectAt|masteredAt|lastActiveAt|createdAt|updatedAt/, /minute|streak|daysInARow|\bdays?\b/i]) {
    assert.ok(!bad.test(src), `puppy.js must not use ${bad}`)
  }
  const conf = JSON.stringify(cfg.puppy)
  assert.ok(!/day|minute|streak|time/i.test(conf), 'config.puppy must not mention time')
})
