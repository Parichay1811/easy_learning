// "What remains" (CMP-001 follow-up): for one deletion request, every collection in all three
// databases that still holds data for its subject, a learner, a parent, a teacher, a school
// admin, a staff member or a whole organisation. The super admin queue shows it, and a delete
// request cannot be closed while any count is above 0 (controllers/superadmin/supportController.js).
// There is no legal-hold concept in Learnigo: what the law makes us keep (invoices) is kept under
// a pseudonym and so no longer holds the subject.
//
//   resolveSubject(request)   who the request is about: their emails, account ids, role keys,
//                             organisation ids, support-chat ids. Read from the live data, so it
//                             is called BEFORE an erasure (afterwards the request is pseudonymised).
//   whatRemains(subject, { excludeRequestId })
//                             -> [{ db, collection, count }] for every collection that can hold
//                             this kind of subject (a 0 means checked and empty)
//   summarise(list)           -> { checkedAt, collections, records, remaining: [...], clean, sha256 }
//
// Which field can hold what follows docs/DATA-MAP.md. The needles are typed so that a person's
// OTHER accounts are not mistaken for the one being erased: a teacher who is also a school
// admin keeps that admin account, so a teacher's email is only looked for in teacher rows
// (`teacherEmail`), never in admin rows. test/integration/erasure.test.js checks this list
// against a scan of every document of every collection, before and after each erasure.
const crypto = require('crypto')
const mongoose = require('mongoose')
const { lower, uniq, escapeRx, isObjectId, mentions } = require('./common')

// Kinds of needle:
//   id            account and record ids (strings; matched as strings and as ObjectIds)
//   key           role keys "<role>:<id>" (notifications, messages, announcements)
//   email         an email held in records about anyone (outbox, codes, link requests, requests)
//   emailI        the same, matched case-insensitively (free-form fields typed by people)
//   learnerEmail  where only a learner's email can be (learning data, rosters, attempts)
//   parentEmail   a school's parent rows and guardian invitations
//   teacherEmail  teacher rows; staffEmail: school staff rows
//   org, saOrg    organisation ids in the admin and the super admin database
//   chatUid       the Google sign-in id that keys a support chat
//   retryKey      "<email>|<route>|<id>" retry keys (learners)
//   importRows    an email anywhere in an uploaded roster waiting to be imported
const BANKS = ['listenenglishes', 'listenmaths', 'listensciences', 'readenglishes', 'readmaths', 'readsciences', 'speakenglishes', 'speakmaths', 'speaksciences', 'writeenglishes', 'writemaths', 'writesciences']
const LEARNING = ['studentanswers', 'studentrounds', 'studentactivities', 'studentachievements', 'arsessions', 'learnerdays', 'learnerprofiles', 'skillmasteries', 'learningdecisions', 'puppystates', 'playerstates', 'playercards', 'socialawards', 'shortsinterests', 'linkcodes']

