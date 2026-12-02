// Login cards for young learners without email (FND-011, TCH-011, ADM-021), end to end: a
// teacher makes managed learners in a group and prints their cards, the child signs in with
// the code and pictures, a lost card is replaced (the old one stops working), a student
// already on the roster without email gets a first card. Who may: only teachers of the group
// (404 otherwise), the school's policy for new students, the plan's limit and the group's
// size, a parent's card stays the parent's, rate limits, audit events, nothing cached, and
// the school admin's version on the People page.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { start } = require('./harness')

let app
const oid = () => new mongoose.Types.ObjectId()
const ids = {}
const CODE = /^[A-HJ-NP-Z2-9]{3} [A-HJ-NP-Z2-9]{3}$/
const PICS = ['dog', 'cat', 'lion', 'frog', 'panda', 'unicorn', 'octopus', 'apple', 'star', 'rocket', 'rainbow', 'flower']

test.before(async () => {
  app = await start()
  const { admin, superadmin, main } = app.db
  const orgA = oid(), orgB = oid(), orgS = oid()
  const tA1 = oid(), tA2 = oid(), tB = oid(), tS = oid()
  const gA = oid(), gA2 = oid(), gB = oid(), gS = oid()
  const asha = oid(), noor = oid(), pend = oid(), loose = oid(), zed = oid(), soloMail = oid()
  await admin.collection('organizations').insertMany([
    { _id: orgA, name: 'Sunrise School', kind: 'institute', status: 'approved', adminUid: 'adm-a', adminEmail: 'head@a.test' },
    { _id: orgB, name: 'Other School', kind: 'institute', status: 'approved', adminUid: 'adm-b', adminEmail: 'head@b.test' },
    { _id: orgS, name: 'Rao Tutoring', kind: 'solo', status: 'approved', adminUid: 'adm-s', adminEmail: 'rao@tutor.test' },
  ])
  await superadmin.collection('organizations').insertMany([
    { _id: oid(), name: 'Sunrise School', adminOrgId: String(orgA), status: 'approved', subscriptionPlan: 'free', kind: 'institute' },
    { _id: oid(), name: 'Other School', adminOrgId: String(orgB), status: 'approved', subscriptionPlan: 'free', kind: 'institute' },
    { _id: oid(), name: 'Rao Tutoring', adminOrgId: String(orgS), status: 'approved', subscriptionPlan: 'free', kind: 'solo' },
  ])
  // School A lets teachers add students; school B does not (the default).
  await admin.collection('orgpolicies').insertOne({ orgId: orgA, teachersCreateGroups: true })
  const tutor = (_id, name, email, orgId) => ({ _id, name, email, orgId, uid: `g-${email}`, authStatus: 'active', status: 'active', batchIds: [], studentIds: [], subjectIds: [] })
  await admin.collection('tutors').insertMany([
    tutor(tA1, 'Ms A1', 'a1@a.test', orgA), tutor(tA2, 'Mr A2', 'a2@a.test', orgA), tutor(tB, 'Ms B', 'b@b.test', orgB), tutor(tS, 'Ms Rao', 'rao@tutor.test', orgS),
  ])
  const student = (_id, name, orgId, batchIds, extra = {}) => ({ _id, name, email: '', pendingEmail: '', orgId, batchIds, tutorIds: [], parentIds: [], status: 'active', ...extra })
  await admin.collection('students').insertMany([
    student(asha, 'Asha', orgA, [gA], { email: 'asha@kids.test' }),
    student(noor, 'Noor', orgA, [gA], { age: 6 }),
    student(pend, 'Pia', orgA, [gA], { pendingEmail: 'pia@kids.test', pendingSince: new Date() }),
    student(loose, 'Lou', orgA, []),
    student(zed, 'Zed', orgB, [gB]),
    student(soloMail, 'Sam', orgS, [gS], { email: 'sam@kids.test' }),
    // The Solo Free plan holds 15 students: 13 more make 14 in all.
    ...Array.from({ length: 13 }, (_, i) => student(oid(), `Solo ${i}`, orgS, [])),
  ])
  await admin.collection('batches').insertMany([
    { _id: gA, name: 'Year 1 Robins', emoji: '🐦', orgId: orgA, tutorIds: [tA1], directTutorIds: [tA1], subjects: [], studentIds: [asha, noor, pend], status: 'active', createdByTutorId: tA1 },
    { _id: gA2, name: 'Year 2', orgId: orgA, tutorIds: [tA2], directTutorIds: [tA2], subjects: [], studentIds: [], status: 'active' },
    { _id: gB, name: 'B group', orgId: orgB, tutorIds: [tB], directTutorIds: [tB], subjects: [], studentIds: [zed], status: 'active' },
    { _id: gS, name: 'Piano', orgId: orgS, tutorIds: [tS], directTutorIds: [tS], subjects: [], studentIds: [soloMail], status: 'active', createdByTutorId: tS },
  ])
  const mum = oid()
  await main.collection('parentaccounts').insertOne({ _id: mum, uid: 'p-mum', email: 'mum@family.test', name: 'Priya', plan: 'free' })
  Object.assign(ids, {
    orgA: String(orgA), orgB: String(orgB), orgS: String(orgS), tA1: String(tA1), tA2: String(tA2), tB: String(tB), tS: String(tS),
    gA: String(gA), gA2: String(gA2), gB: String(gB), gS: String(gS), asha: String(asha), noor: String(noor), pend: String(pend),
    loose: String(loose), zed: String(zed), soloMail: String(soloMail), mum: String(mum),
  })
})
test.after(async () => { await app?.stop() })

