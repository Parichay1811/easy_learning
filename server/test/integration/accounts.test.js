// How the accounts fit together: a parent the school adds is always visible (to the school and
// to the console), says what is missing, and is connected once a child is chosen; every way of
// changing or ending a link holds; the Google sign-ins survive a new Google id and a double tap;
// staff of a suspended school are stopped; and one journey through all the accounts.
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const { start } = require('./harness')

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })
const idToken = (uid, email, { name = 'Person', verified = true } = {}) => jwt.sign({ sub: uid, email, ...(verified === null ? {} : { email_verified: verified }), name }, privateKey, { algorithm: 'RS256', keyid: 'test-kid', audience: 'learningo-c9ac4', issuer: 'https://securetoken.google.com/learningo-c9ac4', expiresIn: '1h' })
const oid = () => new mongoose.Types.ObjectId()

let app, SA
const call = (method, route, token, body) => app.call(method, route, { token, body })
const signIn = { parent: '/api/parent/auth/google', admin: '/api/admin/auth/google', teacher: '/api/teacher/auth/google' }
const google = (role, uid, email, opts) => call('POST', signIn[role], null, { idToken: idToken(uid, email, opts) })

// A school the way people make one: sign in with Google, then register it.
async function newSchool(key, name) {
  const s = await google('admin', `g-${key}`, `head@${key}.test`, { name: `Head of ${name}` })
  assert.equal(s.status, 200)
  const org = await call('POST', '/api/admin/org', s.body.token, { name, type: 'school', designation: 'principal' })
  assert.equal(org.status, 201, JSON.stringify(org.body))
  const sa = await app.db.superadmin.collection('organizations').findOne({ adminOrgId: String(org.body.org._id) })
  return { token: s.body.token, id: String(org.body.org._id), saId: String(sa._id) }
}
const onLists = async (school, email) => {
  const [classic, app2, all] = await Promise.all([
    call('GET', '/api/admin/parents', school.token), call('GET', '/api/admin/invites', school.token),
    call('GET', `/api/superadmin/people?role=org_parent&org=${school.saId}`, SA),
  ])
  return [classic.body.parents.find((p) => p.email === email)?.linkStatus, app2.body.parents.find((p) => p.email === email)?.status, all.body.rows.find((p) => p.email === email)]
}
const follows = async (token) => (await call('GET', '/api/parent/children', token)).body.children.filter((c) => c.linkStatus === 'verified').map((c) => c.email).sort()

test.before(async () => {
  app = await start({ env: { TEST_FIREBASE_PUBLIC_KEY: publicKey }, preload: [require.resolve('./fake-firebase')] })
  SA = app.tokens.superadmin()
})
test.after(async () => { if (process.env.SHOW_LOG) console.log(app?.log()); await app?.stop() })

test('a parent added to a school with no students yet: on every admin list, and it says a child is missing', async () => {
  const school = await newSchool('empty', 'Empty School')
  const mum = (await google('parent', 'g-emptymum', 'mum@empty.test', { name: 'Mum' })).body.token
  const r = await call('POST', '/api/admin/parents', school.token, { name: 'Mum', email: 'Mum@empty.test' })
  assert.equal(r.status, 201)
  assert.equal(r.body.connection, 'no_child')
  let [classic, people, row] = await onLists(school, 'mum@empty.test')
  assert.deepEqual([classic, people], ['no_child', 'no_child'])
  assert.ok(row, 'the console lists the parent without a search')
  assert.deepEqual([row.org.name, row.links], ['Empty School', []])
  assert.equal((await call('GET', `/api/superadmin/organizations/${school.saId}/detail`, SA)).body.people.parents, 1)

  // Then the first student, and the child is chosen for the parent already there.
  const kid = (await call('POST', '/api/admin/students', school.token, { name: 'Lia', email: 'lia@empty.test', age: 8 })).body.student
  await app.acceptJoins('lia@empty.test')
  const link = await call('POST', '/api/admin/parents', school.token, { name: 'Mum', email: 'mum@empty.test', studentIds: [kid._id] })
  assert.deepEqual([link.status, link.body.connection], [200, 'linked'])
  ;[classic, people, row] = await onLists(school, 'mum@empty.test')
  assert.deepEqual([classic, people, row.links], ['linked', 'linked', [{ name: 'Lia', state: 'linked' }]])
  assert.deepEqual(await follows(mum), ['lia@empty.test'])
})

