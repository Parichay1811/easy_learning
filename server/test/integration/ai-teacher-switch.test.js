// AIX-001: the grown-up's AI Teacher switch, end to end. Off for a new learner under 13
// (and for anyone whose age we do not know), switched on and off by a parent through the
// same settings as the Together switches, and enforced by the API before a question or
// a recording reaches the assistant. The assistant itself is off in tests
// (AI_ASSISTANT=off answers 503), so a 503 means "let through" and a 403 means "stopped".
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { start } = require('./harness')

let app
const oid = () => new mongoose.Types.ObjectId()
const ids = {}
const P = {}

const access = (token) => app.call('GET', '/api/ai-assistant/access', { token })
const askAs = (token) => app.call('POST', '/api/ai-assistant/ask', { token, body: { text: 'what is a circle' } })
const listenAs = (token) => app.call('POST', '/api/ai-assistant/asr', { token, body: {} })

test.before(async () => {
  app = await start()
  ids.mum = oid(); ids.dad = oid()
  await app.db.main.collection('parentaccounts').insertMany([
    { _id: ids.mum, uid: 'p-mum', email: 'mum@ai.test', name: 'Mum', plan: 'free' },
    { _id: ids.dad, uid: 'p-dad', email: 'dad@ai.test', name: 'Dad', plan: 'free' },
  ])
  P.mum = app.tokens.parent(String(ids.mum), 'mum@ai.test')
  P.dad = app.tokens.parent(String(ids.dad), 'dad@ai.test')
})
test.after(async () => { await app?.stop() })

test('a new learner under 13 has the AI Teacher off, and the API refuses their questions', async () => {
  const r = await app.call('POST', '/api/parent/children/managed', { token: P.mum, body: { name: 'Mira', age: 8 } })
  assert.equal(r.status, 201)
  ids.mira = r.body.child._id
  ids.miraEmail = r.body.child.email
  const kid = app.tokens.student(ids.miraEmail, 'Mira')

  assert.deepEqual((await access(kid)).body, { allowed: false, reason: 'grown_up' })
  const ask = await askAs(kid)
  assert.equal(ask.status, 403)
  assert.equal(ask.body.code, 'AI_TEACHER_OFF')
  assert.equal((await listenAs(kid)).status, 403)

  // The parent's page shows it off, as one of the switches.
  const tg = await app.call('GET', `/api/parent/children/${ids.mira}/together`, { token: P.mum })
  assert.equal(tg.status, 200)
  assert.equal(tg.body.switches.aiTeacher, false)
  assert.equal(tg.body.inEffect.aiTeacher, false)
})

test('the parent switches it on: the learner can ask; switched off again: refused again', async () => {
  const kid = app.tokens.student(ids.miraEmail, 'Mira')
  const bad = await app.call('PATCH', `/api/parent/children/${ids.mira}/settings`, { token: P.mum, body: { together: { aiTeacher: 'yes' } } })
  assert.equal(bad.status, 400)

  const on = await app.call('PATCH', `/api/parent/children/${ids.mira}/settings`, { token: P.mum, body: { together: { aiTeacher: true } } })
  assert.equal(on.status, 200)
  assert.equal(on.body.child.together.aiTeacher, true)
  // Turning the AI Teacher on leaves the other switches as they were.
  assert.equal(on.body.child.together.friends, true)
  assert.equal(on.body.child.together.mystery, false)
  assert.deepEqual((await access(kid)).body, { allowed: true, reason: 'grown_up_on' })
  assert.equal((await askAs(kid)).status, 503) // let through to the (stopped) assistant
  assert.equal((await listenAs(kid)).status, 503)
  assert.equal((await app.call('GET', `/api/parent/children/${ids.mira}/together`, { token: P.mum })).body.switches.aiTeacher, true)

  const off = await app.call('PATCH', `/api/parent/children/${ids.mira}/settings`, { token: P.mum, body: { together: { aiTeacher: false } } })
  assert.equal(off.status, 200)
  assert.equal((await askAs(kid)).status, 403)
  assert.equal((await access(kid)).body.allowed, false)
})

test('another parent cannot switch it on for a child that is not theirs', async () => {
  const r = await app.call('PATCH', `/api/parent/children/${ids.mira}/settings`, { token: P.dad, body: { together: { aiTeacher: true } } })
  assert.equal(r.status, 404)
  assert.equal((await askAs(app.tokens.student(ids.miraEmail))).status, 403)
})

test('13 and over it is on unless a grown-up switches it off', async () => {
  const row = oid()
  await app.db.main.collection('children').insertOne({ _id: row, parentId: ids.dad, name: 'Teo', age: 14, email: 'teo@ai.test', linkStatus: 'verified', verifiedBy: 'child_code', guardianRole: 'primary' })
  const teen = app.tokens.student('teo@ai.test', 'Teo')
  assert.deepEqual((await access(teen)).body, { allowed: true, reason: 'age' })
  assert.equal((await askAs(teen)).status, 503)
  assert.equal((await app.call('PATCH', `/api/parent/children/${row}/settings`, { token: P.dad, body: { together: { aiTeacher: false } } })).status, 200)
  assert.equal((await askAs(teen)).status, 403)
})

test('a learner whose age nobody gave us counts as under 13; nobody signed in is refused', async () => {
  const stranger = app.tokens.student('alone@ai.test', 'Alone')
  assert.deepEqual((await access(stranger)).body, { allowed: false, reason: 'no_grown_up' })
  assert.equal((await askAs(stranger)).status, 403)
  assert.deepEqual((await access(null)).body, { allowed: false, reason: 'sign_in' })
  assert.equal((await askAs(null)).status, 403)
  assert.equal((await listenAs(null)).status, 403)
  // A made-up token is nobody.
  assert.equal((await askAs('not.a.token')).status, 403)
})

test('a grown-up may use it; the rest of the assistant (narrator, topics) is not gated', async () => {
  assert.deepEqual((await access(P.mum)).body, { allowed: true, reason: 'adult' })
  assert.equal((await askAs(P.mum)).status, 503)
  assert.equal((await askAs(app.tokens.teacher('t1', 'o1'))).status, 503)
  for (const p of ['/health', '/tts?text=hello', '/topics?q=circle', '/catalog'])
    assert.equal((await app.call('GET', `/api/ai-assistant${p}`)).status, 503, p)
})
