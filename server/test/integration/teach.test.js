// LOOP-007 "Teach the puppy" end to end (services/learning/teach.js): only mastered skills
// are offered; the puppy's wrong answers come from the content's distractor insights; a
// mistake marking the puppy changes nothing; all marks right is review evidence and counts
// the skill as taught; three different skills make the puppy a little teacher.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { start } = require('./harness')

let app
const oid = () => new mongoose.Types.ObjectId()
const DAY = 86400000

const INSIGHT = { 4: 'counted one apple twice', 2: 'skipped one apple' }
const q = (id, skill, extra = {}) => ({
  _id: oid(), id, subject: 'Math', module: 'Read', interaction: 'tap_mcq', level: 1, status: 'approved', uploadBatchId: null,
  instruction: 'How many apples?', prompt: `🍎🍎🍎 (${id})`, options: ['2', '3', '4'], correct_answer: '3', accepted_answers: ['3'],
  distractor_insight: INSIGHT, skill, cognition: { bloom: 'understand' },
  translations: { de: { instruction: 'Wie viele Äpfel?', prompt: `🍎🍎🍎 (${id})`, options: ['2', '3', '4'] } },
  ...extra,
})
// A mastered skill row (mastery.isMastered: high mastery, box >= 2, right on two questions).
const row = (email, skill, extra = {}) => ({
  email, skill, subject: 'maths', name: skill, mastery: 0.95, attempts: 12, correct: 11, box: 3, due: new Date(Date.now() + 5 * DAY),
  rightItems: ['a', 'b'], topStage: 2, stageAvail: 2, modules: ['read'], ...extra,
})

test.before(async () => {
  app = await start()
  const { main } = app.db
  const many = (prefix, skill, n, extra) => Array.from({ length: n }, (_, i) => q(`${prefix}-${i}`, skill, extra))
  await main.collection('readmaths').insertMany([
    ...many('T-ADD', 'maths.t-add', 4),
    ...many('T-CNT', 'maths.t-count', 3),
    ...many('T-SUB', 'maths.t-sub', 3),
    ...many('T-MORE', 'maths.t-more', 3),
    ...many('T-LRN', 'maths.t-learning', 3),
    // mastered, but no wrong answer is explained in its content: nothing for the puppy to get wrong
    ...many('T-PLAIN', 'maths.t-plain', 3, { distractor_insight: {} }),
  ])
  const sm = main.collection('skillmasteries')
  for (const who of ['tone@kids.test', 'ttwo@kids.test']) {
    await sm.insertMany([
      row(who, 'maths.t-add'),
      // a review that has come due
      row(who, 'maths.t-count', { due: new Date(Date.now() - DAY) }),
      row(who, 'maths.t-sub'),
      row(who, 'maths.t-more'),
      row(who, 'maths.t-plain'),
      row(who, 'maths.t-learning', { mastery: 0.5, box: 1 }),
    ])
  }
})
test.after(async () => { await app?.stop() })

const S = (email) => app.tokens.student(email, email.split('@')[0])
const offers = async (email, lang = '') => {
  const r = await app.call('GET', `/api/learn/teach${lang ? `?lang=${lang}` : ''}`, { token: S(email) })
  assert.equal(r.status, 200, JSON.stringify(r.body))
  return r.body
}
// The marks a careful teacher gives: right answers right, wrong ones wrong with the true reason.
const goodMarks = (items) => items.map((i) => ({ q: i.q, module: i.module, answer: i.answer, mark: i.right ? 'right' : 'wrong', reason: i.right ? undefined : i.reason }))
const send = (email, skill, items) => app.call('POST', `/api/learn/teach/${skill}`, { token: S(email), body: { items } })
const skillRow = (email, skill) => app.db.main.collection('skillmasteries').findOne({ email, skill })

test('teaching needs a signed-in learner and well-formed marks', async () => {
  assert.equal((await app.call('GET', '/api/learn/teach')).status, 401)
  assert.equal((await app.call('POST', '/api/learn/teach/maths.t-add', { body: { items: [] } })).status, 401)
  const tok = S('tone@kids.test')
  for (const body of [{}, { items: [] }, { items: [{ q: 'x', module: 'read', answer: 0, mark: 'maybe' }, {}, {}] }]) {
    assert.equal((await app.call('POST', '/api/learn/teach/maths.t-add', { token: tok, body })).status, 400, JSON.stringify(body))
  }
  assert.equal((await app.call('GET', '/api/learn/teach?lang=german!', { token: tok })).status, 400)
})

