// SEC-006 "Trust nothing the browser sends", end to end through the real server:
// operator objects ({ $ne: null }) are refused anywhere in a request, sign-in fields
// are text, search text is matched as typed (not as a regex), the server marks a
// logged answer itself and works out XP, minutes and stars are capped, the outbox
// key (clientId) still works, and a 500 says nothing about the database.
// Also QA-001: an admin's avatar upload (the controller used fileUrl without importing it).
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')
const { start } = require('./harness')

let app, A, adminId
const oid = () => new mongoose.Types.ObjectId()

// A bank question like the real ones (server/data): tap the right number.
const q = (id, extra = {}) => ({
  _id: oid(), id, subject: 'Math', module: 'Read', interaction: 'tap_mcq', level: 1, status: 'approved', uploadBatchId: null,
  skill: 'maths.trust-counting', instruction: `How many? (${id})`, prompt: '🍎🍎🍎', options: ['2', '3', '4'],
  correct_answer: '3', accepted_answers: ['3'], points: 12, ...extra,
})

test.before(async () => {
  app = await start()
  const { main, admin } = app.db
  await main.collection('readmaths').insertMany([
    q('TR-1'), q('TR-2'), q('TR-3'), q('TR-4'),
    // A typed answer with a German translation: "drei" is right for a learner in German.
    q('TR-DE', { interaction: 'typed_short', options: [], correct_answer: 'three', accepted_answers: ['three'], translations: { de: { instruction: 'Wie viele?', correct_answer: 'drei', accepted_answers: ['drei'] } } }),
    // Practice only: nothing to mark.
    q('TR-OPEN', { interaction: 'typed_long', options: [], correct_answer: 'open', graded: false }),
  ])
  const org = oid()
  adminId = oid()
  await admin.collection('organizations').insertOne({ _id: org, name: 'Trust School', adminUid: 'a-trust', adminEmail: 'head@trust.test', kind: 'institute', status: 'approved' })
  await app.db.superadmin.collection('organizations').insertOne({ name: 'Trust School', adminOrgId: String(org), adminUid: 'a-trust', adminEmail: 'head@trust.test', status: 'approved', subscriptionPlan: 'free' })
  await admin.collection('orgadmins').insertOne({ _id: adminId, uid: 'a-trust', email: 'head@trust.test', name: 'Head', orgId: org, role: 'org_admin', photoURL: '' })
  await admin.collection('students').insertMany([
    { _id: oid(), name: 'Ann Lee', email: 'ann@trust.test', orgId: org, batchIds: [], tutorIds: [], parentIds: [], status: 'active' },
    { _id: oid(), name: 'Bob (Rob) Ray', email: 'bob@trust.test', orgId: org, batchIds: [], tutorIds: [], parentIds: [], status: 'active' },
    { _id: oid(), name: 'Cy.Ber', email: 'cy@trust.test', orgId: org, batchIds: [], tutorIds: [], parentIds: [], status: 'active' },
  ])
  A = app.tokens.admin(String(adminId), String(org), 'a-trust')
})
test.after(async () => { if (process.env.SHOW_LOG) console.log(app?.log()); await app?.stop() })

const learner = (name) => app.tokens.student(`${name}@kids.test`, name)
const logAnswer = (token, body) => app.call('POST', '/api/dashboard/log-answer', { token, headers: { 'x-timezone': 'UTC' }, body: { module: 'read', subject: 'maths', question: 'How many?', mode: 'practice', timeTaken: 4, ...body } })
const answersOf = (name) => app.db.main.collection('studentanswers').find({ email: `${name}@kids.test` }).sort({ _id: 1 }).toArray()
const statsOf = async (token) => (await app.call('GET', '/api/dashboard/stats', { token })).body.data

// ── Operator objects and sign-in fields ─────────────────────────────────────