const MAP = [
  // ── main ──
  ['main', 'users', { email: 'learnerEmail', _id: 'id' }],
  ['main', 'managedlearners', { email: 'learnerEmail', _id: 'id', createdById: 'id', orgId: 'org' }],
  ...LEARNING.map((c) => ['main', c, { email: 'learnerEmail' }]),
  ['main', 'learningevents', { email: 'learnerEmail', orgId: 'org' }],
  ['main', 'friendships', { emails: 'learnerEmail', 'approvals.byId': 'id' }],
  ['main', 'buddymatches', { emails: 'learnerEmail' }],
  ['main', 'peercheers', { from: 'learnerEmail', to: 'learnerEmail' }],
  ['main', 'teammatches', { emails: 'learnerEmail', orgId: 'org', createdByTutorId: 'id', batchId: 'id' }],
  ['main', 'idempotencykeys', { key: 'retryKey' }],
  ['main', 'emailcodes', { email: 'email' }],
  ['main', 'parentaccounts', { _id: 'id' }],
  ['main', 'children', { email: 'learnerEmail', _id: 'id', parentId: 'id', invitedByParentId: 'id', managedLearnerId: 'id', 'consentHistory.by': 'emailI' }],
  ['main', 'cheers', { learnerEmail: 'learnerEmail', fromParentId: 'id' }],
  ['main', 'guardianinvites', { learnerEmail: 'learnerEmail', email: 'parentEmail', fromParentId: 'id', fromChildId: 'id' }],
  ['main', 'reportshares', { learnerEmail: 'learnerEmail', parentId: 'id', childId: 'id' }],
  ['main', 'linkrequests', { fromId: 'id', fromEmail: 'email', toEmail: 'email', childId: 'id', orgId: 'org', groupId: 'id' }],
  ['main', 'threads', { 'participants.key': 'key', orgId: 'org', childId: 'id', studentId: 'id' }],
  ['main', 'messages', { senderKey: 'key', orgId: 'org' }],
  ['main', 'classnotes', { email: 'learnerEmail', tutorId: 'id', studentId: 'id', orgId: 'org', groupId: 'id' }],
  ['main', 'messageflags', { reporterKey: 'key', senderKey: 'key', orgId: 'org' }],
  ['main', 'announcements', { authorKey: 'key', orgId: 'org' }],
  ['main', 'announcementreceipts', { to: 'key', announcementId: 'id' }],
  ['main', 'notifications', { to: 'key' }],
  ['main', 'notificationprefs', { owner: 'key' }],
  ['main', 'outboxes', { to: 'email' }],
  ['main', 'jobruns', { recipient: ['key', 'email'] }],
  ['main', 'consentrecords', { subjectEmail: 'learnerEmail', byId: 'id', childId: 'id', studentId: 'id', orgId: 'org' }],
  ['main', 'datarequests', { subjectEmail: 'email', subjectId: ['id', 'email', 'org'], requestedById: 'id', orgId: 'org' }],
  ['main', 'auditevents', { actorId: 'id', actorEmail: 'emailI', targetId: ['id', 'email', 'org'], orgId: 'org' }],
  ['main', 'apikeys', { orgId: 'org', createdBy: 'key' }],
  ...BANKS.map((c) => ['main', c, { submittedBy: 'id', orgId: 'org' }]),
  ['main', 'questionrevisions', { editedBy: 'id', questionId: 'id' }],
  // ── admin ──
  ['admin', 'organizations', { _id: 'org' }],
  ['admin', 'orgadmins', { _id: 'id', orgId: 'org' }],
  ['admin', 'orgstaffs', { _id: 'id', email: 'staffEmail', orgId: 'org', invitedBy: 'emailI' }],
  ['admin', 'tutors', { _id: 'id', email: 'teacherEmail', orgId: 'org', studentIds: 'id' }],
  ['admin', 'teacherprofiles', { tutorId: 'id', orgId: 'org' }],
  ['admin', 'students', { email: 'learnerEmail', pendingEmail: 'learnerEmail', orgId: 'org', tutorIds: 'id', parentIds: 'id' }],
  ['admin', 'parents', { _id: 'id', email: 'parentEmail', orgId: 'org', invitedByTutorId: 'id', studentIds: 'id' }],
  ['admin', 'parentinvites', { email: 'parentEmail', parentId: 'id', orgId: 'org' }],
  ['admin', 'batches', { orgId: 'org', tutorIds: 'id', directTutorIds: 'id', 'subjects.teacherIds': 'id', createdByTutorId: 'id', studentIds: 'id' }],
  ['admin', 'teachernotes', { orgId: 'org', tutorId: 'id', studentId: 'id' }],
  ['admin', 'studentmoves', { orgId: 'org', studentId: 'id', by: 'emailI' }],
  ['admin', 'consentrecords', { orgId: 'org', studentId: 'id', recordedBy: 'emailI' }],
  ['admin', 'importsessions', { orgId: 'org', createdBy: 'emailI', rows: 'importRows' }],
  ['admin', 'orgunits', { orgId: 'org' }],
  ['admin', 'academicyears', { orgId: 'org' }],
  ['admin', 'subjects', { orgId: 'org' }],
  ['admin', 'orgpolicies', { orgId: 'org' }],
  ['admin', 'tests', { orgId: 'org', ownerTutorId: 'id' }],
  ['admin', 'testassignments', { orgId: 'org', ownerTutorId: 'id', studentIds: 'id', excludedStudentIds: 'id' }],
  ['admin', 'testattempts', { orgId: 'org', studentEmail: 'learnerEmail', 'items.manual.markedBy': 'id' }],
  ['admin', 'questioncollections', { orgId: 'org', ownerTutorId: 'id' }],
  // ── superadmin ──
  ['superadmin', 'organizations', { _id: 'saOrg', adminOrgId: 'org' }],
  ['superadmin', 'subscriptions', { ownerId: ['id', 'org'], saOrgId: 'saOrg' }],
  ['superadmin', 'contactmessages', { _id: 'id', email: 'emailI' }],
  ['superadmin', 'parentchatmessages', { parentUid: 'chatUid' }],
  ['superadmin', 'chatmessages', { adminUid: 'chatUid' }],
  ['superadmin', 'supportthreads', { ref: ['chatUid', 'id'] }],
  ['superadmin', 'actordays', { id: 'id', orgId: 'org' }],
  ['superadmin', 'sessionrevocations', { id: 'id' }],
  ['superadmin', 'viewassessions', { targetId: 'id', targetEmail: 'emailI', orgId: 'org' }],
  ['superadmin', 'questionuploadbatches', { orgId: 'org', submittedByTutorId: 'id', reviewedBy: ['id', 'emailI'], 'reviewNotes.by': 'emailI' }],
  ['superadmin', 'publicquestionsubmissions', { orgId: 'org', authorTutorId: 'id' }],
  // featureflags and globalsettings are keyed by organisation inside a free-form value: see below.
]
// Not checked, because they never hold a customer: counters, sitevisitdays (counts only),
// staffs, staffsessions, jobruns (superadmin), platformweeks, incidents, planoverrides.

