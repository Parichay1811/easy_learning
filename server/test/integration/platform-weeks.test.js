// Return and learning by week (OPS-008) end to end: a small history of learner days,
// profiles, skills, finished rounds and family quiet hours; the daily `platform.weeks`
// job; the console endpoint with every figure checked exactly; demo and staff accounts
// left out; managed learners (.invalid) kept; the staff roles that may read it; and the
// engine counting rounds started / finished and reviews right first time from real answers.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { start } = require('./harness')
const totp = require('../../utils/totp')

let app
let owner
const oid = () => new mongoose.Types.ObjectId()
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const weekOf = (iso) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10) }
const today = new Date().toISOString().slice(0, 10)
// A Monday 8 weeks back: every day 1, 7 and 30 of its new learners has passed.
const M0 = addDays(weekOf(today), -56)
const D = (n) => addDays(M0, n)
const W0 = M0
const W1 = D(7)

const ANA = 'ana@pupils.eu' // child; learns 3 days in W0 with a right first-try answer: a learning week
const BEN = 'ben@pupils.eu' // teen; 3 days in W0 but right only with help: not a learning week; family quiet hours 19-07
const CARA = 'cara@pupils.eu' // no age band; Berlin; a skill mastered just after midnight local, so in W1
const MANAGED = 'ml-1a2b@managed.learnigo.invalid' // a parent-made learner: a real child, counted
const GUS = 'gus@pupils.eu' // 2 minutes, no answer: not a learning day
const DEMO = 'dan@demo.test' // demo account: left out
const STAFF = 'eva@learnigo.com' // a Learnigo staff member trying the app: left out

const day = (email, date, extra = {}) => ({ email, date, tz: 'UTC', minutes: 0, sessions: 1, answered: 0, correct: 0, byHour: { 10: 1 }, byModuleSubject: {}, devices: {}, sources: {}, ...extra })

async function onboard(role) {
  const email = `${role}@learnigo.test`
  const c = await app.call('POST', '/api/superadmin/staff', { token: owner, body: { email, name: role, role } })
  assert.equal(c.status, 200, JSON.stringify(c.body))
  const first = await app.call('POST', '/api/superadmin/auth/login', { body: { email, password: c.body.temporaryPassword } })
  const setup = await app.call('POST', '/api/superadmin/auth/2fa/setup', { body: { setupToken: first.body.setupToken } })
  const enabled = await app.call('POST', '/api/superadmin/auth/2fa/enable', { body: { setupToken: first.body.setupToken, code: totp.totp(setup.body.secret), newPassword: `long-new-password-${role}` } })
  assert.equal(enabled.status, 200, JSON.stringify(enabled.body))
  return enabled.body.token
}

async function runJob() {
  const run = await app.call('POST', '/api/superadmin/ops/jobs/platform.weeks/run', { token: owner })
  assert.equal(run.status, 200, JSON.stringify(run.body))
  let r
  for (let i = 0; i < 100 && r?.status !== 'done' && r?.status !== 'failed'; i++) {
    await new Promise((ok) => setTimeout(ok, 100))
    r = (await app.call('GET', `/api/superadmin/ops/jobs/runs/${run.body.runId}`, { token: owner })).body.run
  }
  assert.equal(r.status, 'done', r.error)
  return r
}

const weeks = async (token = owner) => app.call('GET', '/api/superadmin/platform/weeks?weeks=52', { token })
const weekRow = (body, w) => body.weeks.find((x) => x.week === w)

