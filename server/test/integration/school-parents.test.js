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
  const note = (await bell(P.mum)).find((n) => n.kind === 'link_request' && /Sunrise School connected you to Zara Khan/.test(n.title))
  assert.ok(note, 'a notification on the parent\'s dashboard')
  assert.equal(note.link, `/parent-dashboard?tab=school&child=${zara._id}`)
  // Told once: listing the children again links nothing new.
  await childrenOf(P.mum)
  assert.equal((await bell(P.mum)).filter((n) => /connected you to Zara/.test(n.title)).length, 1)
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
  assert.ok((await bell(neha)).some((n) => /Sunrise School connected you to Zara Khan/.test(n.title)))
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
  assert.ok((await bell(D)).some((n) => /Other School connected you to Lina Park/.test(n.title)))
  assert.equal((await app.call('GET', '/api/admin/parents', { token: B })).body.parents.find((p) => p.email === 'dad@home.test').linkStatus, 'linked')
})