const T = {
  a1: () => app.tokens.teacher(ids.tA1, ids.orgA, 'a1@a.test'),
  a2: () => app.tokens.teacher(ids.tA2, ids.orgA, 'a2@a.test'),
  b: () => app.tokens.teacher(ids.tB, ids.orgB, 'b@b.test'),
  s: () => app.tokens.teacher(ids.tS, ids.orgS, 'rao@tutor.test'),
}
const signIn = (loginCode, picture) => app.call('POST', '/api/auth/managed-login', { body: { loginCode, picture } })
const cards = {}

test('a teacher makes login cards for new learners; the child signs in with the card', async () => {
  // Raw fetch: the answer's headers matter (codes must never be cached).
  const res = await fetch(`${app.url}/api/teacher/groups/${ids.gA}/login-cards`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${T.a1()}` },
    body: JSON.stringify({ learners: [{ name: '  Mira  ', age: 6 }, { name: 'Tom', age: '' }] }),
  })
  const body = await res.json()
  assert.equal(res.status, 201, JSON.stringify(body))
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.equal(body.cards.length, 2)
  for (const c of body.cards) {
    assert.match(c.loginCode, CODE)
    assert.equal(c.pictures.length, 3)
    assert.ok(c.pictures.every((p) => PICS.includes(p)))
  }
  assert.deepEqual(body.cards.map((c) => c.name), ['Mira', 'Tom'])
  assert.equal(body.signInUrl, 'http://localhost:5173/login?classcode=1', 'the sign-in link has no code or name in it')
  Object.assign(cards, { mira: body.cards[0], tom: body.cards[1] })

  // Roster rows in the school, in the group, with the internal address; learners owned by the school.
  const mira = await app.db.admin.collection('students').findOne({ _id: new mongoose.Types.ObjectId(cards.mira.studentId) })
  assert.match(mira.email, /^ml-[a-f0-9]{24}@managed\.learnigo\.invalid$/)
  assert.equal(String(mira.orgId), ids.orgA)
  const group = await app.db.admin.collection('batches').findOne({ _id: new mongoose.Types.ObjectId(ids.gA) })
  assert.ok(group.studentIds.map(String).includes(cards.mira.studentId))
  const ml = await app.db.main.collection('managedlearners').findOne({ email: mira.email })
  assert.equal(ml.orgId, ids.orgA)
  assert.equal(ml.createdByRole, 'teacher')
  assert.equal(ml.createdById, ids.tA1)
  assert.equal(ml.age, 6)
  assert.ok(!JSON.stringify(ml).includes(cards.mira.loginCode.replace(' ', '')), 'only hashes are stored')

  // Each card is an audit event; no code or picture in it.
  const audits = await app.db.main.collection('auditevents').find({ action: 'learner.managed_create', orgId: ids.orgA }).toArray()
  assert.equal(audits.length, 2)
  assert.equal(audits[0].actorRole, 'teacher')
  assert.equal(audits[0].meta.groupId, ids.gA)
  const raw = JSON.stringify(audits)
  assert.ok(!raw.includes(cards.mira.loginCode) && !raw.includes(cards.mira.loginCode.replace(' ', '')))

  // The child signs in, and lands as the roster row (same email) the teacher sees.
  const ok = await signIn(cards.mira.loginCode, cards.mira.pictures)
  assert.equal(ok.status, 200)
  assert.equal(ok.body.user.email, mira.email)
  assert.equal(ok.body.user.name, 'Mira')
})

test('the group shows how each student signs in; codes are never listed again', async () => {
  const r = await app.call('GET', `/api/teacher/groups/${ids.gA}/login-cards`, { token: T.a1() })
  assert.equal(r.status, 200)
  const by = Object.fromEntries(r.body.students.map((s) => [s.name, s]))
  assert.equal(by.Mira.signIn, 'card')
  assert.ok(by.Mira.lastLoginAt, 'last sign-in shown')
  assert.equal(by.Tom.signIn, 'card')
  assert.equal(by.Tom.lastLoginAt, null)
  assert.equal(by.Noor.signIn, 'none')
  assert.equal(by.Asha.signIn, 'email')
  assert.equal(by.Pia.signIn, 'pending')
  assert.equal(r.body.canCreate, true)
  assert.ok(!JSON.stringify(r.body).includes(cards.mira.loginCode))
  const g = await app.call('GET', `/api/teacher/groups/${ids.gA}`, { token: T.a1() })
  assert.equal(g.body.students.find((s) => s.name === 'Mira').card, true)
  assert.equal(g.body.students.find((s) => s.name === 'Asha').card, false)
})

test('a lost card is replaced (the old one stops working); a roster row without email gets a first card', async () => {
  const r = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards/renew`, { token: T.a1(), body: { studentIds: [cards.mira.studentId, ids.noor, ids.asha, ids.pend] } })
  assert.equal(r.status, 200, JSON.stringify(r.body))
  assert.deepEqual(r.body.cards.map((c) => c.name).sort(), ['Mira', 'Noor'])
  assert.deepEqual(r.body.skipped.map((x) => [x.name, x.reason]).sort(), [['Asha', 'email'], ['Pia', 'pending']])
  const mira2 = r.body.cards.find((c) => c.name === 'Mira')
  const noorCard = r.body.cards.find((c) => c.name === 'Noor')
  assert.equal((await signIn(cards.mira.loginCode, cards.mira.pictures)).status, 401, 'the old card no longer works')
  assert.equal((await signIn(mira2.loginCode, mira2.pictures)).status, 200)

  // Noor keeps her roster row (same id, now with the internal address): no second student.
  const noor = await app.db.admin.collection('students').findOne({ _id: new mongoose.Types.ObjectId(ids.noor) })
  assert.match(noor.email, /@managed\.learnigo\.invalid$/)
  assert.equal(await app.db.admin.collection('students').countDocuments({ name: 'Noor' }), 1)
  const ml = await app.db.main.collection('managedlearners').findOne({ email: noor.email })
  assert.equal(ml.age, 6)
  const ok = await signIn(noorCard.loginCode, noorCard.pictures)
  assert.equal(ok.status, 200)
  assert.equal(ok.body.user.email, noor.email)
  assert.equal(await app.db.main.collection('auditevents').countDocuments({ action: 'learner.managed_reset', orgId: ids.orgA }), 1)
  // Pia's invite is untouched.
  const pia = await app.db.admin.collection('students').findOne({ _id: new mongoose.Types.ObjectId(ids.pend) })
  assert.equal(pia.email, '')
  assert.equal(pia.pendingEmail, 'pia@kids.test')
})

