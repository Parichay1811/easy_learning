// SEC-001: an email-and-password account gets a session only after a code sent to
// the address comes back. Learner data is keyed by email, so this is what stops
// someone from typing a child's address and a new password to open their record.
// (The /api/auth limits allow 40 calls a minute from one address: this file stays under.)
const test = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const { start } = require('./harness')

let app
test.before(async () => { app = await start() })
test.after(async () => { await app?.stop() })

const post = (route, body) => app.call('POST', `/api/auth/${route}`, { body })
const users = () => app.db.main.collection('users')
const mails = (to, kind) => app.db.main.collection('outboxes').find({ to, ...(kind ? { kind } : {}) }).sort({ createdAt: 1 }).toArray()
async function codeSentTo(to, kind) {
  const all = await mails(to, kind)
  assert.ok(all.length, `a ${kind} email went to ${to}`)
  return all.at(-1).text.match(/\b(\d{6})\b/)[1]
}
const wrong = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')

test('sign-up sends a code and gives no session until the code comes back', async () => {
  const r = await post('register', { name: 'Asha', email: 'Asha@Home.test', password: 'long-enough-1' })
  assert.equal(r.status, 202)
  assert.equal(r.body.verify, true)
  assert.equal(r.body.token, undefined, 'no session before the address is proven')
  assert.equal(await users().countDocuments({ email: 'asha@home.test' }), 0, 'no account yet either')

  const code = await codeSentTo('asha@home.test', 'auth-signup')
  assert.equal((await post('verify', { email: 'asha@home.test', code: wrong(code) })).status, 400)
  const ok = await post('verify', { email: 'asha@home.test', code })
  assert.equal(ok.status, 201)
  assert.ok(ok.body.token)
  const u = await users().findOne({ email: 'asha@home.test' })
  assert.equal(u.emailVerified, true)
  assert.equal(u.name, 'Asha')
  assert.equal((await app.call('GET', '/api/dashboard/stats', { token: ok.body.token })).status, 200)

  assert.equal((await post('verify', { email: 'asha@home.test', code })).status, 400, 'a code works once')
  assert.equal((await post('login', { email: 'asha@home.test', password: 'long-enough-1' })).status, 200)
})

test("typing a Google learner's address gets no session and changes nothing", async () => {
  // A learner who signs in with Google has activity keyed by email and no password account.
  await app.db.main.collection('studentanswers').insertOne({ email: 'google.kid@home.test', module: 'read', subject: 'english', correct: true, createdAt: new Date() })
  const r = await post('register', { name: 'Not the kid', email: 'google.kid@home.test', password: 'attacker-pass' })
  assert.equal(r.status, 202)
  assert.equal(r.body.token, undefined)
  assert.equal(await users().countDocuments({ email: 'google.kid@home.test' }), 0)
  assert.equal((await post('login', { email: 'google.kid@home.test', password: 'attacker-pass' })).status, 401)
  // The code went to the child's own inbox, not to the person who typed the address.
  assert.equal((await mails('google.kid@home.test', 'auth-signup')).length, 1)
})

test('sign-up answers the same for an address that already has an account', async () => {
  await users().insertOne({ name: 'Ben', email: 'ben@home.test', passwordHash: await bcrypt.hash('bens-own-pass', 4), emailVerified: true })
  const r = await post('register', { name: 'Someone', email: 'ben@home.test', password: 'other-pass-123' })
  assert.equal(r.status, 202)
  assert.deepEqual(Object.keys(r.body).sort(), ['message', 'success', 'verify'])
  assert.equal((await mails('ben@home.test', 'auth-signup')).length, 0, 'no sign-up code for a taken address')
  assert.equal((await mails('ben@home.test', 'auth-exists')).length, 1, 'the owner is told instead')
  assert.equal((await post('login', { email: 'ben@home.test', password: 'bens-own-pass' })).status, 200, 'password unchanged')
})

test('an older account that never proved its address must do so before a session', async () => {
  await users().insertOne({ name: 'Old', email: 'old@home.test', passwordHash: await bcrypt.hash('old-password', 4) })
  const r = await post('login', { email: 'old@home.test', password: 'old-password' })
  assert.equal(r.status, 403)
  assert.equal(r.body.code, 'EMAIL_NOT_VERIFIED')
  assert.equal(r.body.token, undefined)
  const code = await codeSentTo('old@home.test', 'auth-verify')
  const ok = await post('verify', { email: 'old@home.test', code })
  assert.equal(ok.status, 200)
  assert.ok(ok.body.token)
  assert.equal((await post('login', { email: 'old@home.test', password: 'old-password' })).status, 200)
})

test('an unproven account cannot renew a session it already holds', async () => {
  const jwt = require('jsonwebtoken')
  const { insertedId } = await users().insertOne({ name: 'Pending', email: 'pending@home.test', passwordHash: 'x' })
  const token = jwt.sign({ id: String(insertedId), email: 'pending@home.test', name: 'Pending' }, 'test-student-secret', { expiresIn: '1d' })
  assert.equal((await app.call('POST', '/api/auth/renew', { token })).status, 401)
})

test('passwords shorter than 8 characters are refused', async () => {
  const r = await post('register', { name: 'Short', email: 'short@home.test', password: 'abc1234' })
  assert.equal(r.status, 400)
  assert.match(r.body.message, /8 characters/)
})

test('forgot password: same answer for any address; the code sets a new password once', async () => {
  const none = await post('forgot', { email: 'nobody@home.test' })
  assert.equal(none.status, 202)
  assert.equal((await mails('nobody@home.test')).length, 0)

  await users().insertOne({ name: 'Cara', email: 'cara@home.test', passwordHash: await bcrypt.hash('forgotten-pass', 4), emailVerified: true })
  const some = await post('forgot', { email: 'cara@home.test' })
  assert.equal(some.status, 202)
  assert.equal(some.body.message, none.body.message)
  const code = await codeSentTo('cara@home.test', 'auth-reset')
  assert.equal((await post('reset', { email: 'cara@home.test', code, password: 'short' })).status, 400)
  const ok = await post('reset', { email: 'cara@home.test', code, password: 'brand-new-pass' })
  assert.equal(ok.status, 200)
  assert.ok(ok.body.token)
  assert.equal((await post('reset', { email: 'cara@home.test', code, password: 'again-new-pass' })).status, 400, 'used once')
  assert.equal((await post('login', { email: 'cara@home.test', password: 'forgotten-pass' })).status, 401)
  assert.equal((await post('login', { email: 'cara@home.test', password: 'brand-new-pass' })).status, 200)
})

test('after five wrong codes even the right one stops working', async () => {
  // Seeded directly, so this test needs no sign-up call (the hourly sign-up limit).
  const crypto = require('crypto')
  const code = '123456'
  await app.db.main.collection('emailcodes').insertOne({
    email: 'guess@home.test', purpose: 'signup', name: 'G', passwordHash: 'x', attempts: 0, createdAt: new Date(),
    codeHash: crypto.createHmac('sha256', 'test-student-secret').update(`signup|guess@home.test|${code}`).digest('hex'),
    expiresAt: new Date(Date.now() + 600_000),
  })
  for (let i = 0; i < 5; i++) assert.equal((await post('verify', { email: 'guess@home.test', code: wrong(code) })).status, 400)
  assert.equal((await post('verify', { email: 'guess@home.test', code })).status, 400)
  assert.equal(await users().countDocuments({ email: 'guess@home.test' }), 0)
})
