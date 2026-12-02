// LOOP-001: one progression model. GET /api/learn/player gives every screen the same
// names and numbers; the player level comes from learning only, and no learner's level
// falls when it replaces the earlier XP count.
const test = require('node:test')
const assert = require('node:assert/strict')
const { start } = require('./harness')
const { learningXp, levelOf } = require('../../services/learning/player')

let app
test.before(async () => { app = await start() })
test.after(async () => { await app?.stop() })

const skill = (email, subject, extra = {}) => ({
  email, skill: `${subject}.k${Math.random().toString(36).slice(2, 8)}`, subject, modules: ['read'],
  mastery: 0.4, box: 0, attempts: 4, correct: 2, independent: 1, createdAt: new Date(), updatedAt: new Date(), ...extra,
})

test('learning XP: more for right first time, a bonus for mastery, nothing for minutes', () => {
  const r = learningXp([{ correct: 3, independent: 2, mastery: 0.4, box: 0 }])
  assert.equal(r.xp, 2 * 10 + 1 * 5)
  const m = learningXp([{ correct: 3, independent: 3, mastery: 0.95, box: 3, rightItems: ['a', 'b'], topStage: 2, stageAvail: 2 }])
  assert.equal(m.mastered, 1)
  assert.equal(m.xp, 30 + 50)
  assert.equal(learningXp([], { discoveries: 2, reviewsRight: 4 }).xp, 2 * 10 + 4 * 5)
  assert.deepEqual(levelOf(250), { level: 3, xpIntoLevel: 50, xpPerLevel: 100 })
})

test('a new learner: level 1 and the three worlds with the same names', async () => {
  const r = await app.call('GET', '/api/learn/player', { token: app.tokens.student('new.player@kids.test') })
  assert.equal(r.status, 200)
  assert.equal(r.body.player.level, 1)
  assert.equal(r.body.player.xp, 0)
  assert.deepEqual(Object.keys(r.body.worlds).sort(), ['english', 'maths', 'science'])
  for (const w of Object.values(r.body.worlds)) {
    assert.ok(Number.isInteger(w.worldLevel))
    assert.ok(Number.isInteger(w.zone))
    assert.deepEqual(Object.keys(w.areaStars).sort(), ['listen', 'read', 'speak', 'write'])
  }
  assert.equal(r.body.puppy.stage, 's1')
})

test('nobody loses a level: the earlier XP is kept and the higher one counts', async () => {
  const email = 'old.player@kids.test'
  const token = app.tokens.student(email)
  await app.db.main.collection('studentactivities').insertOne({ email, date: new Date(), totalXP: 950, totalMinutes: 300, totalSessions: 40, sessions: [{ module: 'read', subject: 'english', score: 90, xpEarned: 950 }] })
  await app.db.main.collection('skillmasteries').insertOne(skill(email, 'english'))
  const r = await app.call('GET', '/api/learn/player', { token })
  assert.equal(r.body.player.level, 10, 'the same level as the earlier count (950 XP)')
  assert.equal(r.body.player.kept, true)
  assert.equal(r.body.worlds.english.areaStars.read, 3)
  // Even if the earlier records change later, the kept XP stays.
  await app.db.main.collection('studentactivities').deleteMany({ email })
  const again = await app.call('GET', '/api/learn/player', { token })
  assert.equal(again.body.player.level, 10)
})

test('once learning XP passes the kept XP, learning counts', async () => {
  const email = 'growing.player@kids.test'
  const token = app.tokens.student(email)
  await app.db.main.collection('studentactivities').insertOne({ email, date: new Date(), totalXP: 30, sessions: [] })
  await app.db.main.collection('skillmasteries').insertMany(Array.from({ length: 3 }, () => skill(email, 'maths', { correct: 10, independent: 10, mastery: 0.95, box: 3, rightItems: ['a', 'b'], topStage: 2, stageAvail: 2 })))
  const r = await app.call('GET', '/api/learn/player', { token })
  assert.equal(r.body.player.kept, false)
  assert.equal(r.body.player.xp, 3 * 100 + 3 * 50)
  assert.equal(r.body.player.level, 5)
  assert.equal(r.body.mastered, 3)
  assert.equal(r.body.worlds.maths.mastered, 3)
})

test('trophies are growth badges; badges are the lesson badges', async () => {
  const email = 'badges.player@kids.test'
  await app.db.main.collection('studentachievements').insertMany([
    { email, achievementId: 'growth_three_mastered', earnedAt: new Date() },
    { email, achievementId: 'first_step', earnedAt: new Date() },
  ])
  const r = await app.call('GET', '/api/learn/player', { token: app.tokens.student(email) })
  assert.deepEqual(r.body.trophies, ['growth_three_mastered'])
  assert.deepEqual(r.body.badges, ['first_step'])
})

test('area stars from the dashboard and from the player agree', async () => {
  const email = 'old.player@kids.test'
  const token = app.tokens.student(email)
  await app.db.main.collection('studentactivities').insertOne({ email, date: new Date(), totalXP: 0, sessions: [{ module: 'write', subject: 'science', score: 70 }] })
  const stars = await app.call('GET', '/api/dashboard/module-stars', { token })
  const player = await app.call('GET', '/api/learn/player', { token })
  assert.equal(stars.body.data.write_science, 2)
  assert.equal(player.body.worlds.science.areaStars.write, 2)
})