const KINDS = ['id', 'key', 'email', 'emailI', 'learnerEmail', 'parentEmail', 'teacherEmail', 'staffEmail', 'org', 'saOrg', 'chatUid']
const empty = () => Object.fromEntries(KINDS.map((k) => [k, new Set()]))
function add(s, kind, values) {
  for (const v of [].concat(values)) {
    if (v == null || v === '') continue
    const str = String(v)
    s[kind].add(/Email|^email/.test(kind) ? lower(str) : str)
  }
  return s
}
function merge(into, from) {
  for (const k of KINDS) for (const v of from[k]) into[k].add(v)
  return into
}

const conns = () => ({ main: mongoose.connection, admin: require('../../db/adminDb'), superadmin: require('../../db/superAdminDb') })
const m = (p) => require(`../../models/${p}`)
const oid = (id) => (isObjectId(id) ? new mongoose.Types.ObjectId(String(id)) : null)

// ── Who a request is about ───────────────────────────────────────────────────
// Every resolver mirrors what its erasure in services/erasure/accounts.js or
// services/dataRights.js removes, so a clean erasure leaves a clean check.
async function contactIds(s, emails) {
  if (!emails.length) return
  const rows = await m('ContactMessage').find({ email: { $in: emails.map(anchored) } }).select('_id').lean()
  add(s, 'id', rows.map((r) => r._id))
}