test('an object where an email should be is refused, on every sign-in route', async () => {
  const sneaky = { $ne: null }
  for (const [route, body] of [
    ['/api/auth/login', { email: sneaky, password: 'whatever1' }],
    ['/api/auth/register', { name: 'X', email: sneaky, password: 'whatever1' }],
    ['/api/auth/forgot', { email: sneaky }],
    ['/api/auth/verify', { email: sneaky, code: '123456' }],
    ['/api/auth/reset', { email: sneaky, code: '123456', password: 'whatever1' }],
  ]) {
    const r = await app.call('POST', route, { body })
    assert.equal(r.status, 400, route)
    assert.equal(r.body.success, false, route)
  }
  // An object without "$" keys is refused by the field rules (an email is text).
  const plain = await app.call('POST', '/api/auth/login', { body: { email: { a: 1 }, password: 'whatever1' } })
  assert.deepEqual([plain.status, plain.body.message], [400, 'Email must be text'])
  const arr = await app.call('POST', '/api/auth/forgot', { body: { email: ['a@b.test'] } })
  assert.equal(arr.status, 400)
  const pw = await app.call('POST', '/api/auth/login', { body: { email: 'a@b.test', password: { $gt: '' } } })
  assert.equal(pw.status, 400)
  const code = await app.call('POST', '/api/auth/managed-login', { body: { loginCode: { $regex: '.*' }, picture: 'cat' } })
  assert.equal(code.status, 400)
  // Plain text still reaches the controller (its own message for a wrong password).
  const ok = await app.call('POST', '/api/auth/login', { body: { email: 'nobody@trust.test', password: 'whatever1' } })
  assert.equal(ok.status, 401)
})

test('operator keys are refused anywhere in a body or query string, also deep inside', async () => {
  const deep = await app.call('POST', '/api/dashboard/log-answer', { token: learner('deep'), body: { module: 'read', subject: 'maths', meta: { a: [{ b: { $where: 'sleep(1000)' } }] } } })
  assert.equal(deep.status, 400)
  const query = await app.call('GET', `/api/admin/students?search[$ne]=x`, { token: A })
  assert.equal(query.status, 400)
  // Text that merely contains "$" is fine.
  const dollars = await logAnswer(learner('dollars'), { questionId: 'NOT-IN-BANK', question: 'Costs $5?', userAnswer: '$5', correct: true })
  assert.equal(dollars.status, 200)
})

// ── Search text is text ─────────────────────────────────────────────────────

test('search text is matched as typed, never as a regular expression', async () => {
  const names = async (search) => {
    const r = await app.call('GET', `/api/admin/students?search=${encodeURIComponent(search)}`, { token: A })
    assert.equal(r.status, 200, search)
    return r.body.students.map((s) => s.name).sort()
  }
  assert.deepEqual(await names('ann'), ['Ann Lee'])
  assert.deepEqual(await names('.'), ['Cy.Ber'], '"." is a full stop, not "any letter"')
  assert.deepEqual(await names('(Rob)'), ['Bob (Rob) Ray'], 'brackets are brackets')
  assert.deepEqual(await names('('), ['Bob (Rob) Ray'], 'an unclosed bracket is not a server error')
  assert.deepEqual(await names('a+'), [], '"a+" is the two characters, not "one or more a"')
  assert.deepEqual(await names('(a+)+$'), [], 'a catastrophic pattern is only text')
  const { escapeRegex, containsText } = require('../../utils/regex')
  assert.equal(escapeRegex('a.b*(c)'), 'a\\.b\\*\\(c\\)')
  assert.deepEqual([containsText(''), containsText('  '), containsText({ $ne: 1 }), containsText(['x'])], [null, null, null, null])
})

// ── The server marks the answer ─────────────────────────────────────────────

test('a forged "correct" for a wrong answer is recorded as wrong, with no XP', async () => {
  const t = learner('forger')
  const r = await logAnswer(t, { questionId: 'TR-1', userAnswer: '4', correctAnswer: '3', status: 'correct', correct: true, firstTry: true, xpEarned: 1000 })
  assert.equal(r.status, 200)
  const [row] = await answersOf('forger')
  assert.deepEqual([row.correct, row.xpEarned], [false, 0])
  assert.equal(r.body.learn.counted, true, 'it counts, as the wrong answer it was')
  const skill = await app.db.main.collection('skillmasteries').findOne({ email: 'forger@kids.test', skill: 'maths.trust-counting' })
  assert.ok(skill && skill.attempts === 1 && !(skill.mastery > 0), 'no mastery from a wrong answer')
  const day = await app.db.main.collection('learnerdays').findOne({ email: 'forger@kids.test' })
  assert.deepEqual([day.answered, day.correct], [1, 0])
  // An old body (no status, only `correct`) and no answer at all are not right either.
  await logAnswer(t, { questionId: 'TR-2', userAnswer: '2', correct: true })
  await logAnswer(t, { questionId: 'TR-3', correct: true })
  const rows = await answersOf('forger')
  assert.deepEqual(rows.map((a) => a.correct), [false, false, false])
})

