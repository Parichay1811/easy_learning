// Teacher -> learner messages (controllers/classNotesController.js): to a group or to some of
// it, never to another teacher's or school's learners; the learner reads and answers with a
// ready-made reply; a verified parent sees them; a school can switch them off.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { start } = require('./harness')

let app
const oid = () => new mongoose.Types.ObjectId()
const ids = {}
const T = {}

test.before(async () => {
  app = await start()
  const { admin, superadmin, main } = app.db
  const [orgA, orgB, t1, t2, tB, asha, bo, cy, zed, group, other, bGroup, mum, dad] = Array.from({ length: 14 }, oid)
  await admin.collection('organizations').insertMany([
    { _id: orgA, name: 'Sunrise School', kind: 'institute', status: 'approved', adminUid: 'adm-a', adminEmail: 'head@a.test' },
    { _id: orgB, name: 'Other School', kind: 'institute', status: 'approved', adminUid: 'adm-b', adminEmail: 'head@b.test' },
  ])
  await superadmin.collection('organizations').insertMany([orgA, orgB].map((o, i) => ({ _id: oid(), name: `S${i}`, adminOrgId: String(o), status: 'approved', subscriptionPlan: 'free', kind: 'institute' })))
  const tutor = (_id, name, orgId) => ({ _id, name, email: `${_id}@t.test`, orgId, uid: `u-${_id}`, authStatus: 'active', status: 'active', batchIds: [], studentIds: [], subjectIds: [] })
  await admin.collection('tutors').insertMany([tutor(t1, 'Ms Rao', orgA), tutor(t2, 'Mr Lee', orgA), tutor(tB, 'Ms B', orgB)])
  const student = (_id, name, email, orgId, batch) => ({ _id, name, ...(email ? { email } : {}), orgId, batchIds: [batch], tutorIds: [], parentIds: [], status: 'active' })
  await admin.collection('students').insertMany([
    student(asha, 'Asha', 'asha@kids.test', orgA, group), student(bo, 'Bo', 'bo@kids.test', orgA, group), student(cy, 'Cy', null, orgA, group),
    student(zed, 'Zed', 'zed@kids.test', orgB, bGroup),
  ])
  const batch = (_id, name, orgId, tutorId, studentIds) => ({ _id, name, orgId, tutorIds: [tutorId], directTutorIds: [tutorId], subjects: [], studentIds, status: 'active' })
  await admin.collection('batches').insertMany([batch(group, 'Year 5', orgA, t1, [asha, bo, cy]), batch(other, 'Year 6', orgA, t2, []), batch(bGroup, 'B', orgB, tB, [zed])])
  await main.collection('children').insertMany([
    { _id: ids.childOk = oid(), parentId: mum, name: 'Asha', age: 9, email: 'asha@kids.test', linkStatus: 'verified' },
    { _id: ids.childWait = oid(), parentId: dad, name: 'Asha', age: 9, email: 'asha@kids.test', linkStatus: 'pending' },
  ])
  Object.assign(ids, { orgA, group: String(group), other: String(other), asha: String(asha), bo: String(bo), cy: String(cy), zed: String(zed), t1: String(t1) })
  T.rao = app.tokens.teacher(String(t1), String(orgA), `${t1}@t.test`)
  T.lee = app.tokens.teacher(String(t2), String(orgA), `${t2}@t.test`)
  T.b = app.tokens.teacher(String(tB), String(orgB), `${tB}@t.test`)
  T.asha = app.tokens.student('asha@kids.test', 'Asha')
  T.bo = app.tokens.student('bo@kids.test', 'Bo')
  T.mum = app.tokens.parent(String(mum), 'mum@home.test')
  T.dad = app.tokens.parent(String(dad), 'dad@home.test')
})
test.after(async () => { await app?.stop() })

const send = (token, group, body) => app.call('POST', `/api/teacher/groups/${group}/notes`, { token, body })
const sent = (token, group) => app.call('GET', `/api/teacher/groups/${group}/notes`, { token })
const mine = (token) => app.call('GET', '/api/student/teacher-notes', { token })
const inbox = async (token) => (await app.call('GET', '/api/social/inbox', { token })).body.teacher