test('a parent taken off the list comes back when added again, or when they join with a class code', async () => {
  const school = await newSchool('again', 'Again School')
  const add = (body) => call('POST', '/api/admin/parents', school.token, body)
  const kid = (await call('POST', '/api/admin/students', school.token, { name: 'Tom', email: 'tom@again.test', age: 8 })).body.student
  await app.acceptJoins('tom@again.test')
  const first = await add({ name: 'Dad', email: 'dad@again.test', studentIds: [kid._id] })
  assert.deepEqual([first.body.connection, first.body.emailed], ['invited', false], 'no mail server here: the school is told the email did not leave')
  const remove = () => call('DELETE', `/api/admin/people/parents/${first.body.parent._id}`, school.token)
  assert.equal((await remove()).status, 200)
  assert.deepEqual((await onLists(school, 'dad@again.test')).slice(0, 2), [undefined, undefined])
  const back = await add({ name: 'Daddy', email: 'dad@again.test' })
  assert.deepEqual([back.status, back.body.connection, back.body.parent.name], [200, 'no_child', 'Daddy'])
  assert.deepEqual((await onLists(school, 'dad@again.test')).slice(0, 2), ['no_child', 'no_child'])
  assert.equal((await add({ name: 'Dad', email: 'dad@again.test' })).status, 409, 'really on the list: a second one is refused')

  // Class code: a parent brings a child they already follow.
  assert.equal((await remove()).status, 200)
  const dad = (await google('parent', 'g-dad', 'dad@again.test')).body
  const child = oid()
  await app.db.main.collection('children').insertOne({ _id: child, parentId: new mongoose.Types.ObjectId(dad.parent.id), name: 'Tom', age: 8, email: 'tom@again.test', linkStatus: 'verified', verifiedBy: 'child_code' })
  const tutor = oid(), group = oid(), orgId = new mongoose.Types.ObjectId(school.id)
  await app.db.admin.collection('tutors').insertOne({ _id: tutor, name: 'T', email: 't@again.test', orgId, uid: 'g-t', status: 'active', authStatus: 'active', batchIds: [group], studentIds: [], subjectIds: [] })
  await app.db.admin.collection('batches').insertOne({ _id: group, name: 'G', orgId, tutorIds: [tutor], directTutorIds: [tutor], subjects: [], studentIds: [], status: 'active', archivedAt: null, joinCode: 'AGN234', joinEnabled: true })
  assert.equal((await call('PUT', '/api/admin/policies', school.token, { teachersCreateGroups: true })).status, 200)
  assert.equal((await call('POST', '/api/join/AGN234', dad.token, { childId: String(child) })).status, 201)
  assert.deepEqual((await onLists(school, 'dad@again.test')).slice(0, 2), ['linked', 'linked'])
})

test('changing or deleting a student ends the link the school made, at once, and leaves no loose ends', async () => {
  const school = await newSchool('ends', 'Ends School')
  const mum = (await google('parent', 'g-endsmum', 'mum@ends.test')).body
  const student = async (name, email) => {
    const r = await call('POST', '/api/admin/students', school.token, { name, email, age: 8, parentName: 'Mum', parentEmail: 'mum@ends.test' })
    await app.acceptJoins(email)
    return r.body.student._id
  }
  const a = await student('Ana', 'ana@ends.test'), b = await student('Ben', 'ben@ends.test'), c = await student('Cat', 'cat@ends.test')
  // Cat is also connected by the family itself: that link is not the school's to end.
  await app.db.main.collection('children').updateOne({ email: 'cat@ends.test' }, { $set: { verifiedBy: 'child_code' } })
  assert.deepEqual(await follows(mum.token), ['ana@ends.test', 'ben@ends.test', 'cat@ends.test'])

  // A wrong email corrected: the old address is someone else's child.
  assert.equal((await call('PATCH', `/api/admin/students/${a}`, school.token, { email: 'ana.new@ends.test' })).status, 200)
  assert.deepEqual(await follows(mum.token), ['ben@ends.test', 'cat@ends.test'])
  await app.acceptJoins('ana.new@ends.test')
  assert.deepEqual(await follows(mum.token), ['ana.new@ends.test', 'ben@ends.test', 'cat@ends.test'])

  assert.equal((await call('DELETE', `/api/admin/students/${b}`, school.token)).status, 200)
  assert.equal((await call('DELETE', `/api/admin/students/${c}`, school.token)).status, 200)
  assert.deepEqual(await follows(mum.token), ['ana.new@ends.test', 'cat@ends.test'])
  const rec = await app.db.admin.collection('parents').findOne({ email: 'mum@ends.test' })
  assert.deepEqual([rec.studentIds.map(String), rec.links.map((l) => String(l.studentId)), rec.status], [[a], [a], 'active'])
  // The last child goes: the parent stays on the list, waiting for a child.
  assert.equal((await call('DELETE', `/api/admin/students/${a}`, school.token)).status, 200)
  assert.deepEqual((await onLists(school, 'mum@ends.test')).slice(0, 2), ['no_child', 'no_child'])
})

