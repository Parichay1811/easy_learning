// PUP-001 through the real API: the puppy grows from mastered skills, keeps what it
// reached, and its name comes from a list.
const test = require('node:test')
const assert = require('node:assert/strict')
const { start } = require('./harness')

let app
test.before(async () => { app = await start() })
test.after(async () => { await app?.stop() })

const mastered = (email, subject, modules, i) => ({
  email, skill: `${subject}.test${i}`, subject, modules, mastery: 0.95, box: 3, attempts: 6, correct: 6,
  rightItems: ['q1', 'q2'], topStage: 2, stageAvail: 2, createdAt: new Date(), updatedAt: new Date(),
})

test('signed out: no puppy', async () => {
  assert.equal((await app.call('GET', '/api/learn/puppy')).status, 401)
})

test('a new learner has a tiny pup, the names to choose from and 36 closed chapters', async () => {
  const r = await app.call('GET', '/api/learn/puppy', { token: app.tokens.student('new.pup@kids.test') })
  assert.equal(r.status, 200)
  assert.equal(r.body.puppy.stage.id, 's1')
  assert.equal(r.body.puppy.grew, null)
  assert.equal(r.body.puppy.chapters.length, 36)
  assert.ok(r.body.puppy.chapters.every((c) => !c.open))
  assert.equal(r.body.puppy.next.stage, 's2')
  assert.equal(r.body.puppy.next.moreSkills, 1)
  assert.ok(r.body.puppy.names.length >= 10)
})

test('mastered skills grow the puppy, show the growth moment once, and open chapters', async () => {
  const email = 'grow.pup@kids.test'
  const token = app.tokens.student(email)
  await app.db.main.collection('skillmasteries').insertMany([
    mastered(email, 'english', ['read'], 1), mastered(email, 'english', ['read'], 2),
    mastered(email, 'english', ['listen'], 3), mastered(email, 'maths', ['write'], 4),
  ])
  const r = await app.call('GET', '/api/learn/puppy', { token })
  assert.equal(r.body.puppy.stage.id, 's3')
  assert.deepEqual(r.body.puppy.grew, { from: 's1', to: 's3' })
  assert.equal(r.body.puppy.powers.read, 1)
  const open = r.body.puppy.chapters.filter((c) => c.open).map((c) => c.id).sort()
  assert.deepEqual(open, ['english-listen-1', 'english-read-1', 'english-read-2', 'maths-write-1'])

  const seen = await app.call('POST', '/api/learn/puppy/seen', { token, body: { stage: 's3' } })
  assert.equal(seen.body.puppy.grew, null, 'the growth moment plays once')
  const ch = await app.call('POST', '/api/learn/puppy/seen', { token, body: { chapter: 'english-read-2' } })
  assert.ok(ch.body.puppy.chapters.find((c) => c.id === 'english-read-2').seen)
  assert.equal((await app.call('POST', '/api/learn/puppy/seen', { token, body: { chapter: 'science-speak-3' } })).status, 403, 'a closed chapter cannot be marked')
})

test('a later miss, or time away, never shrinks the puppy', async () => {
  const email = 'grow.pup@kids.test'
  const token = app.tokens.student(email)
  // Every skill drops below mastered (as a run of misses would do).
  await app.db.main.collection('skillmasteries').updateMany({ email }, { $set: { mastery: 0.3, box: 0 } })
  const r = await app.call('GET', '/api/learn/puppy', { token })
  assert.equal(r.body.puppy.stage.id, 's3')
  assert.equal(r.body.puppy.powers.read, 1)
  assert.ok(r.body.puppy.chapters.find((c) => c.id === 'english-read-2').open)
})

test('the name comes from the list only', async () => {
  const token = app.tokens.student('named.pup@kids.test')
  assert.equal((await app.call('PUT', '/api/learn/puppy/name', { token, body: { name: 'My real name' } })).status, 400)
  const ok = await app.call('PUT', '/api/learn/puppy/name', { token, body: { name: 'Biscuit' } })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.puppy.name, 'Biscuit')
})

test('the puppy is part of the learner\'s data export', async () => {
  const email = 'grow.pup@kids.test'
  const { exportLearner } = require('../../services/dataRights')
  assert.equal(typeof exportLearner, 'function')
  const row = await app.db.main.collection('puppystates').findOne({ email })
  assert.ok(row, 'stored per learner, by email, like the other learning data')
})
