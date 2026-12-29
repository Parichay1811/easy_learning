// A school and its parents, end to end: the school adds a learner with their parent's email,
// adds a parent for a child, or links a parent it already has; a parent who uses Learnigo is
// linked at once and told on their dashboard, anyone else is invited by email and linked when
// they sign in; a parent who stays signed in for weeks still gets the link; the parent sees
// the child's school, class, teachers and school notices; the school sees who is linked.
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const { start } = require('./harness')

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })
const idToken = (uid, email, name = 'Person') => jwt.sign({ sub: uid, email, email_verified: true, name }, privateKey, { algorithm: 'RS256', keyid: 'test-kid', audience: 'learningo-c9ac4', issuer: 'https://securetoken.google.com/learningo-c9ac4', expiresIn: '1h' })
const oid = () => new mongoose.Types.ObjectId()

let app, A, B
const ids = {}
const P = {}

test.before(async () => {
  app = await start({ env: { TEST_FIREBASE_PUBLIC_KEY: publicKey }, preload: [require.resolve('./fake-firebase')] })
  const orgA = oid(), orgB = oid(), tutor = oid(), group = oid()
  await app.db.admin.collection('organizations').insertMany([
    { _id: orgA, name: 'Sunrise School', adminUid: 'a-1', adminEmail: 'head@sunrise.test', kind: 'institute', status: 'approved' },
    { _id: orgB, name: 'Other School', adminUid: 'a-2', adminEmail: 'head@other.test', kind: 'institute', status: 'approved' },
  ])
  await app.db.superadmin.collection('organizations').insertMany([
    { name: 'Sunrise School', adminOrgId: String(orgA), adminUid: 'a-1', adminEmail: 'head@sunrise.test', status: 'approved', subscriptionPlan: 'free' },
    { name: 'Other School', adminOrgId: String(orgB), adminUid: 'a-2', adminEmail: 'head@other.test', status: 'approved', subscriptionPlan: 'free' },
  ])
  await app.db.admin.collection('tutors').insertOne({ _id: tutor, name: 'Mr Sharma', email: 'sharma@sunrise.test', subject: 'Maths', orgId: orgA, uid: 'g-sharma', authStatus: 'active', status: 'active', batchIds: [group], studentIds: [], subjectIds: [] })
  await app.db.admin.collection('batches').insertOne({ _id: group, name: 'Year 3 Maths', orgId: orgA, tutorIds: [tutor], directTutorIds: [tutor], subjects: [], studentIds: [], status: 'active', archivedAt: null })
  // Mum already uses Learnigo as a parent (and stays signed in); Neha does not yet.
  const mum = oid()
  await app.db.main.collection('parentaccounts').insertOne({ _id: mum, uid: 'p-mum', email: 'mum@home.test', name: 'Priya', plan: 'free' })
  Object.assign(ids, { orgA: String(orgA), orgB: String(orgB), group: String(group), mum: String(mum) })
  A = app.tokens.admin('1', ids.orgA, 'a-1')
  B = app.tokens.admin('2', ids.orgB, 'a-2')
  P.mum = app.tokens.parent(ids.mum, 'mum@home.test')
})
test.after(async () => { if (process.env.SHOW_LOG) console.log(app?.log()); await app?.stop() })

const childrenOf = async (token) => (await app.call('GET', '/api/parent/children', { token })).body.children
const bell = async (token) => (await app.call('GET', '/api/notifications?limit=20', { token })).body.items