test.before(async () => {
  app = await start({ env: { STAFF_LOGIN_IP_LIMIT: '500' } })
  owner = app.tokens.superadmin()
  const { main } = app.db
  const st = await app.call('POST', '/api/superadmin/staff', { token: owner, body: { email: STAFF, name: 'Eva', role: 'content' } })
  assert.equal(st.status, 200, JSON.stringify(st.body))

  await main.collection('learnerdays').insertMany([
    day(ANA, D(0), { answered: 5, minutes: 10, byHour: { 22: 3 }, roundsStarted: 2, roundsFinished: 1, reviewsDue: 3, reviewsFirstTry: 2 }),
    day(ANA, D(1), { answered: 4, minutes: 20 }),
    day(ANA, D(2), { answered: 2, minutes: 0 }), // a learning day, but no measured minutes
    day(ANA, D(7), { answered: 3, minutes: 5 }),
    day(ANA, D(30), { answered: 3, minutes: 5 }),
    day(BEN, D(1), { answered: 3, minutes: 30, byHour: { 20: 1 } }),
    day(BEN, D(3), { minutes: 40, byHour: { 15: 1 } }), // 3+ minutes and no answer: still a learning day
    day(BEN, D(5), { answered: 6, minutes: 50, byHour: { 15: 1 } }),
    day(CARA, D(2), { tz: 'Europe/Berlin', answered: 2, minutes: 8 }),
    day(CARA, D(3), { tz: 'Europe/Berlin', answered: 2, minutes: 12, roundsStarted: 1 }),
    ...[7, 8, 9].map((n) => day(CARA, D(n), { tz: 'Europe/Berlin', answered: 1, minutes: 4 })),
    day(MANAGED, D(4), { answered: 1, minutes: 6, byHour: { 6: 1 } }),
    day(GUS, D(1), { minutes: 2 }),
    ...[0, 1, 2].map((n) => day(DEMO, D(n), { answered: 5, minutes: 10, byHour: { 23: 1 }, roundsStarted: 5, reviewsDue: 4 })),
    day(STAFF, D(0), { answered: 5, minutes: 10, roundsStarted: 1 }),
  ])
  await main.collection('learnerprofiles').insertMany([
    { email: ANA, ageBand: 'child', journal: [{ w: W0, s: 'maths', top: 1, ind: 2, ast: 1, rv: 0, rvc: 0, disc: 0 }] },
    { email: BEN, ageBand: 'teen', journal: [{ w: W0, s: 'maths', top: null, ind: 0, ast: 3, rv: 0, rvc: 0, disc: 0 }] },
    { email: CARA, ageBand: null, journal: [] },
    { email: MANAGED, ageBand: 'child', journal: [] },
    { email: DEMO, ageBand: 'adult', journal: [{ w: W0, s: 'maths', top: 1, ind: 4, ast: 0, rv: 0, rvc: 0, disc: 0 }] },
  ])
  // 23:30 UTC on Sunday is already Monday in Berlin: the skill moved forward in W1, not W0.
  await main.collection('skillmasteries').insertOne({ email: CARA, skill: 'maths.count', subject: 'maths', mastery: 0.9, attempts: 8, box: 2, masteredAt: new Date(`${D(6)}T23:30:00Z`) })
  await main.collection('studentrounds').insertMany([
    { email: ANA, module: 'read', subject: 'maths', completedAt: new Date(`${D(0)}T10:00:00Z`) },
    { email: ANA, module: 'listen', subject: 'english', completedAt: new Date(`${D(1)}T10:00:00Z`) },
    { email: BEN, module: 'ar:trace', subject: 'general', completedAt: new Date(`${D(3)}T10:00:00Z`) },
    { email: DEMO, module: 'read', subject: 'maths', completedAt: new Date(`${D(0)}T10:00:00Z`) },
    { email: CARA, module: 'read', subject: 'maths', completedAt: new Date(`${D(6)}T23:30:00Z`) },
  ])
  const mum = oid(), stranger = oid()
  await main.collection('children').insertMany([
    { parentId: mum, name: 'Ben', age: 13, email: BEN, linkStatus: 'verified', healthyUse: { quietStart: '19:00', quietEnd: '07:00' } },
    // Not verified: its quiet hours (which would cover Ana's 10 o'clock) are ignored.
    { parentId: stranger, name: 'Ana?', age: 8, email: ANA, linkStatus: 'pending', healthyUse: { quietStart: '09:00', quietEnd: '11:00' } },
  ])
})
test.after(async () => { await app?.stop() })