test('only mastered skills with explained wrong answers are offered, three items each', async () => {
  const o = await offers('tone@kids.test')
  const ids = o.skills.map((s) => s.skill).sort()
  assert.deepEqual(ids, ['maths.t-add', 'maths.t-count', 'maths.t-more', 'maths.t-sub'])
  assert.ok(!ids.includes('maths.t-learning'), 'a skill still being learned is not offered')
  assert.ok(!ids.includes('maths.t-plain'), 'no distractor insight: nothing for the puppy to get wrong')
  assert.equal(o.mastered, 5)
  assert.deepEqual(o.taught, { count: 0, need: 3, helper: false })
  for (const s of o.skills) {
    assert.equal(s.items.length, 3)
    assert.equal(new Set(s.items.map((i) => i.q)).size, 3, 'three different questions')
    const wrong = s.items.filter((i) => !i.right)
    assert.ok(wrong.length >= 1 && wrong.length < 3, 'the puppy gets some wrong, never all')
    for (const i of wrong) {
      // The wrong answer is a distractor from the content, and its reason is that distractor's insight.
      assert.ok(i.puppyAnswer in INSIGHT, `puppy answer ${i.puppyAnswer} is an explained distractor`)
      assert.equal(i.reason, INSIGHT[i.puppyAnswer])
      assert.ok(i.reasons.includes(i.reason) && i.reasons.length >= 2 && i.reasons.length <= 3, JSON.stringify(i.reasons))
    }
    for (const i of s.items.filter((x) => x.right)) {
      assert.equal(i.puppyAnswer, '3')
      assert.ok(i.reasons.length >= 1, 'a right answer has reasons too, so it cannot be told apart by having none')
    }
  }
  // The same lesson on a reload (nothing taught in between).
  assert.deepEqual((await offers('tone@kids.test')).skills, o.skills)
  // In German the words come from the translation.
  const de = await offers('tone@kids.test', 'de')
  assert.equal(de.skills[0].items[0].instruction, 'Wie viele Äpfel?')
})

test('a mistake marking the puppy changes nothing', async () => {
  const email = 'tone@kids.test'
  const s = (await offers(email)).skills.find((x) => x.skill === 'maths.t-count')
  const before = await skillRow(email, 'maths.t-count')
  const profileBefore = await app.db.main.collection('learnerprofiles').findOne({ email })
  const wrongItem = s.items.find((i) => !i.right)
  const reasonOther = wrongItem.reasons.find((r) => r !== wrongItem.reason)
  for (const marks of [
    // a wrong answer marked right
    goodMarks(s.items).map((m) => (m.q === wrongItem.q ? { ...m, mark: 'right', reason: undefined } : m)),
    // marked wrong, but with a reason that is not the one
    goodMarks(s.items).map((m) => (m.q === wrongItem.q ? { ...m, reason: reasonOther } : m)),
    // a right answer marked wrong
    goodMarks(s.items).map((m, k) => (s.items[k].right ? { ...m, mark: 'wrong', reason: 'counted one apple twice' } : m)),
  ]) {
    const r = await send(email, 'maths.t-count', marks)
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.equal(r.body.allRight, false)
    assert.equal(r.body.reviewed, false)
    assert.equal(r.body.taught.count, 0)
    assert.ok(r.body.results.some((x) => !x.ok))
  }
  const after = await skillRow(email, 'maths.t-count')
  for (const k of ['mastery', 'box', 'attempts', 'correct', 'streak', 'missesSinceSuccess']) assert.deepEqual(after[k], before[k], k)
  assert.equal(after.due.getTime(), before.due.getTime(), 'the due review stays due')
  assert.deepEqual(await app.db.main.collection('learnerprofiles').findOne({ email }), profileBefore, 'the profile is untouched')
  const pup = await app.db.main.collection('puppystates').findOne({ email })
  assert.ok(!pup || !(pup.taught || []).length, 'nothing taught')
})