test('only the teachers of the group: other teachers, schools and roles get nothing', async () => {
  for (const token of [T.a2(), T.b()]) {
    assert.equal((await app.call('GET', `/api/teacher/groups/${ids.gA}/login-cards`, { token })).status, 404)
    assert.equal((await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards`, { token, body: { learners: [{ name: 'X' }] } })).status, 404)
    assert.equal((await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards/renew`, { token, body: { studentIds: [ids.noor] } })).status, 404)
  }
  // A student of another group (or school) can't be pulled in through my group.
  const other = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards/renew`, { token: T.a1(), body: { studentIds: [ids.zed, ids.loose] } })
  assert.equal(other.status, 404)
  assert.equal((await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards`, { body: { learners: [{ name: 'X' }] } })).status, 401)
  const student = app.tokens.student('kid@kids.test')
  assert.equal((await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards`, { token: student, body: { learners: [{ name: 'X' }] } })).status, 401)
})

test('names are checked; one class at a time', async () => {
  const empty = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards`, { token: T.a1(), body: { learners: [] } })
  assert.equal(empty.status, 400)
  const many = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards`, { token: T.a1(), body: { learners: Array.from({ length: 41 }, (_, i) => ({ name: `K${i}` })) } })
  assert.equal(many.status, 400)
  const bad = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards`, { token: T.a1(), body: { learners: [{ name: 'Ok' }, { name: '' }, { name: 'Old', age: 30 }, { name: 'x'.repeat(61) }] } })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.code, 'BAD_ROWS')
  assert.deepEqual(bad.body.rows.map((r) => r.row), [2, 3, 4])
  assert.equal(await app.db.main.collection('managedlearners').countDocuments({ name: 'Ok' }), 0, 'nothing made when a row is wrong')
  const renewNone = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards/renew`, { token: T.a1(), body: { studentIds: [] } })
  assert.equal(renewNone.status, 400)
})

test("the school's policy, the plan's limit and the group's size", async () => {
  // School B: teachers may not add new students, but can make cards for their students.
  const blocked = await app.call('POST', `/api/teacher/groups/${ids.gB}/login-cards`, { token: T.b(), body: { learners: [{ name: 'New' }] } })
  assert.equal(blocked.status, 403)
  assert.equal(blocked.body.code, 'POLICY_BLOCKED')
  const list = await app.call('GET', `/api/teacher/groups/${ids.gB}/login-cards`, { token: T.b() })
  assert.equal(list.body.canCreate, false)
  const zed = await app.call('POST', `/api/teacher/groups/${ids.gB}/login-cards/renew`, { token: T.b(), body: { studentIds: [ids.zed] } })
  assert.equal(zed.status, 200)
  assert.equal(zed.body.cards[0].name, 'Zed')

  // Solo Free: 15 students. 14 now, so 2 more is over.
  const over = await app.call('POST', `/api/teacher/groups/${ids.gS}/login-cards`, { token: T.s(), body: { learners: [{ name: 'One' }, { name: 'Two' }] } })
  assert.equal(over.status, 402)
  assert.equal(over.body.code, 'PLAN_LIMIT')
  assert.equal(await app.db.main.collection('managedlearners').countDocuments({ orgId: ids.orgS }), 0)
  const one = await app.call('POST', `/api/teacher/groups/${ids.gS}/login-cards`, { token: T.s(), body: { learners: [{ name: 'One' }] } })
  assert.equal(one.status, 201)

  // A full group.
  const g = await app.db.admin.collection('batches').findOne({ _id: new mongoose.Types.ObjectId(ids.gA) })
  await app.db.admin.collection('batches').updateOne({ _id: g._id }, { $set: { maxStudents: g.studentIds.length } })
  const full = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards`, { token: T.a1(), body: { learners: [{ name: 'Extra' }] } })
  assert.equal(full.status, 409)
  await app.db.admin.collection('batches').updateOne({ _id: g._id }, { $set: { maxStudents: null } })
  assert.equal(await app.db.admin.collection('students').countDocuments({ name: 'Extra' }), 0)
})