async function learner(email) {
  const e = lower(email)
  const s = empty()
  if (!e) return s
  const [user, managed, links] = await Promise.all([
    m('User').findOne({ email: e }).select('_id').lean(), m('ManagedLearner').find({ email: e }).select('_id').lean(), m('Child').find({ email: e }).select('_id').lean(),
  ])
  s.accounts = [user?._id, ...managed.map((x) => x._id)].filter(Boolean).map(String)
  const ids = [e, ...s.accounts, ...links.map((x) => x._id)].map(String)
  add(s, 'id', ids)
  add(s, 'key', ids.map((id) => `student:${id}`))
  add(s, 'email', e); add(s, 'emailI', e); add(s, 'learnerEmail', e)
  await contactIds(s, [e])
  return s
}

async function parent(parentId) {
  const s = empty()
  const id = oid(parentId)
  if (!id) return add(s, 'id', parentId)
  const p = await m('ParentAccount').findById(id).lean()
  const email = lower(p?.email)
  const links = await m('Child').find({ parentId: id }).select('_id email managedLearnerId').lean()
  add(s, 'id', [id, ...links.map((c) => c._id)])
  add(s, 'key', `parent:${id}`)
  if (p?.uid) add(s, 'chatUid', p.uid)
  if (email) {
    add(s, 'email', email); add(s, 'emailI', email); add(s, 'parentEmail', email)
    add(s, 'id', (await m('admin/Parent').find({ email }).select('_id').lean()).map((r) => r._id))
    await contactIds(s, [email])
  }
  // A picture-login child only this parent looks after, with no school, is erased with them.
  for (const c of links.filter((x) => x.managedLearnerId)) {
    const others = await m('Child').exists({ email: c.email, parentId: { $ne: id } })
    const school = await m('admin/Student').exists({ email: c.email })
    if (!others && !school) merge(s, await learner(c.email))
  }
  return s
}

async function teacher(email) {
  const e = lower(email)
  const s = empty()
  if (!e) return s
  const tutors = await m('admin/Tutor').find({ email: e }).select('_id orgId uid').lean()
  const solos = await m('admin/Organization').find({ _id: { $in: tutors.map((t) => t.orgId) }, kind: 'solo' }).select('_id').lean()
  for (const o of solos) merge(s, await organisation(o._id))
  const leftover = await m('admin/OrgAdmin').find({ email: e, orgId: null }).select('_id uid').lean()
  const ids = [...tutors, ...leftover].map((x) => String(x._id))
  s.accounts = ids
  add(s, 'id', ids)
  add(s, 'key', [...tutors.map((t) => `teacher:${t._id}`), ...leftover.map((a) => `teacher:${a._id}`), ...leftover.map((a) => `admin:${a._id}`)])
  add(s, 'chatUid', [...tutors, ...leftover].map((x) => x.uid))
  add(s, 'email', e); add(s, 'emailI', e); add(s, 'teacherEmail', e)
  await contactIds(s, [e])
  return s
}

async function admin(adminId) {
  const s = empty()
  const a = oid(adminId) && await m('admin/OrgAdmin').findById(oid(adminId)).select('_id email uid').lean()
  if (!a) return add(s, 'id', adminId)
  add(s, 'id', a._id)
  add(s, 'key', [`admin:${a._id}`, `staff:${a._id}`])
  add(s, 'chatUid', a.uid)
  const e = lower(a.email)
  if (e) { add(s, 'email', e); add(s, 'emailI', e); await contactIds(s, [e]) }
  return s
}

async function staff(email) {
  const e = lower(email)
  const s = empty()
  if (!e) return s
  const rows = await m('admin/OrgStaff').find({ email: e }).select('_id uid').lean()
  const signIn = await m('admin/OrgAdmin').find({ email: e, orgId: null }).select('_id uid').lean()
  const ids = [...rows, ...signIn].map((r) => String(r._id))
  s.accounts = ids
  add(s, 'id', ids)
  add(s, 'key', [...ids.map((id) => `staff:${id}`), ...ids.map((id) => `admin:${id}`)])
  add(s, 'chatUid', [...rows, ...signIn].map((r) => r.uid))
  add(s, 'email', e); add(s, 'emailI', e); add(s, 'staffEmail', e)
  await contactIds(s, [e])
  return s
}