test('Google sign-in: a new Google id with the same proven email, a double tap, and an unproven email', async () => {
  for (const [role, col, db] of [['parent', 'parentaccounts', 'main'], ['admin', 'orgadmins', 'admin']]) {
    // As on the live databases.
    await app.db[db].collection(col).createIndex({ email: 1 }, { unique: true })
    await app.db[db].collection(col).createIndex({ uid: 1 }, { unique: true })
    const count = (email) => app.db[db].collection(col).countDocuments({ email })
    const first = await google(role, `old-${role}`, `${role}@same.test`)
    const again = await google(role, `new-${role}`, `${role}@same.test`)
    assert.deepEqual([first.status, again.status], [200, 200], role)
    assert.equal(again.body[role].id, first.body[role].id, `${role}: the same account`)
    const unproven = await google(role, `evil-${role}`, `${role}@same.test`, { verified: null })
    assert.deepEqual([unproven.status, unproven.body.code], [403, 'OTHER_ACCOUNT'], `${role}: an unproven email opens nothing`)
    assert.equal((await google(role, `evil-${role}`, `${role}@same.test`, { verified: false })).status, 403)
    const taps = await Promise.all([1, 2, 3].map(() => google(role, `dbl-${role}`, `${role}@double.test`)))
    assert.deepEqual(taps.map((t) => t.status), [200, 200, 200], role)
    assert.deepEqual([await count(`${role}@same.test`), await count(`${role}@double.test`)], [1, 1])
  }
  // An admin who comes back with a new Google id still runs their school.
  const school = await newSchool('newid', 'New Id School')
  const back = await google('admin', 'g-newid-2', 'head@newid.test')
  assert.equal((await call('GET', '/api/admin/org', back.body.token)).body.org._id, school.id)
})

test('school staff: stopped with their school when it is suspended, and signed out from the console', async () => {
  const school = await newSchool('susp', 'Suspended School')
  await app.db.admin.collection('orgstaffs').insertOne({ orgId: new mongoose.Types.ObjectId(school.id), email: 'office@susp.test', name: 'Office', role: 'office', unitIds: [], subjects: [], status: 'active', createdAt: new Date() })
  const signed = (await google('admin', 'g-office', 'office@susp.test')).body
  assert.equal(signed.admin.staffRole, 'office')
  const works = async (token) => { const r = await call('GET', '/api/admin/students', token); return r.status === 200 ? 200 : r.body.code }
  assert.equal(await works(signed.token), 200)
  assert.equal((await call('POST', `/api/superadmin/organizations/${school.saId}/suspend`, SA, { reason: 'Checking suspension' })).status, 200)
  assert.deepEqual([await works(school.token), await works(signed.token)], ['ORG_SUSPENDED', 'ORG_SUSPENDED'])
  assert.equal((await call('POST', `/api/superadmin/organizations/${school.saId}/unsuspend`, SA, { note: 'Fine again' })).status, 200)
  assert.equal(await works(signed.token), 200)
  await new Promise((r) => setTimeout(r, 1100)) // iat has 1 s resolution
  assert.equal((await call('POST', `/api/superadmin/people/admin/${signed.admin.id}/revoke-sessions`, SA, { reason: 'Lost laptop' })).status, 200)
  assert.equal(await works(signed.token), 'SESSION_REVOKED')
})

test('the console lists everyone without a search, page by page, and searches as before', async () => {
  const all = await call('GET', '/api/superadmin/people?limit=5', SA)
  assert.equal(all.status, 200)
  assert.equal(all.body.rows.length, 5)
  assert.ok(all.body.total > 5)
  const next = await call('GET', '/api/superadmin/people?limit=5&page=2', SA)
  const key = (r) => `${r.role}:${r.id}`
  assert.ok(!next.body.rows.some((r) => all.body.rows.map(key).includes(key(r))), 'no one twice')
  assert.equal((await call('GET', '/api/superadmin/people?q=a', SA)).status, 400)
  assert.equal((await call('GET', `/api/superadmin/people?org=${oid()}`, SA)).status, 404)
  assert.equal((await call('GET', '/api/superadmin/people')).status, 401)
  const mum = (await call('GET', '/api/superadmin/people?q=mum@empty.test&role=org_parent', SA)).body.rows[0]
  const profile = await call('GET', `/api/superadmin/people/org_parent/${mum.id}`, SA)
  assert.deepEqual(profile.body.links.children.map((c) => [c.name, c.linkStatus]), [['Lia', 'verified']])
})