test('a right answer stays right and earns the question\'s points, in the learner\'s language too', async () => {
  const t = learner('honest')
  await logAnswer(t, { questionId: 'TR-1', userAnswer: '3', status: 'correct', correct: true, xpEarned: 1 })
  await logAnswer(t, { questionId: 'TR-DE', userAnswer: 'drei', status: 'correct', correct: true, lang: 'de' })
  await logAnswer(t, { questionId: 'TR-DE', userAnswer: 'Three', status: 'correct', correct: true, lang: 'de' })
  // Structured answers come as JSON text; numbers as numbers.
  await logAnswer(t, { questionId: 'TR-2', userAnswer: '"3"', status: 'correct', correct: true })
  await logAnswer(t, { questionId: 'TR-3', userAnswer: 3, status: 'correct', correct: true })
  const rows = await answersOf('honest')
  assert.deepEqual(rows.map((a) => [a.correct, a.xpEarned]), [[true, 12], [true, 12], [true, 12], [true, 12], [true, 12]])
  // A learner's own "wrong" is never turned into right, and a check-in earns no XP.
  await logAnswer(t, { questionId: 'TR-4', userAnswer: '3', status: 'incorrect', correct: false })
  await logAnswer(t, { questionId: 'TR-4', userAnswer: '3', status: 'correct', correct: true, mode: 'baseline' })
  const more = (await answersOf('honest')).slice(5)
  assert.deepEqual(more.map((a) => [a.correct, a.xpEarned]), [[false, 0], [true, 0]])
})