// The organisation in both databases, its roster, groups, announcements and questions, and
// the people whose only workspace it is (someone who also works elsewhere keeps that account).
async function organisation(orgId) {
  const s = empty()
  const id = oid(orgId)
  if (!id) return add(s, 'org', orgId)
  const str = String(id)
  const notHere = { $ne: id }
  add(s, 'org', str)
  const org = await m('admin/Organization').findById(id).select('adminUid').lean()
  if (org?.adminUid) add(s, 'chatUid', org.adminUid)
  add(s, 'saOrg', (await m('superadmin/Organization').find({ adminOrgId: str }).select('_id').lean()).map((o) => o._id))

  const [students, batches, announcements] = await Promise.all([
    m('admin/Student').find({ orgId: id }).select('_id').lean(), m('admin/Batch').find({ orgId: id }).select('_id').lean(), m('comms/Announcement').find({ orgId: str }).select('_id').lean(),
  ])
  add(s, 'id', [...students, ...batches, ...announcements].map((x) => x._id))
  const { questionModels } = require('../../utils/questionModels')
  for (const M of Object.values(questionModels).flatMap((bySubject) => Object.values(bySubject))) {
    add(s, 'id', (await M.find({ orgId: str }).select('_id').lean()).map((q) => q._id))
  }

  for (const t of await m('admin/Tutor').find({ orgId: id }).select('_id email uid').lean()) {
    add(s, 'id', t._id); add(s, 'key', `teacher:${t._id}`)
    if (!(await m('admin/Tutor').exists({ email: t.email, orgId: notHere }))) {
      add(s, 'email', t.email); add(s, 'emailI', t.email); add(s, 'teacherEmail', t.email); add(s, 'chatUid', t.uid)
    }
  }
  for (const a of await m('admin/OrgAdmin').find({ orgId: id }).select('_id email uid').lean()) {
    add(s, 'id', a._id); add(s, 'key', `admin:${a._id}`); add(s, 'chatUid', a.uid)
    const elsewhere = (await m('admin/Tutor').exists({ email: a.email, orgId: notHere })) || (await m('admin/OrgStaff').exists({ email: a.email, orgId: notHere }))
    if (!elsewhere && a.email) { add(s, 'email', a.email); add(s, 'emailI', a.email) }
  }
  for (const st of await m('admin/OrgStaff').find({ orgId: id }).select('_id email').lean()) {
    add(s, 'id', st._id)
    if (!(await m('admin/OrgStaff').exists({ email: st.email, orgId: notHere }))) merge(s, await staff(st.email))
  }
  // Picture-login children the school made, with no family: erased with it.
  for (const ml of await m('ManagedLearner').find({ orgId: str }).select('email').lean()) {
    if (!(await m('Child').exists({ email: ml.email }))) merge(s, await learner(ml.email))
  }
  return s
}

// The subject of a data request (requests made before subjectType existed are learners).
async function resolveSubject(r) {
  const type = r.subjectType || 'learner'
  let s
  switch (type) {
    case 'learner': s = await learner(r.subjectEmail); break
    case 'parent': s = await parent(r.subjectId); break
    case 'teacher': s = await teacher(r.subjectId || r.subjectEmail); break
    case 'admin': s = await admin(r.subjectId); break
    case 'staff': s = await staff(r.subjectId || r.subjectEmail); break
    case 'org': s = await organisation(r.subjectId); break
    default: throw new Error(`Unknown subject type ${type}`)
  }
  s.type = type
  return s
}

// ── The check ────────────────────────────────────────────────────────────────
function anchored(e) { return new RegExp(`^${escapeRx(lower(e))}$`, 'i') }
const asIds = (set) => [...set].flatMap((v) => (isObjectId(v) ? [v, new mongoose.Types.ObjectId(v)] : [v]))