test('the server checks the marks against the content, not the client', async () => {
  const email = 'tone@kids.test'
  const s = (await offers(email)).skills.find((x) => x.skill === 'maths.t-add')
  // Claiming the puppy said the right answer (index 1, "3") and marking it wrong is still a wrong mark.
  const marks = goodMarks(s.items).map((m) => ({ ...m, answer: 1, mark: 'wrong', reason: 'counted one apple twice' }))
  const r = await send(email, 'maths.t-add', marks)
  assert.equal(r.body.allRight, false)
  // A question from another skill, or one that does not exist, is not in the lesson.
  const other = goodMarks(s.items)
  other[0] = { ...other[0], q: 'T-SUB-0' }
  assert.equal((await send(email, 'maths.t-add', other)).body.code, 'NOT_IN_LESSON')
  other[0] = { ...other[0], q: 'NOPE-1' }
  assert.equal((await send(email, 'maths.t-add', other)).status, 400)
  // A skill that is not mastered cannot be taught.
  const lrn = await send(email, 'maths.t-learning', goodMarks(s.items).map((m, k) => ({ ...m, q: `T-LRN-${k}` })))
  assert.deepEqual([lrn.status, lrn.body.code], [403, 'NOT_MASTERED'])
})

test('all marks right: a due review counts as remembered, mastery never moves', async () => {
  const email = 'ttwo@kids.test'
  const before = await skillRow(email, 'maths.t-count')
  const s = (await offers(email)).skills.find((x) => x.skill === 'maths.t-count')
  const r = await send(email, 'maths.t-count', goodMarks(s.items))
  assert.equal(r.status, 200, JSON.stringify(r.body))
  assert.equal(r.body.allRight, true)
  assert.equal(r.body.reviewed, true)
  assert.ok(r.body.results.every((x) => x.ok))
  assert.deepEqual(r.body.taught, { count: 1, need: 3, helper: false, newlyHelper: false })
  const after = await skillRow(email, 'maths.t-count')
  assert.equal(after.box, before.box + 1, 'up one Leitner box')
  assert.ok(after.due > new Date(), 'no longer due')
  for (const k of ['mastery', 'attempts', 'correct', 'streak']) assert.equal(after[k], before[k], k)
  const profile = await app.db.main.collection('learnerprofiles').findOne({ email })
  assert.deepEqual([profile.growth.reviews, profile.growth.reviewsRight], [1, 1])
  assert.deepEqual([profile.journal[0].rv, profile.journal[0].rvc, profile.journal[0].ind], [1, 1, 0])

  // Teaching it again: not due any more, so nothing moves (spacing is the point), and it still counts once.
  const again = (await offers(email)).skills.find((x) => x.skill === 'maths.t-count')
  const r2 = await send(email, 'maths.t-count', goodMarks(again.items))
  assert.deepEqual([r2.body.allRight, r2.body.reviewed, r2.body.taught.count], [true, false, 1])
  assert.equal((await skillRow(email, 'maths.t-count')).box, before.box + 1)
})

test('teaching three different skills is recorded and makes the puppy a little teacher', async () => {
  const email = 'ttwo@kids.test'
  const stageBefore = (await app.call('GET', '/api/learn/puppy', { token: S(email) })).body.puppy.stage
  const o = await offers(email)
  assert.equal(o.taught.count, 1)
  assert.equal(o.skills.find((x) => x.taught)?.skill, 'maths.t-count')
  assert.equal(o.skills[o.skills.length - 1].skill, 'maths.t-count', 'skills not taught yet come first')
  const r1 = await send(email, 'maths.t-add', goodMarks(o.skills.find((x) => x.skill === 'maths.t-add').items))
  assert.deepEqual([r1.body.taught.count, r1.body.taught.helper], [2, false])
  const r2 = await send(email, 'maths.t-sub', goodMarks(o.skills.find((x) => x.skill === 'maths.t-sub').items))
  assert.deepEqual(r2.body.taught, { count: 3, need: 3, helper: true, newlyHelper: true })
  const pup = await app.db.main.collection('puppystates').findOne({ email })
  assert.deepEqual([...pup.taught].sort(), ['maths.t-add', 'maths.t-count', 'maths.t-sub'])
  const view = (await app.call('GET', '/api/learn/puppy', { token: S(email) })).body.puppy
  assert.deepEqual(view.taught, { count: 3, need: 3, helper: true })
  assert.deepEqual(view.stage, stageBefore, 'teaching never changes the stage: growth comes from skills mastered')
  // The skill not taught yet comes first; the count stays.
  const next = await offers(email)
  assert.equal(next.taught.count, 3)
  assert.equal(next.skills[0].skill, 'maths.t-more')
})