test('the daily job stores each week, and every figure is exact', async () => {
  const before = await weeks()
  assert.equal(before.status, 200)
  assert.deepEqual(before.body.weeks, [], 'nothing until the job has run')
  assert.ok(before.body.definitions.learningWeeks.help.includes('3 or more learning days'))

  const r = await runJob()
  assert.equal(r.result.weeks, 52, 'the first run fills a year')
  const { body } = await weeks()
  assert.equal(body.weeks.length, 52)
  assert.equal(body.weeks[0].week, weekOf(today), 'newest first')
  assert.equal(body.weeks[0].partial, true)
  assert.ok(body.computedAt)
  assert.ok(!JSON.stringify(body.weeks).includes('@'), 'no email in the stored figures')

  const w0 = weekRow(body, W0)
  assert.equal(w0.partial, false)
  assert.equal(w0.active, 4, 'Ana, Ben, Cara and the managed learner')
  assert.equal(w0.newLearners, 4)
  assert.deepEqual(w0.returned, [
    { day: 1, eligible: 4, back: 2, pending: 0 }, // Ana, Cara
    { day: 7, eligible: 4, back: 2, pending: 0 }, // Ana, Cara
    { day: 30, eligible: 4, back: 1, pending: 0 }, // Ana
  ])
  assert.deepEqual(w0.learningDays, { learners: 4, days: 9, hist: [1, 1, 2, 0, 0, 0, 0] })
  assert.deepEqual(w0.learningWeeks, { active: 4, threePlus: 2, movedForward: 1, both: 1 })
  assert.deepEqual(w0.rounds, { started: 3, finished: 1, completed: 3 })
  assert.deepEqual(w0.reviews, { due: 3, firstTry: 2 })
  assert.deepEqual(w0.minutesPerVisit, [
    { band: 'all', visits: 8, median: 16 },
    { band: 'child', visits: 3, median: 10 },
    { band: 'teen', visits: 3, median: 40 },
    { band: 'adult', visits: 0, median: null },
    { band: 'unknown', visits: 2, median: 10 },
  ])
  assert.deepEqual(w0.quietHours, { visits: 9, inQuiet: 3, familyVisits: 3, familyInQuiet: 1 })
  assert.deepEqual(w0.excluded, { demo: 1, staff: 1 })

  const w1 = weekRow(body, W1)
  assert.equal(w1.active, 2)
  assert.equal(w1.newLearners, 0)
  assert.deepEqual(w1.returned.map((x) => x.eligible + x.pending), [0, 0, 0])
  assert.deepEqual(w1.learningDays, { learners: 2, days: 4, hist: [1, 0, 1, 0, 0, 0, 0] })
  assert.deepEqual(w1.learningWeeks, { active: 2, threePlus: 1, movedForward: 1, both: 1 }, 'Cara: 3 days and a skill mastered on her Monday')
  assert.deepEqual(w1.rounds, { started: 0, finished: 0, completed: 1 })
  assert.deepEqual(w1.minutesPerVisit.filter((x) => x.visits).map((x) => [x.band, x.visits, x.median]), [['all', 4, 4], ['child', 1, 5], ['unknown', 3, 4]])
  assert.deepEqual(w1.quietHours, { visits: 4, inQuiet: 0, familyVisits: 0, familyInQuiet: 0 })

  const empty = weekRow(body, addDays(W0, -7))
  assert.deepEqual([empty.active, empty.newLearners, empty.rounds.completed], [0, 0, 0])
})

test('owner, engineer and support may read it; other staff roles may not', async () => {
  const support = await onboard('support')
  const engineer = await onboard('engineer')
  const analyst = await onboard('analyst')
  assert.equal((await weeks(support)).status, 200)
  assert.equal((await weeks(engineer)).status, 200)
  assert.equal((await weeks(analyst)).status, 403)
  assert.equal((await app.call('GET', '/api/superadmin/platform/weeks')).status, 401)
  assert.equal((await weeks(app.tokens.student('ana@pupils.eu'))).status, 401)
})

test('the engine counts rounds started and finished, and reviews right first time, from real answers', async () => {
  const { main } = app.db
  const PIA = 'pia@pupils.eu'
  const item = (id) => ({
    _id: oid(), id, subject: 'Math', module: 'Read', interaction: 'tap_mcq', level: 1, status: 'approved', uploadBatchId: null,
    instruction: `How many? (${id})`, options: ['2', '3', '4'], correct_answer: '3', accepted_answers: ['3'], skill: 'maths.p-count', cognition: { bloom: 'remember' },
  })
  await main.collection('readmaths').insertMany(['P-1', 'P-2', 'P-3'].map(item))
  // A skill seen before whose spaced review is due now.
  await main.collection('skillmasteries').insertOne({ email: PIA, skill: 'maths.p-count', subject: 'maths', mastery: 0.5, attempts: 3, correct: 2, box: 1, due: new Date(Date.now() - 86400_000), lastAt: new Date(Date.now() - 3 * 86400_000) })
  const token = app.tokens.student(PIA, 'Pia')
  const round = await app.call('GET', '/api/learn/round?subject=maths&module=read&size=3', { token })
  assert.equal(round.status, 200, JSON.stringify(round.body))
  assert.ok(round.body.items.length >= 1)
  let last
  for (const [i, it] of round.body.items.entries()) {
    last = await app.call('POST', '/api/dashboard/log-answer', {
      token, headers: { 'x-timezone': 'UTC' },
      body: { module: 'read', subject: 'maths', question: 'q', userAnswer: '3', correctAnswer: '3', xpEarned: 10, mode: 'practice', status: 'correct', correct: true, firstTry: true, hintsUsed: 0, questionId: it.id, roundId: round.body.roundId, position: i },
    })
  }
  assert.equal(last.body.learn.round.done, true)
  const d = await main.collection('learnerdays').findOne({ email: PIA, date: today })
  assert.deepEqual([d.roundsStarted, d.roundsFinished, d.reviewsDue, d.reviewsFirstTry], [1, 1, 1, 1])
  assert.equal(d.answered, round.body.items.length, 'the answers themselves are counted once, as before')

  await runJob()
  const now = weekRow((await weeks()).body, weekOf(today))
  assert.deepEqual(now.rounds, { started: 1, finished: 1, completed: 0 })
  assert.deepEqual(now.reviews, { due: 1, firstTry: 1 })
  assert.equal(now.active, 1)
})