function values(s, kind) {
  switch (kind) {
    case 'id': case 'org': case 'saOrg': return asIds(s[kind])
    case 'emailI': return [...s.emailI].map(anchored)
    case 'retryKey': return [...s.learnerEmail].map((e) => new RegExp(`^${escapeRx(e)}\\|`))
    case 'importRows': return []
    default: return [...s[kind]]
  }
}

function filterFor(s, fields) {
  const or = []
  for (const [field, kinds] of Object.entries(fields)) {
    for (const kind of [].concat(kinds)) {
      if (kind === 'importRows') {
        const all = uniq([...s.email, ...s.learnerEmail, ...s.parentEmail, ...s.teacherEmail, ...s.staffEmail])
        if (all.length) or.push({ [field]: { $elemMatch: { $elemMatch: { $in: all.map((e) => new RegExp(escapeRx(e), 'i')) } } } })
        continue
      }
      const v = values(s, kind)
      if (v.length) or.push({ [field]: { $in: v } })
    }
  }
  return or.length ? { $or: or } : null
}

async function whatRemains(s, { excludeRequestId = null } = {}) {
  const c = conns()
  const out = []
  for (const [db, collection, fields] of MAP) {
    const f = filterFor(s, fields)
    if (!f) continue
    if (collection === 'datarequests' && excludeRequestId) f._id = { $ne: oid(excludeRequestId) }
    let count = 0
    try { count = await c[db].db.collection(collection).countDocuments(f) } catch { count = 0 }
    out.push({ db, collection, count })
  }
  // Settings keyed by organisation inside free-form values.
  const orgs = [...s.org, ...s.saOrg]
  if (orgs.length) {
    const flags = await c.superadmin.db.collection('featureflags').countDocuments({ $or: orgs.map((k) => ({ [`orgs.${k}`]: { $exists: true } })) })
    out.push({ db: 'superadmin', collection: 'featureflags', count: flags })
    let settings = 0
    for await (const g of c.superadmin.db.collection('globalsettings').find({}, { projection: { value: 1 } })) if (mentions(g.value, orgs)) settings++
    out.push({ db: 'superadmin', collection: 'globalsettings', count: settings })
  }
  return out
}

// `footprint` keeps every collection checked (with its 0), so the queue can still show the
// check once the request no longer names its subject.
function summarise(list, at = new Date()) {
  const remaining = list.filter((x) => x.count > 0)
  return {
    checkedAt: at.toISOString(),
    collections: list.length,
    records: remaining.reduce((n, x) => n + x.count, 0),
    remaining,
    clean: remaining.length === 0,
    sha256: crypto.createHash('sha256').update(JSON.stringify(list)).digest('hex'),
    footprint: list,
  }
}

// An erasure replaced the request's subject by a pseudonym ('erased-…'). Looking the pseudonym up
// would only find the records kept on purpose under it (invoices, other requests, the audit log),
// so such a request is judged by the check made straight after its erasure (DataRequest.proof).
const isPseudonymised = (r) => /@erased\.invalid$/.test(String(r.subjectEmail || '')) || String(r.subjectId || '').startsWith('erased-')

// The audit target for a request, without personal data: an account or organisation id,
// never an email. Subjects keyed by email (learners, teachers, staff) use their first
// account id; with none (a Google learner) the event names the request instead.
function auditTarget(r, s) {
  const type = r.subjectType || 'learner'
  const sid = String(r.subjectId || '')
  if (sid && !sid.includes('@')) return { targetType: type, targetId: sid }
  const id = s?.accounts?.[0]
  if (id) return { targetType: type, targetId: String(id) }
  return { targetType: 'data_request', targetId: String(r._id) }
}

module.exports = { MAP, resolveSubject, whatRemains, summarise, auditTarget, isPseudonymised }