test('when the server cannot check, the app\'s mark is kept (unknown questions, practice-only, no question id)', async () => {
  const t = learner('kept')
  await logAnswer(t, { questionId: 'NOT-IN-BANK', userAnswer: 'x', status: 'correct', correct: true })
  await logAnswer(t, { questionId: 'TR-OPEN', userAnswer: 'I like apples', status: 'ungraded', correct: true })
  await logAnswer(t, { userAnswer: 'x', correct: true })
  const rows = await answersOf('kept')
  assert.deepEqual(rows.map((a) => [a.correct, a.xpEarned]), [[true, 10], [true, 12], [true, 10]])
  assert.match(app.log(), /question NOT-IN-BANK not found; the app's mark is kept/)
  assert.match(app.log(), /TR-1 marked "incorrect" on the server, the app said "correct"/)
})

// ── XP, minutes and stars are the server's ──────────────────────────────────

test('XP, minutes and stars are worked out or capped on the server', async () => {
  const t = learner('greedy')
  const session = (body) => app.call('POST', '/api/dashboard/log-session', { token: t, headers: { 'x-timezone': 'UTC' }, body: { module: 'read', subject: 'maths', ...body } })
  // An answer as a session: the question's points when right (score 100), else 0, whatever xpEarned says.
  await session({ kind: 'answer', questionId: 'TR-1', score: 100, durationMinutes: 1, xpEarned: 1e6 })
  await session({ kind: 'answer', score: 100, durationMinutes: 1, xpEarned: 1e6 })
  await session({ kind: 'answer', score: 0, durationMinutes: 1, xpEarned: 1e6 })
  let s = await statsOf(t)
  assert.equal(s.totalXP, 12 + 10 + 0)
  // An older client's whole session: minutes capped at an hour.
  await session({ durationMinutes: 10_000, score: 0, xpEarned: 5000 })
  s = await statsOf(t)
  assert.equal(s.totalMinutes, 3 + 60)
  assert.equal(s.totalXP, 22)
  // A round: never more stars than questions, XP from the stars.
  const round = await app.call('POST', '/api/dashboard/log-round', { token: t, headers: { 'x-timezone': 'UTC' }, body: { module: 'read', subject: 'maths', mode: 'practice', stars: 1e9, bonusStars: 1e9, totalStars: 1e9, questions: 10, durationMinutes: 999, xpEarned: 1e9 } })
  assert.equal(round.status, 200)
  const [r] = await app.db.main.collection('studentrounds').find({ email: 'greedy@kids.test' }).toArray()
  assert.deepEqual([r.stars, r.bonusStars, r.totalStars], [10, 10, 20])
  const day = await app.db.main.collection('studentactivities').findOne({ email: 'greedy@kids.test' })
  const roundSession = day.sessions.at(-1)
  assert.deepEqual([roundSession.xpEarned, roundSession.durationMinutes], [100, 60])
  // An older client's round (no question count): 10 stars at most, 10 XP each, 2 per bonus star.
  await app.call('POST', '/api/dashboard/log-round', { token: t, headers: { 'x-timezone': 'UTC' }, body: { module: 'read', subject: 'maths', stars: 500, bonusStars: 3 } })
  s = await statsOf(t)
  assert.equal(s.totalXP, 22 + 10 * 10 + 3 * 2)
})

test('a logging body with the wrong types is refused; the outbox key still works', async () => {
  const t = learner('typed')
  for (const body of [
    { module: 'read', subject: 'maths', correct: 'yes' },
    { module: ['read'], subject: 'maths' },
    { module: 'read', subject: 'maths', questionId: { id: 'TR-1' } },
    { module: 'read', subject: 'maths', timeTaken: '5' },
  ]) {
    const r = await app.call('POST', '/api/dashboard/log-answer', { token: t, body })
    assert.equal(r.status, 400, JSON.stringify(body))
  }
  assert.equal((await app.call('POST', '/api/dashboard/log-session', { token: t, body: { module: 'read', durationMinutes: 'lots' } })).status, 400)
  assert.equal((await app.call('POST', '/api/dashboard/log-session', { token: t, body: { module: 'read', startTime: 'yesterday' } })).status, 400)
  assert.equal((await app.call('POST', '/api/dashboard/log-round', { token: t, body: { module: 'read', stars: '10' } })).status, 400)
  assert.equal((await app.call('POST', '/api/dashboard/log-round', { token: t, body: { module: 'read', passed: 'true' } })).status, 400)
  assert.equal((await answersOf('typed')).length, 0)
  // clientId (middleware/idempotent.js): the same answer sent twice counts once.
  const body = { questionId: 'TR-1', userAnswer: '3', status: 'correct', correct: true, clientId: 'trust-key-0001' }
  const a = await logAnswer(t, body)
  const b = await logAnswer(t, body)
  assert.deepEqual([a.status, b.status], [200, 200])
  assert.equal((await answersOf('typed')).length, 1)
})

// ── Errors say nothing about the database ───────────────────────────────────

test('a server error replies with a plain message, not the database\'s', async () => {
  // level=abc cannot be cast to a number: the database error stays in the server log.
  const r = await app.call('GET', '/api/read/maths?level=abc', { token: learner('curious') })
  assert.equal(r.status, 500)
  assert.equal(r.body.message, 'Internal server error')
  assert.doesNotMatch(JSON.stringify(r.body), /Cast|NaN|readmaths|level/)
})

// ── QA-001: an admin's avatar upload ────────────────────────────────────────

test('an admin can upload an avatar; it is served back, and only images are taken', async () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex')
  const send = async (fields, file) => {
    const fd = new FormData()
    for (const [k, v] of Object.entries(fields)) fd.append(k, v)
    if (file) fd.append('avatar', new Blob([file.bytes], { type: file.type }), file.name)
    const r = await fetch(`${app.url}/api/admin/profile`, { method: 'PATCH', headers: { authorization: `Bearer ${A}` }, body: fd })
    return { status: r.status, body: await r.json() }
  }
  const up = await send({}, { bytes: png, type: 'image/png', name: 'me.png' })
  assert.equal(up.status, 200, JSON.stringify(up.body))
  const url = up.body.admin.photoURL
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/uploads\/avatars\/\d+-\d+\.png$/)
  const file = path.join(__dirname, '..', '..', 'uploads', 'avatars', path.basename(url))
  try {
    const served = await fetch(url)
    assert.equal(served.status, 200)
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), png)
    const saved = await app.db.admin.collection('orgadmins').findOne({ _id: adminId })
    assert.equal(saved.photoURL, url)
    // Not an image: refused before anything is saved.
    const pdf = await send({}, { bytes: Buffer.from('%PDF-1.4'), type: 'application/pdf', name: 'me.pdf' })
    assert.equal(pdf.status, 400)
    // A form field named like an operator is refused after the form is read.
    const op = await send({ 'designation[$ne]': 'x' })
    assert.equal(op.status, 400)
  } finally {
    fs.rmSync(file, { force: true })
  }
})