test("a card a parent made stays the parent's", async () => {
  const P = app.tokens.parent(ids.mum, 'mum@family.test')
  const made = await app.call('POST', '/api/parent/children/managed', { token: P, body: { name: 'Kai', age: 6 } })
  assert.equal(made.status, 201)
  // Kai's family also enrols him at school A, in the Robins.
  const kai = oid()
  await app.db.admin.collection('students').insertOne({ _id: kai, name: 'Kai', email: made.body.child.email, pendingEmail: '', orgId: new mongoose.Types.ObjectId(ids.orgA), batchIds: [new mongoose.Types.ObjectId(ids.gA)], status: 'active' })
  await app.db.admin.collection('batches').updateOne({ _id: new mongoose.Types.ObjectId(ids.gA) }, { $push: { studentIds: kai } })
  const list = await app.call('GET', `/api/teacher/groups/${ids.gA}/login-cards`, { token: T.a1() })
  assert.equal(list.body.students.find((s) => s.name === 'Kai').signIn, 'family')
  const r = await app.call('POST', `/api/teacher/groups/${ids.gA}/login-cards/renew`, { token: T.a1(), body: { studentIds: [String(kai)] } })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body.cards, [])
  assert.deepEqual(r.body.skipped.map((x) => x.reason), ['family'])
  assert.equal((await signIn(made.body.loginCode, made.body.picturePassword)).status, 200, "the parent's card still works")
})

