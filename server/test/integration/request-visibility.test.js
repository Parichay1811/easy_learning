// Who sees a connection request: the two people in it from start to end, and the people it
// concerns while it waits (a parent for their child, a school for its teachers, a teacher for
// their groups). Seeing is not answering, and nobody else sees anything.
const test = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const { start } = require('./harness')

const oid = () => new mongoose.Types.ObjectId()
const ROOT = { student: '/api/dashboard/links', parent: '/api/parent/links', teacher: '/api/teacher/links', admin: '/api/admin/links' }
const ids = {}, T = {}
let app
const send = async (role, token, body) => { const r = await app.call('POST', ROOT[role], { token, body }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.request.id }
const lists = async (role, token) => { const r = await app.call('GET', ROOT[role], { token }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body }
// Where one request shows up for somebody: incoming | outgoing | answered | around | null
const where = async (role, token, id) => { const l = await lists(role, token); return ['incoming', 'outgoing', 'answered', 'around'].filter((k) => l[k].some((r) => r.id === id)).join('+') || null }
const act = (role, token, id, what, body = {}) => app.call('POST', `${ROOT[role]}/${id}/${what}`, { token, body })
const adminToken = (p) => jwt.sign({ role: 'org_admin', ...p }, 'test-admin-secret', { expiresIn: '1h' })

test.before(async () => {
  app = await start()
  const { main, admin } = app.db
  for (const k of ['school', 'other', 'head', 'head2', 'office', 'viewer', 'unitStaff', 'ann', 'bob', 'eve', 'group', 'kid', 'mum', 'gran', 'stranger']) ids[k] = oid()
  await admin.collection('organizations').insertMany([
    { _id: ids.school, name: 'Hill School', kind: 'institute', type: 'school', status: 'approved', adminUid: 'u-head', adminEmail: 'head@hill.test' },
    { _id: ids.other, name: 'Lake School', kind: 'institute', type: 'school', status: 'approved', adminUid: 'u-head2', adminEmail: 'head@lake.test' },
  ])
  await admin.collection('orgadmins').insertMany([
    { _id: ids.head, uid: 'u-head', email: 'head@hill.test', name: 'Head', orgId: ids.school, role: 'org_admin' },
    { _id: ids.head2, uid: 'u-head2', email: 'head@lake.test', name: 'Head 2', orgId: ids.other, role: 'org_admin' },
  ])
  await admin.collection('orgstaffs').insertMany([
    { _id: ids.office, orgId: ids.school, email: 'office@hill.test', name: 'Office', role: 'office', unitIds: [], subjects: [], status: 'active' },
    { _id: ids.viewer, orgId: ids.school, email: 'board@hill.test', name: 'Board', role: 'viewer', unitIds: [], subjects: [], status: 'active' },
    { _id: ids.unitStaff, orgId: ids.school, email: 'unit@hill.test', name: 'Unit', role: 'office', unitIds: [oid()], subjects: [], status: 'active' },
  ])
  const tutor = (id, email, name, orgId, batchIds) => ({ _id: id, name, email, uid: `u-${name}`, orgId, status: 'active', authStatus: 'active', batchIds, studentIds: [], subjectIds: [] })
  await admin.collection('tutors').insertMany([tutor(ids.ann, 'ann@hill.test', 'Ann', ids.school, [ids.group]), tutor(ids.bob, 'bob@hill.test', 'Bob', ids.school, [ids.group]), tutor(ids.eve, 'eve@lake.test', 'Eve', ids.other, [])])
  await admin.collection('batches').insertOne({ _id: ids.group, name: 'Owls', orgId: ids.school, tutorIds: [ids.ann, ids.bob], directTutorIds: [ids.ann, ids.bob], createdByTutorId: ids.ann, studentIds: [], subjects: [], status: 'active', groupKind: 'class' })
  await main.collection('parentaccounts').insertMany([['mum', 'mum@fam.test'], ['gran', 'gran@fam.test'], ['stranger', 'stranger@x.test']].map(([k, email]) => ({ _id: ids[k], uid: `p-${k}`, email, name: k, plan: 'free' })))
  await main.collection('children').insertMany([
    { parentId: ids.mum, name: 'Zoe', age: 9, email: 'zoe@fam.test', linkStatus: 'verified', verifiedBy: 'child_code', guardianRole: 'primary' },
    { parentId: ids.gran, name: 'Zoe', age: 9, email: 'zoe@fam.test', linkStatus: 'verified', verifiedBy: 'co_guardian', guardianRole: 'co' },
  ])
  T.head = adminToken({ id: String(ids.head), uid: 'u-head', email: 'head@hill.test', name: 'Head', orgId: String(ids.school) })
  T.head2 = adminToken({ id: String(ids.head2), uid: 'u-head2', email: 'head@lake.test', name: 'Head 2', orgId: String(ids.other) })
  for (const [k, email, staffRole] of [['office', 'office@hill.test', 'office'], ['viewer', 'board@hill.test', 'viewer'], ['unitStaff', 'unit@hill.test', 'office']]) T[k] = adminToken({ role: 'org_staff', id: String(oid()), uid: `u-${k}`, email, name: k, orgId: String(ids.school), staffId: String(ids[k]), staffRole })
  T.ann = app.tokens.teacher(String(ids.ann), String(ids.school), 'ann@hill.test')
  T.bob = app.tokens.teacher(String(ids.bob), String(ids.school), 'bob@hill.test')
  T.eve = app.tokens.teacher(String(ids.eve), String(ids.other), 'eve@lake.test')
  assert.equal((await app.call('PUT', '/api/admin/policies', { token: T.head, body: { teachersCreateGroups: true } })).status, 200)
  for (const k of ['mum', 'gran', 'stranger']) T[k] = app.tokens.parent(String(ids[k]), k === 'stranger' ? 'stranger@x.test' : `${k}@fam.test`)
  T.zoe = app.tokens.student('zoe@fam.test', 'Zoe')
  T.max = app.tokens.student('max@kids.test', 'Max')
})
test.after(async () => { if (process.env.SHOW_LOG) console.log(app?.log()); await app?.stop() })

test('a teacher invites a learner: learner, teacher, colleague, school and both guardians see it; nobody else', async () => {
  const id = await send('teacher', T.ann, { to: 'student', email: 'zoe@fam.test', groupId: String(ids.group) })
  const seen = {}
  for (const [who, role] of [['zoe', 'student'], ['ann', 'teacher'], ['bob', 'teacher'], ['head', 'admin'], ['office', 'admin'], ['mum', 'parent'], ['gran', 'parent'], ['viewer', 'admin'], ['unitStaff', 'admin'], ['eve', 'teacher'], ['head2', 'admin'], ['stranger', 'parent'], ['max', 'student']]) seen[who] = await where(role, T[who], id)
  assert.deepEqual(seen, { zoe: 'incoming', ann: 'outgoing', bob: 'around', head: 'around', office: 'around', mum: 'around', gran: 'around', viewer: null, unitStaff: null, eve: null, head2: null, stranger: null, max: null })
  assert.equal((await lists('parent', T.mum)).around.find((r) => r.id === id).about, 'Zoe', 'the parent reads their own name for the child')
  // Seeing is not answering.
  for (const [role, who] of [['parent', 'mum'], ['teacher', 'bob'], ['admin', 'head']]) for (const what of ['accept', 'decline', 'cancel']) assert.equal((await act(role, T[who], id, what)).status, 404, `${who} ${what}`)
  assert.equal((await act('student', T.zoe, id, 'decline')).status, 200)
  assert.deepEqual([await where('student', T.zoe, id), await where('teacher', T.ann, id), await where('teacher', T.bob, id), await where('parent', T.mum, id)], ['answered', 'outgoing', null, null])
})

test('a request never just disappears for the person who got it: taken back, or run out', async () => {
  const a = await send('student', T.max, { to: 'parent', email: 'stranger@x.test' })
  assert.equal(await where('parent', T.stranger, a), 'incoming')
  assert.equal((await act('student', T.max, a, 'cancel')).status, 200)
  assert.equal((await lists('parent', T.stranger)).answered.find((r) => r.id === a).status, 'cancelled')
  const b = await send('student', T.max, { to: 'parent', email: 'stranger@x.test' })
  await app.db.main.collection('linkrequests').updateOne({ _id: new mongoose.Types.ObjectId(b) }, { $set: { expiresAt: new Date(Date.now() - 1000) } })
  const l = await lists('parent', T.stranger)
  assert.deepEqual([l.incoming.length, l.answered.find((r) => r.id === b).status], [0, 'expired'])
})

test('a teacher asks a school: its office staff see and answer it, limited staff and other schools do not', async () => {
  const id = await send('teacher', T.eve, { to: 'school', email: 'head@hill.test' })
  assert.deepEqual(await Promise.all([['head', T.head], ['office', T.office], ['viewer', T.viewer], ['unit', T.unitStaff], ['head2', T.head2]].map(([, t]) => where('admin', t, id))), ['incoming', 'incoming', null, null, null])
  assert.equal((await act('admin', T.unitStaff, id, 'accept')).status, 404)
  assert.equal((await act('admin', T.viewer, id, 'accept')).status, 403)
  assert.equal((await act('admin', T.office, id, 'accept')).status, 200)
  assert.ok(await app.db.admin.collection('tutors').findOne({ orgId: ids.school, email: 'eve@lake.test' }))
  assert.deepEqual([await where('admin', T.head, id), await where('teacher', T.eve, id)], ['answered', 'outgoing'])
})

test('another grown-up asks to follow a child: the main guardian sees it, a co-guardian does not; and the learner sees who is invited', async () => {
  const id = await send('parent', T.stranger, { to: 'child', email: 'zoe@fam.test', name: 'Zoe', age: 9 })
  assert.deepEqual([await where('student', T.zoe, id), await where('parent', T.stranger, id), await where('parent', T.mum, id), await where('parent', T.gran, id)], ['incoming', 'outgoing', 'around', null])
  const asked = await send('student', T.zoe, { to: 'teacher', email: 'eve@lake.test' })
  assert.deepEqual([await where('teacher', T.eve, asked), await where('parent', T.mum, asked), await where('parent', T.gran, asked), await where('parent', T.stranger, asked)], ['incoming', 'around', 'around', null], 'a pending parent sees nothing of the child')

  const kids = (await app.call('GET', '/api/parent/children', { token: T.mum })).body.children
  assert.equal((await app.call('POST', `/api/parent/children/${kids[0]._id}/guardians/invite`, { token: T.mum, body: { email: 'aunt@fam.test' } })).status, 201)
  const around = (await lists('student', T.zoe)).around
  assert.deepEqual(around.map((r) => [r.from.name, r.to.email, r.direction]), [['Parent', 'aunt@fam.test', 'around']])
  assert.deepEqual((await lists('student', T.max)).around, [])
})

test('the school invites a learner on a teacher’s list: that teacher sees it is waiting; the console sees a person’s requests', async () => {
  const st = (await app.call('POST', '/api/admin/students', { token: T.head, body: { name: 'Lee', email: 'lee@kids.test', age: 8 } })).body.student
  await app.db.admin.collection('students').updateOne({ _id: new mongoose.Types.ObjectId(st._id) }, { $set: { tutorIds: [ids.ann] } })
  const id = (await lists('admin', T.head)).outgoing.find((r) => r.to.email === 'lee@kids.test').id
  assert.deepEqual([await where('teacher', T.ann, id), await where('teacher', T.bob, id), await where('admin', T.office, id)], ['around', null, 'outgoing'])
  const p = await app.call('GET', `/api/superadmin/people/teacher/${ids.eve}`, { token: app.tokens.superadmin() })
  assert.ok(p.body.links.requests.some((r) => r.status === 'accepted' && r.to.email === 'head@hill.test'))
  assert.ok(p.body.links.requests.some((r) => r.status === 'pending' && r.from.email === 'zoe@fam.test'))
})