test('a teacher writes to the whole group; students without a sign-in are named, not lost', async () => {
  assert.equal((await send(undefined, ids.group, { body: 'Hi' })).status, 401)
  const r = await send(T.rao, ids.group, { body: '  Well done today!  ' })
  assert.equal(r.status, 201, JSON.stringify(r.body))
  assert.equal(r.body.sent, 2)
  assert.deepEqual(r.body.skipped, ['Cy'])
  const toast = await inbox(T.asha)
  assert.equal(toast.length, 1)
  assert.deepEqual([toast[0].from, toast[0].school, toast[0].group, toast[0].body], ['Ms Rao', 'Sunrise School', 'Year 5', 'Well done today!'])
  assert.equal((await mine(T.bo)).body.unread, 1)
  // Nobody's email leaves the server.
  assert.ok(!JSON.stringify([toast, (await sent(T.rao, ids.group)).body]).includes('@'))
})

test('only to learners of a group the teacher has', async () => {
  for (const [token, group, body, status] of [
    [T.lee, ids.group, { body: 'Hi' }, 404], [T.b, ids.group, { body: 'Hi' }, 404],
    [T.rao, ids.group, { body: 'Hi', studentIds: [ids.zed] }, 404], [T.rao, ids.group, { body: 'Hi', studentIds: [] }, 400],
    [T.rao, ids.group, { body: '   ' }, 400], [T.rao, ids.group, { body: 'x'.repeat(501) }, 400], [T.rao, ids.group, { body: 'Hi', studentIds: [ids.cy] }, 400],
  ]) assert.equal((await send(token, group, body)).status, status, JSON.stringify(body).slice(0, 80))
  assert.equal((await sent(T.lee, ids.group)).status, 404)
})

test('to one student: read, a ready-made reply, and "I need help" tells the teacher', async () => {
  const r = await send(T.rao, ids.group, { body: 'Please play one Maths round.', studentIds: [ids.asha] })
  assert.equal(r.body.sent, 1)
  const note = (await mine(T.asha)).body.notes[0]
  assert.equal(note.body, 'Please play one Maths round.')
  assert.equal((await mine(T.bo)).body.notes.length, 1, 'Bo only has the group message')
  // Another learner can neither read nor answer it.
  assert.equal((await app.call('POST', `/api/student/teacher-notes/${note.id}/read`, { token: T.bo })).status, 404)
  assert.equal((await app.call('POST', `/api/student/teacher-notes/${note.id}/reply`, { token: T.bo, body: { reply: 'ok' } })).status, 404)
  assert.equal((await app.call('POST', `/api/student/teacher-notes/${note.id}/read`, { token: T.asha })).status, 200)
  assert.equal((await inbox(T.asha)).length, 1, 'read: no longer in the toast')
  // Free text is never accepted.
  assert.equal((await app.call('POST', `/api/student/teacher-notes/${note.id}/reply`, { token: T.asha, body: { reply: 'my address is' } })).status, 400)
  const a = await app.call('POST', `/api/student/teacher-notes/${note.id}/reply`, { token: T.asha, body: { reply: 'help' } })
  assert.equal(a.body.note.reply, 'help')
  const row = (await sent(T.rao, ids.group)).body.notes.find((n) => n.id === r.body.id)
  assert.deepEqual(row.to, [{ id: ids.asha, name: 'Asha', read: true, reply: 'help' }])
  const bell = await app.db.main.collection('notifications').findOne({ to: `teacher:${ids.t1}` })
  assert.match(bell.title, /Asha asked for help/)
})

test('a verified parent sees the messages; one still waiting does not', async () => {
  const ok = await app.call('GET', `/api/parent/children/${ids.childOk}/teacher-notes`, { token: T.mum })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.notes.length, 2)
  assert.equal((await app.call('GET', `/api/parent/children/${ids.childWait}/teacher-notes`, { token: T.dad })).status, 404)
  assert.equal((await app.call('GET', `/api/parent/children/${ids.childOk}/teacher-notes`, { token: T.dad })).status, 404)
})

test('a message can be taken back by its writer only, and the school can switch them off', async () => {
  const all = (await sent(T.rao, ids.group)).body.notes
  assert.equal((await app.call('DELETE', `/api/teacher/notes/${all[0].id}`, { token: T.lee })).status, 404)
  assert.equal((await app.call('DELETE', `/api/teacher/notes/${all[0].id}`, { token: T.rao })).status, 200)
  assert.equal((await mine(T.asha)).body.notes.length, 1)
  await app.db.admin.collection('orgpolicies').updateOne({ orgId: ids.orgA }, { $set: { teacherNotes: false } }, { upsert: true })
  const off = await send(T.rao, ids.group, { body: 'Hi' })
  assert.equal(off.status, 403)
  assert.equal(off.body.code, 'POLICY_BLOCKED')
  assert.equal((await sent(T.rao, ids.group)).body.enabled, false)
})