test('the school admin makes and replaces cards on the People page, in their school only', async () => {
  const A = app.tokens.admin('1', ids.orgA, 'adm-a')
  const B = app.tokens.admin('2', ids.orgB, 'adm-b')
  const people = await app.call('GET', '/api/admin/people/students', { token: A })
  assert.equal(people.status, 200)
  const by = Object.fromEntries(people.body.students.map((s) => [s.name, s.signIn]))
  assert.equal(by.Lou, 'none')
  assert.equal(by.Noor, 'card')
  assert.equal(by.Asha, 'email')
  assert.equal(by.Pia, 'pending')
  assert.equal(by.Kai, 'family')

  const res = await fetch(`${app.url}/api/admin/students/login-cards`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${A}` },
    body: JSON.stringify({ studentIds: [ids.loose, ids.noor, ids.asha] }),
  })
  const body = await res.json()
  assert.equal(res.status, 200, JSON.stringify(body))
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.deepEqual(body.cards.map((c) => c.name).sort(), ['Lou', 'Noor'])
  assert.deepEqual(body.skipped.map((x) => x.reason), ['email'])
  const lou = body.cards.find((c) => c.name === 'Lou')
  assert.equal((await signIn(lou.loginCode, lou.pictures)).status, 200)
  const ml = await app.db.main.collection('managedlearners').findOne({ name: 'Lou' })
  assert.equal(ml.createdByRole, 'admin')
  assert.equal(ml.orgId, ids.orgA)

  // Another school's admin sees none of it.
  assert.equal((await app.call('POST', '/api/admin/students/login-cards', { token: B, body: { studentIds: [ids.loose] } })).status, 404)
  assert.equal((await app.call('POST', '/api/admin/students/login-cards', { token: A, body: { studentIds: [] } })).status, 400)
})

test('making cards is rate limited per teacher', async () => {
  let last
  for (let i = 0; i < 16; i++) {
    last = await app.call('POST', `/api/teacher/groups/${ids.gS}/login-cards/renew`, { token: T.s(), body: { studentIds: [ids.soloMail] } })
    if (last.status === 429) break
  }
  assert.equal(last.status, 429)
  assert.equal(last.body.code, 'RATE_LIMIT')
})