test('one journey: school -> parent -> child -> teacher, each sees the right people, and nobody else does', async () => {
  const school = await newSchool('trip', 'Trip School'), other = await newSchool('rival', 'Rival School')
  // The school adds the learner, then the parent.
  const kid = (await call('POST', '/api/admin/students', school.token, { name: 'Noor', email: 'noor@trip.test', age: 9, grade: '4' })).body.student
  const added = await call('POST', '/api/admin/parents', school.token, { name: 'Sara', email: 'sara@trip.test', studentIds: [kid._id] })
  assert.equal(added.body.connection, 'waiting_for_learner')
  assert.equal((await onLists(school, 'sara@trip.test'))[0], 'not_invited', 'on the list from the first moment')
  // The parent signs in before the learner said yes: nothing is shared yet.
  const sara = (await google('parent', 'g-sara', 'sara@trip.test', { name: 'Sara' })).body.token
  assert.deepEqual(await follows(sara), [])
  // The learner signs in with Google and accepts the school.
  const session = await call('POST', '/api/auth/session', null, { idToken: idToken('g-noor', 'noor@trip.test', { name: 'Noor' }) })
  assert.equal(session.status, 200, JSON.stringify(session.body))
  const noor = session.body.token
  const inbox = (await call('GET', '/api/dashboard/links', noor)).body.incoming
  assert.equal(inbox.length, 1)
  assert.equal((await call('POST', `/api/dashboard/links/${inbox[0].id}/accept`, noor)).status, 200)
  assert.deepEqual(await follows(sara), ['noor@trip.test'])
  // The school's teacher signs in and has the learner in their group.
  const teacherRow = await call('POST', '/api/admin/tutors', school.token, { name: 'Mr T', email: 'mrt@trip.test' })
  assert.equal(teacherRow.status, 201, JSON.stringify(teacherRow.body))
  const group = (await call('POST', '/api/admin/batches', school.token, { name: 'Year 4' })).body.batch
  assert.equal((await call('POST', `/api/admin/batches/${group._id}/teachers`, school.token, { tutorId: teacherRow.body.tutor._id })).status, 200)
  assert.equal((await call('POST', `/api/admin/batches/${group._id}/students`, school.token, { studentIds: [kid._id] })).status, 200)
  const teacher = await google('teacher', 'g-mrt', 'mrt@trip.test')
  assert.equal(teacher.status, 200, JSON.stringify(teacher.body))
  const theirs = await call('GET', '/api/teacher/students', teacher.body.token)
  assert.deepEqual(theirs.body.students.map((s) => s.email), ['noor@trip.test'])
  const parentsOfGroup = await call('GET', `/api/teacher/groups/${group._id}/parents`, teacher.body.token)
  assert.equal(parentsOfGroup.body.students?.[0]?.status ?? parentsOfGroup.body.rows?.[0]?.status, 'linked', JSON.stringify(parentsOfGroup.body))
  // The learner does an activity; the parent, the school and the teacher see it.
  const answer = await call('POST', '/api/dashboard/log-answer', noor, { module: 'read', subject: 'maths', question: '2+2', userAnswer: '4', correctAnswer: '4', correct: true, xpEarned: 10 })
  assert.ok(answer.status < 300, JSON.stringify(answer.body))
  const child = (await call('GET', '/api/parent/children', sara)).body.children[0]
  const seen = await call('GET', `/api/parent/children/${child._id}/dashboard/answers`, sara)
  assert.equal(seen.status, 200, JSON.stringify(seen.body))
  assert.ok(JSON.stringify(seen.body).includes('2+2'), 'the parent sees the answer')
  assert.ok(JSON.stringify((await call('GET', `/api/admin/students/${kid._id}/dashboard/answers`, school.token)).body).includes('2+2'), 'so does the school')
  // Every list agrees.
  const [classic, people, row] = await onLists(school, 'sara@trip.test')
  assert.deepEqual([classic, people, row.links], ['linked', 'linked', [{ name: 'Noor', state: 'linked' }]])
  const learner = (await call('GET', `/api/superadmin/people?role=student&org=${school.saId}`, SA)).body.rows[0]
  assert.deepEqual(learner.links, [{ name: 'Sara', state: 'linked' }])
  // Nobody else: another school, another parent, and each role on the others' doors.
  assert.equal((await call('GET', `/api/admin/students/${kid._id}/dashboard/answers`, other.token)).status, 404)
  const stranger = (await google('parent', 'g-stranger', 'stranger@trip.test')).body.token
  assert.equal((await call('GET', `/api/parent/children/${child._id}/dashboard/answers`, stranger)).status, 404)
  const doors = { '/api/admin/parents': school.token, '/api/parent/children': sara, '/api/teacher/students': teacher.body.token, '/api/superadmin/people': SA, '/api/dashboard/links': noor }
  for (const [door, own] of Object.entries(doors)) for (const token of Object.values(doors)) {
    const status = (await call('GET', door, token)).status
    if (token === own) assert.equal(status, 200, door)
    else assert.ok([401, 403].includes(status), `${door} answered ${status} to another role`)
  }
})
