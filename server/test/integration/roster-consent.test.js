// SEC-002: a school or tutor that types a learner's email sees nothing of that learner
// until the learner says yes. Learning data is keyed by email, so the typed address
// waits on the roster row (pendingEmail) and the learner gets a join request.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { start } = require('./harness')

const oid = () => new mongoose.Types.ObjectId()
let app, EVIL, SUN, ids = {}

test.before(async () => {
  app = await start()
  const evil = oid(), sun = oid()
  await app.db.admin.collection('organizations').insertMany([
    { _id: evil, name: 'Anyone Tutoring', adminUid: 'e-1', adminEmail: 'someone@else.test', kind: 'solo', status: 'approved' },
    { _id: sun, name: 'Sunrise', adminUid: 's-1', adminEmail: 'head@sunrise.test', kind: 'solo', status: 'approved' },
  ])
  ids.evil = String(evil); ids.sun = String(sun)
  EVIL = app.tokens.admin('e1', ids.evil, 'e-1')
  SUN = app.tokens.admin('s1', ids.sun, 's-1')
  // A learner who already uses Learnigo at home: activity keyed by their email.
  await app.db.main.collection('studentanswers').insertOne({ email: 'kid@home.test', module: 'read', subject: 'english', correct: true, createdAt: new Date() })
})
test.after(async () => { await app?.stop() })

const kid = () => app.tokens.student('kid@home.test', 'Kid')
const ana = () => app.tokens.student('ana@home.test', 'Ana')
const row = (id) => app.db.admin.collection('students').findOne({ _id: new mongoose.Types.ObjectId(id) })
const LEARNER_ROUTES = ['stats', 'activity', 'achievements', 'performance', 'answers', 'rounds']

test('a workspace that types a learner’s email sees nothing until the learner accepts', async () => {
  const r = await app.call('POST', '/api/admin/students', { token: EVIL, body: { name: 'Kid', email: 'Kid@Home.test' } })
  assert.equal(r.status, 201)
  ids.evilKid = String(r.body.student._id)
  const s = await row(ids.evilKid)
  assert.equal(s.email, '', 'not linked')
  assert.equal(s.pendingEmail, 'kid@home.test', 'waiting for the learner')

  for (const p of LEARNER_ROUTES) {
    const d = await app.call('GET', `/api/admin/students/${ids.evilKid}/dashboard/${p}`, { token: EVIL })
    assert.equal(d.status, 404, `dashboard/${p}`)
  }
  const perf = await app.call('GET', `/api/admin/students/${ids.evilKid}/performance`, { token: EVIL })
  assert.ok(!JSON.stringify(perf.body || {}).includes('kid@home.test'), 'no learner data in the performance view')
})

test('while it waits, nothing the learner sees changes', async () => {
  const q = await app.call('GET', '/api/read/english', { token: kid() })
  assert.equal(q.status, 200)
  assert.equal(q.body.noOrgQuestions, false, 'the learner keeps the normal question bank')
  const people = await app.call('GET', '/api/dashboard/links/people', { token: kid() })
  assert.equal(people.body.classes?.length || 0, 0, 'no class appears')
})

test('the learner gets a request and can say no', async () => {
  const inbox = await app.call('GET', '/api/dashboard/links', { token: kid() })
  const req = inbox.body.incoming.find((x) => x.org?.name === 'Anyone Tutoring')
  assert.ok(req, 'the request is in the learner’s inbox')
  assert.equal((await app.call('POST', `/api/dashboard/links/${req.id}/decline`, { token: kid() })).status, 200)
  assert.equal((await row(ids.evilKid)).email, '', 'still not linked')
  assert.equal((await app.call('GET', `/api/admin/students/${ids.evilKid}/dashboard/stats`, { token: EVIL })).status, 404)
})

test('adding the same address twice is refused while it waits', async () => {
  const again = await app.call('POST', '/api/admin/students', { token: EVIL, body: { name: 'Kid again', email: 'kid@home.test' } })
  assert.equal(again.status, 409)
})

test('after the learner accepts, the workspace sees them', async () => {
  const r = await app.call('POST', '/api/admin/students', { token: SUN, body: { name: 'Ana', email: 'ana@home.test' } })
  assert.equal(r.status, 201)
  ids.ana = String(r.body.student._id)
  assert.equal((await app.call('GET', `/api/admin/students/${ids.ana}/dashboard/stats`, { token: SUN })).status, 404)
  const inbox = await app.call('GET', '/api/dashboard/links', { token: ana() })
  const req = inbox.body.incoming.find((x) => x.org?.name === 'Sunrise')
  const ok = await app.call('POST', `/api/dashboard/links/${req.id}/accept`, { token: ana() })
  assert.equal(ok.status, 200)
  const s = await row(ids.ana)
  assert.equal(s.email, 'ana@home.test')
  assert.equal(s.pendingEmail, '')
  assert.equal(await app.db.admin.collection('students').countDocuments({ orgId: new mongoose.Types.ObjectId(ids.sun) }), 1, 'the waiting row became the link: no duplicate')
  assert.equal((await app.call('GET', `/api/admin/students/${ids.ana}/dashboard/stats`, { token: SUN })).status, 200)
})

test('changing a linked learner’s address ends the link until the new address accepts', async () => {
  const r = await app.call('PATCH', `/api/admin/students/${ids.ana}`, { token: SUN, body: { email: 'kid@home.test' } })
  assert.equal(r.status, 200)
  const s = await row(ids.ana)
  assert.equal(s.email, '')
  assert.equal(s.pendingEmail, 'kid@home.test')
  assert.equal((await app.call('GET', `/api/admin/students/${ids.ana}/dashboard/stats`, { token: SUN })).status, 404)
  // Re-saving the same linked address would not reset anything; clearing it does.
  const clear = await app.call('PATCH', `/api/admin/students/${ids.ana}`, { token: SUN, body: { email: '' } })
  assert.equal(clear.status, 200)
  assert.equal((await row(ids.ana)).pendingEmail, '')
})