test('a school adds a learner with their parent\'s email: a parent on Learnigo is linked once the learner accepts, and told', async () => {
  const r = await app.call('POST', '/api/admin/students', { token: A, body: { name: 'Zara Khan', email: 'zara@kids.test', age: 8, grade: 'Year 3', parentName: 'Priya Khan', parentEmail: 'MUM@home.test' } })
  assert.equal(r.status, 201)
  // SEC-002: the school typed Zara's email, so nothing is shared until Zara accepts.
  assert.equal(r.body.connection, 'waiting_for_learner')
  assert.ok(!(await childrenOf(P.mum)).some((c) => c.email === 'zara@kids.test'), 'not linked before the learner accepts')
  assert.equal(await app.acceptJoins('zara@kids.test'), 1)
  ids.zara = r.body.student._id
  await app.db.admin.collection('batches').updateOne({ _id: new mongoose.Types.ObjectId(ids.group) }, { $addToSet: { studentIds: new mongoose.Types.ObjectId(ids.zara) } })
  await app.db.admin.collection('students').updateOne({ _id: new mongoose.Types.ObjectId(ids.zara) }, { $addToSet: { batchIds: new mongoose.Types.ObjectId(ids.group) } })

  const zara = (await childrenOf(P.mum)).find((c) => c.email === 'zara@kids.test')
  assert.ok(zara, 'the child is on the parent\'s dashboard')
  assert.equal(zara.linkStatus, 'verified')
  assert.equal(zara.verifiedBy, 'school')
  ids.zaraRow = zara._id
  const note = (await bell(P.mum)).find((n) => n.kind === 'link_request' && /Sunrise School added you as Zara Khan's parent/.test(n.title))
  assert.ok(note, 'a notification on the parent\'s dashboard')
  // Told when the school added them, while Zara still had to accept: it says so.
  assert.match(note.body, /Zara Khan still has to accept/)
  // Told once: listing the children again links nothing new.
  await childrenOf(P.mum)
  assert.equal((await bell(P.mum)).filter((n) => /added you as Zara/.test(n.title)).length, 1)
  // The school's record of the parent points at the learner, and the learner at the parent.
  const rec = await app.db.admin.collection('parents').findOne({ email: 'mum@home.test' })
  assert.deepEqual(rec.studentIds.map(String), [ids.zara])
  assert.deepEqual((await app.db.admin.collection('students').findOne({ _id: rec.studentIds[0] })).parentIds.map(String), [String(rec._id)])
})

test('the parent sees the child\'s school, class, teachers and notices from school', async () => {
  const sc = await app.call('GET', `/api/parent/children/${ids.zaraRow}/school`, { token: P.mum })
  assert.equal(sc.status, 200)
  assert.equal(sc.body.schools.length, 1)
  assert.equal(sc.body.schools[0].name, 'Sunrise School')
  assert.equal(sc.body.schools[0].grade, 'Year 3')
  assert.deepEqual(sc.body.schools[0].groups, [{ name: 'Year 3 Maths', teachers: [{ name: 'Mr Sharma', subject: 'Maths' }] }])
  assert.ok(!JSON.stringify(sc.body).includes('sharma@sunrise.test'), 'no teacher email')
  assert.ok(Date.now() - new Date(sc.body.schools[0].addedYou) < 60_000, 'when the school added this parent')
  assert.equal((await app.call('GET', `/api/parent/children/${ids.zaraRow}/school`, { token: app.tokens.parent(String(oid()), 'x@other.test') })).status, 404)

  const ann = await app.call('POST', '/api/announcements', { token: A, body: { title: 'Sports day', body: 'Friday, bring trainers.', audience: { type: 'org' } } })
  assert.equal(ann.status, 201)
  const seen = await app.call('GET', '/api/announcements', { token: P.mum })
  assert.ok(seen.body.items.some((a) => a.title === 'Sports day'), 'school notices reach the linked parent')
})

test('a school adds a parent who is not on Learnigo yet: an invitation, then linked and told when they sign in', async () => {
  const r = await app.call('POST', '/api/admin/parents', { token: A, body: { name: 'Neha Shah', email: 'neha@home.test', studentIds: [ids.zara] } })
  assert.equal(r.status, 201)
  assert.equal(r.body.connection, 'invited')
  assert.deepEqual(r.body.parent.studentIds.map(String), [ids.zara])
  const mail = await app.db.main.collection('outboxes').findOne({ to: 'neha@home.test', kind: 'invite' })
  assert.ok(mail && /Sunrise School invites you/.test(mail.subject) && /Zara Khan/.test(mail.html))
  let list = (await app.call('GET', '/api/admin/parents', { token: A })).body.parents
  assert.equal(list.find((p) => p.email === 'neha@home.test').linkStatus, 'invited')
  assert.equal(list.find((p) => p.email === 'mum@home.test').linkStatus, 'linked')
  assert.deepEqual(list.find((p) => p.email === 'mum@home.test').studentIds.map((x) => x.name), ['Zara Khan'])

  const s = await app.call('POST', '/api/parent/auth/google', { body: { idToken: idToken('uid-neha', 'neha@home.test', 'Neha') } })
  assert.equal(s.status, 200)
  const neha = app.tokens.parent(String(s.body.parent.id), 'neha@home.test')
  assert.equal((await childrenOf(neha)).find((c) => c.email === 'zara@kids.test')?.linkStatus, 'verified')
  assert.ok((await bell(neha)).some((n) => /Sunrise School added you as Zara Khan's parent/.test(n.title)))
  list = (await app.call('GET', '/api/admin/parents', { token: A })).body.parents
  assert.equal(list.find((p) => p.email === 'neha@home.test').linkStatus, 'linked')
})

test('a school links a parent it already has to another child; the same email twice without a child is refused', async () => {
  const kid = await app.call('POST', '/api/admin/students', { token: A, body: { name: 'Omar Khan', email: 'omar@kids.test', age: 6 } })
  assert.equal(kid.status, 201)
  assert.equal(kid.body.connection, undefined, 'no parent given, nothing to connect')
  await app.acceptJoins('omar@kids.test')
  const again = await app.call('POST', '/api/admin/parents', { token: A, body: { name: 'Priya Khan', email: 'mum@home.test' } })
  assert.equal(again.status, 409)
  const link = await app.call('POST', '/api/admin/parents', { token: A, body: { name: 'Priya Khan', email: 'mum@home.test', studentIds: [kid.body.student._id] } })
  assert.equal(link.status, 200)
  assert.equal(link.body.linkedExisting, true)
  assert.equal(link.body.connection, 'linked')
  assert.equal(await app.db.admin.collection('parents').countDocuments({ orgId: new mongoose.Types.ObjectId(ids.orgA), email: 'mum@home.test' }), 1)
  assert.deepEqual((await childrenOf(P.mum)).map((c) => c.name).sort(), ['Omar Khan', 'Zara Khan'])
  // Another school's students are never linked this way.
  const other = await app.call('POST', '/api/admin/students', { token: B, body: { name: 'Elsewhere Kid', email: 'else@kids.test' } })
  const sneaky = await app.call('POST', '/api/admin/parents', { token: A, body: { name: 'Priya Khan', email: 'mum@home.test', studentIds: [other.body.student._id] } })
  assert.equal(sneaky.status, 409, 'not one of this school\'s students: nothing to link')
  assert.ok(!(await childrenOf(P.mum)).some((c) => c.email === 'else@kids.test'))
})

test('the school app adds one parent by email: invited, linked on sign-in, and only for its own students', async () => {
  const add = (token, body) => app.call('POST', '/api/admin/people/parents', { token, body })
  const r = await add(A, { name: 'Ravi Shah', email: 'Ravi@Home.test', studentId: ids.zara })
  assert.equal(r.status, 201)
  assert.equal(r.body.connection, 'invited')
  assert.equal(r.body.child, 'Zara Khan')
  const row = (await app.call('GET', '/api/admin/invites', { token: A })).body.parents.find((p) => p.email === 'ravi@home.test')
  assert.equal(row.status, 'invited')
  assert.deepEqual(row.children, ['Zara Khan'])
  const s = await app.call('POST', '/api/parent/auth/google', { body: { idToken: idToken('uid-ravi', 'ravi@home.test', 'Ravi') } })
  const ravi = app.tokens.parent(String(s.body.parent.id), 'ravi@home.test')
  assert.equal((await childrenOf(ravi)).find((c) => c.email === 'zara@kids.test')?.linkStatus, 'verified')

  assert.equal((await add(A, { email: 'nope', studentId: ids.zara })).status, 400)
  assert.equal((await add(A, { email: 'x@home.test' })).status, 400)
  assert.equal((await add(B, { email: 'x@home.test', studentId: ids.zara })).status, 404, "another school's student")
  assert.equal(await app.db.admin.collection('parents').countDocuments({ email: 'x@home.test' }), 0)
})

test('a parent who stays signed in gets the link when the school adds them later (the import, no invitation)', async () => {
  // Dad signed in weeks ago and has stayed signed in: no new sign-in will run the school links.
  const dad = oid()
  await app.db.main.collection('parentaccounts').insertOne({ _id: dad, uid: 'p-dad', email: 'dad@home.test', name: 'Arun', plan: 'free' })
  const D = app.tokens.parent(String(dad), 'dad@home.test')
  // The other school imports Lina with Dad's email (a parent record only, no invitation yet).
  const lina = await app.call('POST', '/api/admin/students', { token: B, body: { name: 'Lina Park', email: 'lina@kids.test' } })
  await app.acceptJoins('lina@kids.test')
  await app.db.admin.collection('parents').insertOne({ name: 'Arun', email: 'dad@home.test', orgId: new mongoose.Types.ObjectId(ids.orgB), studentIds: [new mongoose.Types.ObjectId(lina.body.student._id)], status: 'active' })
  // Opening the dashboard (the children list) links her, and the bell says so.
  const kids = await childrenOf(D)
  assert.equal(kids.find((c) => c.email === 'lina@kids.test')?.verifiedBy, 'school')
  assert.ok((await bell(D)).some((n) => /Other School added you as Lina Park's parent/.test(n.title)))
  assert.equal((await app.call('GET', '/api/admin/parents', { token: B })).body.parents.find((p) => p.email === 'dad@home.test').linkStatus, 'linked')
})

// ── Told once for every child a school adds them to, and removed again ───────
const uniq = () => new mongoose.Types.ObjectId()
async function newParent(name) {
  const id = uniq()
  const email = `${name.toLowerCase()}@home.test`
  await app.db.main.collection('parentaccounts').insertOne({ _id: id, uid: `p-${name}`, email, name, plan: 'free' })
  return { id: String(id), email, token: app.tokens.parent(String(id), email) }
}
async function newStudent(token, name, { accept = true, email } = {}) {
  const mail = email === undefined ? `${name.toLowerCase().replace(/ /g, '.')}@kids.test` : email
  const r = await app.call('POST', '/api/admin/students', { token, body: { name, ...(mail ? { email: mail } : {}), age: 8, grade: 'Year 3' } })
  assert.equal(r.status, 201)
  if (mail && accept) await app.acceptJoins(mail)
  return { id: r.body.student._id, email: mail }
}
const add = (token, email, studentId) => app.call('POST', '/api/admin/people/parents', { token, body: { email, studentId } })
const remove = (token, parentId, studentId) => app.call('DELETE', `/api/admin/people/parents/${parentId}${studentId ? `?studentId=${studentId}` : ''}`, { token })
const added = async (p, child) => (await bell(p.token)).filter((n) => n.title.endsWith(`School added you as ${child}'s parent`))
const listed = async (p) => (await app.call('GET', '/api/parent/children', { token: p.token })).body
const invites = async (token) => (await app.call('GET', '/api/admin/invites', { token })).body.parents

test('a parent who already follows the child is told too, once, and sees which school added them', async () => {
  const p = await newParent('Ines')
  const kid = await newStudent(A, 'Leo Silva')
  await app.db.main.collection('children').insertOne({ _id: uniq(), parentId: new mongoose.Types.ObjectId(p.id), name: 'Leo', age: 8, email: kid.email, linkStatus: 'verified', verifiedBy: 'child_code', verifiedAt: new Date(), createdAt: new Date(), updatedAt: new Date() })
  // At the same moment as the parent's own dashboard asks: still told once.
  const [r] = await Promise.all([add(A, p.email, kid.id), listed(p), listed(p)])
  assert.equal(r.body.connection, 'linked')
  assert.equal((await added(p, 'Leo Silva')).length, 1)
  const d = await listed(p)
  assert.equal(d.children.length, 1)
  assert.deepEqual(d.schools.map((x) => [x.school, x.child, x.childId, x.className, x.state]), [['Sunrise School', 'Leo Silva', d.children[0]._id, 'Year 3', 'linked']])
  assert.ok(Date.now() - new Date(d.schools[0].addedAt) < 60_000)
  // Adding the same parent again, or another sign-in, says nothing new.
  await add(A, p.email, kid.id)
  await app.call('POST', '/api/parent/auth/google', { body: { idToken: idToken('p-Ines', p.email, 'Ines') } })
  assert.equal((await added(p, 'Leo Silva')).length, 1)
  // Removed: the link they made with a code stays, and they are told.
  const row = (await invites(A)).find((x) => x.email === p.email)
  assert.deepEqual(row.kids, [{ studentId: kid.id, name: 'Leo Silva', state: 'linked' }])
  assert.deepEqual((await remove(A, row.parentId)).body, { success: true, removed: 1, unlinked: 0, left: 0 })
  const after = await listed(p)
  assert.equal(after.children[0].linkStatus, 'verified')
  assert.deepEqual(after.schools, [])
  assert.match((await bell(p.token)).find((n) => /removed you as Leo Silva's parent/.test(n.title)).body, /You can still follow/)
})

test('a child without an email, or still to accept: the parent is told and sees who added them', async () => {
  const p = await newParent('Omid')
  const none = await newStudent(A, 'Nora Azad', { email: '' })
  const wait = await newStudent(A, 'Sami Azad', { accept: false })
  assert.equal((await add(A, p.email, none.id)).body.connection, 'needs_child_email')
  assert.equal((await add(A, p.email, wait.id)).body.connection, 'waiting_for_learner')
  assert.match((await added(p, 'Nora Azad'))[0].body, /has to add Nora Azad's email/)
  assert.match((await added(p, 'Sami Azad'))[0].body, /has to accept/)
  let d = await listed(p)
  assert.equal(d.children.length, 0)
  assert.deepEqual(d.schools.map((x) => [x.child, x.state, x.childId, x.className]), [['Nora Azad', 'needs_child_email', null, ''], ['Sami Azad', 'waiting_for_learner', null, '']])
  assert.ok(!JSON.stringify(d).includes(wait.email), 'the address the learner has not confirmed is not shown')
  // The school's list does not say "linked" before it is true.
  const row = (await invites(A)).find((x) => x.email === p.email)
  assert.equal(row.status, 'not_invited')
  assert.deepEqual(row.kids.map((k) => k.state), ['needs_child_email', 'waiting_for_learner'])
  // Sami accepts: linked, and still told only once.
  await app.acceptJoins(wait.email)
  d = await listed(p)
  assert.deepEqual(d.children.map((c) => [c.name, c.linkStatus]), [['Sami Azad', 'verified']])
  assert.equal((await added(p, 'Sami Azad')).length, 1)
  assert.equal((await added(p, 'Nora Azad')).length, 1)
})

test('the student import tells parents who already have a login', async () => {
  const p = await newParent('Kemal')
  const form = new FormData()
  form.append('file', new Blob([`Name,Email,Grade,Parent email\nEla Demir,ela@kids.test,3,${p.email}\n`], { type: 'text/csv' }), 'kids.csv')
  const up = await (await fetch(`${app.url}/api/admin/import/upload`, { method: 'POST', headers: { Authorization: `Bearer ${A}` }, body: form })).json()
  const done = await app.call('POST', `/api/admin/import/${up.importId}/commit`, { token: A, body: { kind: 'students', mapping: up.mapping } })
  assert.equal(done.status, 200)
  for (let i = 0; i < 40 && !(await added(p, 'Ela Demir')).length; i++) await new Promise((r) => setTimeout(r, 50))
  assert.equal((await added(p, 'Ela Demir')).length, 1)
})

test('removing a parent: one child, then all; another school cannot; adding again links again', async () => {
  const p = await newParent('Vera')
  const a = await newStudent(A, 'Ada Novak')
  const b = await newStudent(A, 'Ben Novak')
  await add(A, p.email, a.id)
  await add(A, p.email, b.id)
  const row = (await invites(A)).find((x) => x.email === p.email)
  assert.equal(row.status, 'linked')
  const status = async () => Object.fromEntries((await listed(p)).children.map((c) => [c.name, c.linkStatus]))
  assert.deepEqual(await status(), { 'Ada Novak': 'verified', 'Ben Novak': 'verified' })
  // Not by another school, not for a child who is not theirs, not with a bad id.
  assert.equal((await remove(B, row.parentId)).status, 404)
  assert.equal((await remove(A, row.parentId, ids.zara)).status, 404)
  assert.equal((await remove(A, 'nope')).status, 404)
  assert.deepEqual(await status(), { 'Ada Novak': 'verified', 'Ben Novak': 'verified' })

  assert.deepEqual((await remove(A, row.parentId, a.id)).body, { success: true, removed: 1, unlinked: 1, left: 1 })
  assert.deepEqual(await status(), { 'Ada Novak': 'revoked', 'Ben Novak': 'verified' })
  const child = await app.db.main.collection('children').findOne({ email: a.email })
  assert.equal(child.revokedBy, 'school')
  assert.equal((await app.call('GET', `/api/parent/children/${child._id}/school`, { token: p.token })).status, 403)
  assert.deepEqual((await app.db.admin.collection('students').findOne({ email: a.email })).parentIds, [])
  assert.match((await bell(p.token)).find((n) => n.title === "Sunrise School removed you as Ada Novak's parent").body, /don't see Ada Novak's learning/)
  assert.deepEqual((await invites(A)).find((x) => x.email === p.email).children, ['Ben Novak'])

  assert.equal((await remove(A, row.parentId)).body.left, 0)
  assert.deepEqual(await status(), { 'Ada Novak': 'revoked', 'Ben Novak': 'revoked' })
  assert.equal((await invites(A)).some((x) => x.email === p.email), false)
  assert.equal((await app.call('GET', '/api/admin/parents', { token: A })).body.parents.some((x) => x.email === p.email), false)
  assert.equal((await app.db.admin.collection('parents').findOne({ email: p.email })).status, 'inactive')
  assert.equal(await app.db.admin.collection('parentinvites').countDocuments({ email: p.email }), 0)
  assert.equal(await app.db.main.collection('auditevents').countDocuments({ action: 'parents.remove', targetId: row.parentId }), 2)
  assert.equal((await remove(A, row.parentId)).status, 404, 'already gone')

  // Added again: the link the school ended is back, and the parent is told again.
  assert.equal((await add(A, p.email, a.id)).body.connection, 'linked')
  assert.deepEqual(await status(), { 'Ada Novak': 'verified', 'Ben Novak': 'revoked' })
  assert.equal((await added(p, 'Ada Novak')).length, 2)
})

test('a link the parent or the learner stopped stays off when the school adds them again', async () => {
  const p = await newParent('Tom')
  const kid = await newStudent(A, 'Kim Lund')
  await add(A, p.email, kid.id)
  const c = (await listed(p)).children[0]
  assert.equal((await app.call('POST', `/api/parent/children/${c._id}/revoke`, { token: p.token })).status, 200)
  const row = (await invites(A)).find((x) => x.email === p.email)
  assert.deepEqual([row.status, row.kids[0].state], ['not_invited', 'ended'])
  await remove(A, row.parentId)
  assert.equal((await add(A, p.email, kid.id)).body.connection, 'ended')
  const d = await listed(p)
  assert.equal(d.children[0].linkStatus, 'revoked')
  assert.equal(d.schools[0].state, 'ended')
  assert.match((await added(p, 'Kim Lund'))[0].body, /was stopped before/)
})

test('two schools list the same parent and child: removing at one keeps the link of the other', async () => {
  const p = await newParent('Rosa')
  const one = await newStudent(A, 'Pia Costa')
  const two = await newStudent(B, 'Pia Costa')
  await add(A, p.email, one.id)
  await add(B, p.email, two.id)
  assert.equal((await added(p, 'Pia Costa')).length, 2, 'each school said so once')
  const row = (await invites(A)).find((x) => x.email === p.email)
  assert.equal((await remove(A, row.parentId)).body.unlinked, 0)
  const d = await listed(p)
  assert.equal(d.children[0].linkStatus, 'verified')
  assert.deepEqual(d.schools.map((x) => x.school), ['Other School'])
})

test('staff limited to a unit remove a parent only for the children there', async () => {
  const p = await newParent('Hugo')
  const orgId = new mongoose.Types.ObjectId(ids.orgA)
  const [u1, u2, office, coord] = [uniq(), uniq(), uniq(), uniq()]
  await app.db.admin.collection('orgunits').insertMany([u1, u2].map((_id, i) => ({ _id, orgId, parentId: null, type: 'grade', name: `Grade ${i + 1}`, path: `/${_id}/`, depth: 0, order: i })))
  await app.db.admin.collection('orgstaffs').insertMany([
    { _id: office, orgId, email: 'office@sunrise.test', name: 'Office', role: 'office', unitIds: [u1], subjects: [], status: 'active' },
    { _id: coord, orgId, email: 'coord@sunrise.test', name: 'Coord', role: 'coordinator', unitIds: [], subjects: [], status: 'active' },
  ])
  const staff = app.tokens.staff('9', ids.orgA, String(office), 'office', 'office@sunrise.test')
  const a = await newStudent(A, 'Mia Roux')
  const b = await newStudent(A, 'Max Roux')
  const setUnit = (s, unitId) => app.db.admin.collection('students').updateOne({ _id: new mongoose.Types.ObjectId(s.id) }, { $set: { unitId } })
  await setUnit(a, u1); await setUnit(b, u2)
  await add(A, p.email, b.id)
  const id = (await invites(A)).find((x) => x.email === p.email).parentId
  assert.equal((await remove(staff, id)).status, 404, 'no child of theirs in this unit')
  await add(A, p.email, a.id)
  assert.equal((await listed(p)).schools.find((x) => x.child === 'Mia Roux').className, 'Grade 1')
  assert.equal((await remove(staff, id, b.id)).status, 404)
  assert.equal((await remove(app.tokens.staff('10', ids.orgA, String(coord), 'coordinator', 'coord@sunrise.test'), id)).status, 403)
  assert.deepEqual((await invites(staff)).find((x) => x.email === p.email).children, ['Mia Roux'])
  assert.deepEqual((await remove(staff, id)).body, { success: true, removed: 1, unlinked: 1, left: 1 })
  assert.deepEqual((await invites(A)).find((x) => x.email === p.email).children, ['Max Roux'])
})
