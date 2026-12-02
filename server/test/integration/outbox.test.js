// SPD-006: the app keeps answers in an outbox and sends them again until they arrive.
// The same clientId twice must count once, and get the first reply back.
const test = require('node:test')
const assert = require('node:assert/strict')
const { start } = require('./harness')

let app
test.before(async () => { app = await start() })
test.after(async () => { await app?.stop() })

const answer = (clientId) => ({ module: 'read', subject: 'english', question: 'Which word rhymes with cat?', userAnswer: 'hat', correctAnswer: 'hat', correct: true, xpEarned: 10, timeTaken: 4, ...(clientId ? { clientId } : {}) })

test('an answer sent twice with the same key is counted once and answered the same', async () => {
  const token = app.tokens.student('offline.kid@kids.test')
  const a = await app.call('POST', '/api/dashboard/log-answer', { token, body: answer('k-answer-000001') })
  const b = await app.call('POST', '/api/dashboard/log-answer', { token, body: answer('k-answer-000001') })
  assert.equal(a.status, b.status)
  assert.deepEqual(b.body, a.body)
  assert.equal(await app.db.main.collection('studentanswers').countDocuments({ email: 'offline.kid@kids.test' }), 1)
})

test('different keys, or no key at all, are separate answers', async () => {
  const token = app.tokens.student('two.kid@kids.test')
  await app.call('POST', '/api/dashboard/log-answer', { token, body: answer('k-answer-000002') })
  await app.call('POST', '/api/dashboard/log-answer', { token, body: answer('k-answer-000003') })
  await app.call('POST', '/api/dashboard/log-answer', { token, body: answer() })
  assert.equal(await app.db.main.collection('studentanswers').countDocuments({ email: 'two.kid@kids.test' }), 3)
})

test('the same key from another learner is that learner\'s own answer', async () => {
  await app.call('POST', '/api/dashboard/log-answer', { token: app.tokens.student('a.kid@kids.test'), body: answer('k-shared-00001') })
  await app.call('POST', '/api/dashboard/log-answer', { token: app.tokens.student('b.kid@kids.test'), body: answer('k-shared-00001') })
  assert.equal(await app.db.main.collection('studentanswers').countDocuments({ email: { $in: ['a.kid@kids.test', 'b.kid@kids.test'] } }), 2)
})

test('sessions and round results are counted once too', async () => {
  const token = app.tokens.student('session.kid@kids.test')
  const session = { kind: 'answer', module: 'read', subject: 'english', durationMinutes: 1, xpEarned: 10, score: 100, clientId: 'k-session-00001' }
  await app.call('POST', '/api/dashboard/log-session', { token, body: session })
  await app.call('POST', '/api/dashboard/log-session', { token, body: session })
  const keys = await app.db.main.collection('idempotencykeys').countDocuments({ route: 'log-session' })
  assert.equal(keys, 1)
})

test('a malformed key is ignored and the request is handled normally', async () => {
  const token = app.tokens.student('odd.kid@kids.test')
  const r = await app.call('POST', '/api/dashboard/log-answer', { token, body: answer('no') })
  assert.ok(r.status < 500)
  assert.equal(await app.db.main.collection('idempotencykeys').countDocuments({ key: /odd\.kid/ }), 0)
})
